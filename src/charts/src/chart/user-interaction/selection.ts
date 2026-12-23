/**
 * Selection src file
 */
import { AnimationOptions, Animation, Browser} from '@syncfusion/ej2-base';
import { remove } from '@syncfusion/ej2-base';
import { extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import {
    ChartLocation, RectOption, CircleOption, withInBounds, getDraggedRectLocation,
    removeElement, getElement, PointData
} from '../../common/utils/helper';
import { Rect, SvgRenderer, CanvasRenderer, PathOption } from '@syncfusion/ej2-svg-base';
import { SelectionMode, HighlightMode } from '../../common/utils/enum';
import { Chart } from '../chart';
import { Series, Points } from '../series/chart-series';
import { SeriesModel } from '../series/chart-series-model';
import { Index } from '../../common/model/base';
import { IDragCompleteEventArgs, ISelectionCompleteEventArgs } from '../../chart/model/chart-interface';
import { dragComplete, selectionComplete } from '../../common/model/constants';
import { Boost } from '../boost/boost';
import { BaseSelection } from '../../common/user-interaction/selection';
import { Indexes } from '../../common/model/base';

/**
 * The `Selection` module handles the selection of chart elements.
 *
 */
export class Selection extends BaseSelection {
    /** @private */
    public renderer: SvgRenderer | CanvasRenderer;
    /** @private */
    public isSeriesMode: boolean;
    private isdrawRect: boolean = true;
    private resizing: boolean;
    /** @private */
    public rectPoints: Rect;
    private closeIconId: string;
    private closeIcon: Element;
    private draggedRectGroup: string;
    private multiRectGroup: string;
    private draggedRect: string;
    private lassoPath: string;
    /** @private */
    public selectedDataIndexes: Indexes[];
    /** @private */
    public highlightDataIndexes: Indexes[];
    public multiDataIndexes: Points[][] = [];
    public pathIndex: number = 0;
    public seriesIndex: number = 0;
    /** @private */
    public series: Series[];
    private dragging: boolean;
    private count: number = -1;
    private isMultiDrag: boolean;
    private targetIndex: number;
    private dragRect: Rect;
    private dragRectArray: Rect [] = [];
    public filterArray: Rect [] = [];
    private totalSelectedPoints: { x: string, y: number }[][] = [];
    private rectGrabbing: boolean;
    private path: string;
    private resizeMode: number;
    /** @private */
    public chart: Chart;
    /** @private */
    public currentMode: SelectionMode | HighlightMode;
    private boostLegendHover: boolean = false;
    /** @private */
    public previousSelectedEle: Element[] = [];
    /**
     * Constructor for selection module.
     *
     * @private
     */

    constructor(chart: Chart) {
        super(chart);
        this.chart = chart;
        this.renderer = chart.renderer;
        const mode: SelectionMode = chart.selectionMode;
        this.isMultiDrag = chart.isMultiSelect && (mode.indexOf('Drag') > -1);
        this.addEventListener();
    }
    /**
     * Adds event listeners for the chart.
     *
     * @returns {void}
     */
    private addEventListener(): void {
        if (this.chart.isDestroyed || (this.chart.stockChart && this.chart.stockChart.onPanning)) { return; }
        const cancelEvent: string = Browser.isPointer ? 'pointerleave' : 'mouseleave';
        this.chart.on(Browser.touchMoveEvent, this.mouseMove, this);
        this.chart.on(cancelEvent, this.mouseLeave, this);
        this.chart.on('click', this.mouseClick, this);
        this.chart.on(Browser.touchStartEvent, this.mousedown, this);
        this.chart.on(Browser.touchEndEvent, this.mouseLeave, this);
    }
    /**
     * Handles the mousedown event.
     *
     * @private
     * @param {Event} e - The event object.
     * @returns {void}
     */
    private mousedown(e: Event): void {
        const chart: Chart = this.chart;
        if (chart.isPointMouseDown || chart.selectionMode === 'None' || chart.isChartDrag) {
            return;
        }
        if (chart.isDoubleTap || !chart.isTouch || this.rectPoints) {
            this.dragStart(chart, chart.chartAxisLayoutPanel.seriesClipRect, chart.mouseDownX, chart.mouseDownY, e);
        }
    }
    /**
     * UnBinding events for selection module.
     *
     * @returns {void}
     */
    private removeEventListener(): void {
        if (this.chart.isDestroyed) { return; }
        this.chart.off(Browser.touchMoveEvent, this.mouseMove);
        this.chart.off('pointerleave' || 'mouseleave', this.mouseLeave);
        this.chart.off('click', this.mouseClick);
        this.chart.off(Browser.touchStartEvent, this.mousedown);
        this.chart.off(Browser.touchEndEvent, this.mouseLeave);
    }
    /**
     * Initializes private variables for the chart.
     *
     * @private
     * @param {Chart} chart - The chart instance.
     * @returns {void}
     */
    private initPrivateVariables(chart: Chart): void {
        this.styleId = chart.element.id + '_ej2_chart_selection';
        this.unselected = chart.element.id + '_ej2_deselected';
        this.closeIconId = chart.element.id + '_ej2_drag_close';
        this.draggedRectGroup = chart.element.id + '_ej2_drag_group';
        this.multiRectGroup = chart.element.id + '_ej2_drag_multi_group';
        this.draggedRect = chart.element.id + '_ej2_drag_rect';
        this.lassoPath = chart.element.id + '_ej2_drag_path';
        this.selectedDataIndexes = [];
        this.rectPoints = null;
        this.isSeriesMode = chart.selectionMode === 'Series';
    }
    /**
     * Method to select the point and series.
     *
     * @param {Chart} chart - The chart instance.
     * @returns {void}
     */
    public invokeSelection(chart: Chart): void {
        this.initPrivateVariables(chart);
        this.series = <Series[]>extend({}, chart.visibleSeries, null, true);
        this.seriesStyles();
        this.currentMode = chart.selectionMode;
        if (!(chart.selectionMode.indexOf('Drag') > -1)) {
            this.selectDataIndex(chart, this.concatIndexes(chart.selectedDataIndexes, this.selectedDataIndexes));
        }
    }
    private getVisibleSeries(chart: Chart, seriesIndex: number): Series {
        return chart.visibleSeries.filter((series: Series): boolean => series.index === seriesIndex)[0];
    }

    private isDragSelectionMode(): boolean {
        return this.chart.selectionMode.indexOf('Drag') > -1 || this.chart.selectionMode === 'Lasso';
    }

    /**
     * Drag and lasso selections are owned by the Selection module. The Highlight module shares the same mouseMove handler,
     * so the observer registers it only once. Hover highlight is therefore forwarded to the Highlight instance, which keeps
     * the currentMode and styleId of the Selection module unchanged.
     *
     * @returns {boolean} - True when the highlight must be left to the Highlight module.
     */
    private isDragSelectionOwner(): boolean {
        const chart: Chart = this.chart;
        return this === chart.selectionModule && !!chart.highlightModule && this !== (chart.highlightModule as Selection) &&
            this.isDragSelectionMode();
    }

    /**
     * Collects the data-label text and shape elements, including the smart label variants, of a point.
     *
     * @param {Chart} chart - The chart instance.
     * @param {number} seriesIndex - The actual Series.index of the point.
     * @param {number} pointIndex - The point index.
     * @returns {Element[]} - The data-label text and shape elements.
     */
    private getPointDataLabelElements(chart: Chart, seriesIndex: number, pointIndex: number): Element[] {
        const labels: NodeListOf<Element> = document.querySelectorAll(
            '[id^="' + chart.element.id + '_Series_' + seriesIndex + '_Point_' + pointIndex + '_Text"]');
        const elements: Element[] = [];
        for (let i: number = 0; i < labels.length; i++) {
            elements.push(labels[i as number]);
        }
        return elements;
    }

    private hasSelectionClass(element: Element): boolean {
        return !!element && (element.getAttribute('class') || '').indexOf('_ej2_chart_selection_series_') > -1;
    }

    /**
     * Checks whether the element belongs to a persistent drag or lasso selection. The selection is stored as indexes, so
     * the element is also checked against selectedDataIndexes when it has no explicit selection class.
     *
     * @param {Element} element - The element to check.
     * @returns {boolean} - True when the element is part of the persistent drag or lasso selection.
     */
    private isPersistentSelection(element: Element): boolean {
        const selection: Selection = this.chart.selectionModule;
        if (!element || !selection || !this.isDragSelectionMode()) {
            return false;
        }
        if (this.hasSelectionClass(element)) {
            return true;
        }
        const index: Index = this.indexFinder(element.id || '');
        return selection.selectedDataIndexes.some((selected: Indexes): boolean =>
            selected.series === index.series && selected.point === index.point);
    }

    public generateStyle(series: SeriesModel): string {
        if (series) {
            if (this.styleId.indexOf('selection') > 1 && this.chart.selectionMode !== 'None') {
                this.unselected = series.unSelectedStyle || this.unselected;
            }
            if (this.styleId.indexOf('highlight') > 0 && (this.chart.highlightMode !== 'None' || this.chart.legendSettings.enableHighlight)) {
                this.unselected = series.nonHighlightStyle || this.unselected;
            }
            return (series.selectionStyle || this.styleId + '_series_' + (<Series>series).index);
        }
        return 'undefined';
    }

    /**
     * Selects data points in the chart based on the provided indexes.
     *
     * @param {Chart} chart - The chart instance.
     * @param {Index[]} indexes - An array of Index objects specifying the series and point indexes to be selected.
     * @returns {void}
     */
    public selectDataIndex(chart: Chart, indexes: Index[]): void {
        const boost: Boost = chart.boostModule;
        const isHighlight: boolean = this.styleId.indexOf('highlight') > 0;
        let boosted: boolean = false;
        for (const index of indexes) {
            const series: Series = this.getVisibleSeries(chart, index.series);
            if (!series) { continue; }
            if (boost && boost.isBoosted(series)) {
                const list: Index[] = isHighlight ? boost.highlighted : boost.selected;
                if (!list.some((item: Index): boolean => item.series === index.series && item.point === index.point)) {
                    list.push(new Index(index.series, index.point));
                }
                boosted = true;
                continue;
            }
            this.performSelection(index, chart, this.getElementByIndex(chart, index, '', series.marker.visible)[0]);
        }
        if (boosted) { boost.refresh(); }
    }

    /**
     * Retrieves the DOM elements corresponding to the specified data point index.
     *
     * @param {Chart} chart - The chart instance.
     * @param {Index} index - The index object specifying the series and point indexes.
     * @param {string} [suffix=''] - Optional suffix to be appended to the element IDs.
     * @param {boolean} [marker] - Optional parameter to specify whether to retrieve marker elements. Default is false.
     * @param {boolean} [dataLabel] - Optional parameter to specify whether to retrieve datalabel elements. Default is false.
     * @returns {Element[]} - An array of DOM elements corresponding to the specified data point index.
     */
    public  getElementByIndex(chart: Chart, index: Index, suffix: string = '', marker?: boolean , dataLabel?: boolean): Element[] {
        let elementId: string = chart.element.id + '_Series_' + index.series + '_Point' + '_' + index.point;
        const series: Series = this.getVisibleSeries(chart, index.series);
        if (!series) {
            return [];
        }
        elementId = (series.type !== 'Scatter' && series.type !== 'Bubble' && marker) ? (elementId + '_Symbol' + suffix) : elementId;
        if (!marker && dataLabel) {
            return [getElement(elementId + '_Text_0' + suffix) || getElement(elementId + '_Text_Smart_0' + suffix),
                getElement(elementId + '_TextShape_0' + suffix) || getElement(elementId + '_TextShape_Smart_0' + suffix)];
        }
        return [getElement(elementId), ((series.type === 'RangeArea' || series.type === 'SplineRangeArea' || series.type === 'RangeStepArea') && series.marker.visible) ?
            getElement(elementId + '1') : null];
    }

    /**
     * Retrieves the DOM elements corresponding to the cluster of data points at the specified index.
     *
     * @param {Chart} chart - The chart instance.
     * @param {Index} index - The index object specifying the series and point indexes.
     * @returns {Element[]} - An array of DOM elements corresponding to the cluster of data points at the specified index.
     */
    public getClusterElements(chart: Chart, index: Index): Element[] {
        const clusters: Element[] = [];
        const sourceSeries: Series = this.getVisibleSeries(chart, index.series);
        const sourcePoint: Points = sourceSeries && sourceSeries.points[index.point];
        if (!sourcePoint) {
            return clusters;
        }
        let seriesStyle: string;
        let selectedElements: NodeListOf<HTMLElement>;
        for (const series of chart.visibleSeries) {
            if (series.visible) {
                const clusterPoints: Points[] = series.points.filter((point: Points): boolean =>
                    !!point && point.visible && point.xValue === sourcePoint.xValue
                );
                if (!clusterPoints.length) {
                    continue;
                }
                for (const clusterPoint of clusterPoints) {
                    const clusterIndex: Index = new Index(series.index, clusterPoint.index);
                    if (series.isRectSeries) {
                        const pointElement: Element = this.getElementByIndex(chart, clusterIndex)[0];
                        if (pointElement) {
                            clusters.push(pointElement);
                        }
                    }
                    const markerElement: Element = this.getElementByIndex(chart, clusterIndex, '', series.marker.visible)[0];
                    if (markerElement) {
                        clusters.push(markerElement);
                    }
                    for (const dataLabelElement of this.getPointDataLabelElements(chart, series.index, clusterPoint.index)) {
                        clusters.push(dataLabelElement);
                    }
                }
                seriesStyle = this.generateStyle(series);
                selectedElements = <NodeListOf<HTMLElement>>document.querySelectorAll('.' + seriesStyle);
                this.findTrackballElements(selectedElements, seriesStyle);
                if (!chart.isMultiSelect && selectedElements.length > 0) {
                    const firstClusterElement: Element = clusters.filter((element: Element): boolean =>
                        !!element && element.id.indexOf('_Series_' + series.index + '_Point_' + clusterPoints[0].index) !== -1
                    )[0];
                    if (firstClusterElement && selectedElements[0].id !== firstClusterElement.id) {
                        this.removeSelection(chart, series.index, selectedElements, seriesStyle, true);
                    }
                }
            }
        }
        return clusters;
    }

    /**
     * Finds the elements within the selected elements that match the specified class name.
     *
     * @param {Element[] | NodeListOf<HTMLElement>} selectedElements - The elements to search within.
     * @param {string} className - The class name to search for.
     * @returns {void}
     */
    public findTrackballElements(selectedElements: Element[] | NodeListOf<HTMLElement>, className: string): void {
        let trackballElements: Element[]; let elements: Element[];
        for (let i: number = 0; i < selectedElements.length; i++) {
            if (!isNullOrUndefined(selectedElements[i as number])) {
                trackballElements = !isNullOrUndefined(selectedElements[i as number].parentNode) ?
                    <Element[]>[].slice.call((<Element>selectedElements[0].parentNode).querySelectorAll('.' + className)) : [];
                if (trackballElements.length > 0) {
                    elements = [];
                    for (let i: number = 0; i < trackballElements.length; i++) {
                        if (trackballElements[i as number].id.indexOf('Trackball') > -1) {
                            elements.push(trackballElements[i as number]);
                        }
                    }
                    this.removeStyles(elements);
                }
            }
        }
    }

    /**
     * Finds the elements in the chart corresponding to the specified series and data point index.
     *
     * @param {Chart} chart - The chart instance.
     * @param {SeriesModel} series - The series for which to find the elements.
     * @param {Index} index - The index of the data point.
     * @param {string} [suffix=''] - A suffix to append to the element IDs.
     * @param {boolean} [marker] - Specifies whether to include marker elements.
     * @param {boolean} [dataLabel] - Specifies whether to include datalabel elements.
     * @returns {Element[]} - An array of elements corresponding to the specified series and data point index.
     */
    public findElements(chart: Chart, series: SeriesModel, index: Index, suffix: string = '', marker?: boolean, dataLabel?: boolean): Element[] {
        if (this.isSeriesMode) {
            return this.getSeriesElements(series);
        } else if (this.currentMode === 'Cluster') {
            return this.getClusterElements(chart, index);
        } else {
            return this.getElementByIndex(chart, index, suffix, marker, dataLabel);
        }
    }
    /**
     * Checks if the target element is already selected for the specified event type.
     *
     * @param {Element} targetElem - The target element to check.
     * @param {string} eventType - The type of event (e.g., 'mouse move', 'touch move').
     * @returns {boolean} - A boolean value indicating whether the target element is already selected for the specified event type.
     */
    public isAlreadySelected(targetElem: Element, eventType: string): boolean {
        if (eventType === 'click') {
            this.currentMode = this.chart.selectionMode;
            this.styleId = this.chart.element.id + (this.chart.selectionModule && this.chart.selectionMode !== 'None' ? '_ej2_chart_selection' : '_ej2_chart_highlight');
        } else if (eventType === 'mousemove' || eventType === 'pointermove') {
            this.currentMode = this.chart.highlightMode;
            this.highlightDataIndexes = [];
            this.styleId = this.chart.element.id + '_ej2_chart_highlight';
        }
        if (this.chart.highlightMode !== 'None' && this.chart.selectionMode === 'None') {
            if (eventType === 'click') {
                return false;
            }
        }
        if (((this.chart.highlightMode !== 'None' || this.chart.legendSettings.enableHighlight) && this.previousSelectedEle && this.previousSelectedEle[0])) {
            const parentNodeId: string = (<Element>targetElem.parentNode) ? (<Element>targetElem.parentNode).id : '';
            let isElement: boolean;
            if (targetElem.parentNode) {
                isElement = (parentNodeId.indexOf('SeriesGroup') > 0 || parentNodeId.indexOf('SymbolGroup') > 0) ? true : false;
            }
            for (let i: number = 0; i < this.previousSelectedEle.length; i++) {
                if (this.previousSelectedEle[i as number] && this.previousSelectedEle[i as number].hasAttribute('class')) {
                    if (this.previousSelectedEle[i as number].getAttribute('class').indexOf('highlight') > -1 &&
                        (isElement || eventType === 'click')) {
                        const previousElement: Element = this.previousSelectedEle[i as number];
                        const keepSelection: boolean = this.hasSelectionClass(previousElement);
                        if (keepSelection) {
                            this.removeSvgClass(previousElement, this.getSelectionClass(previousElement.id));
                        } else {
                            previousElement.removeAttribute('class');
                        }
                        const previousSeries: Series = this.getVisibleSeries(this.chart, this.indexFinder(previousElement.id).series);
                        if (previousElement.id.indexOf('Group') > 0) {
                            for (let j: number = 0; j < previousElement.children.length; j++) {
                                const child: Element = previousElement.children[j as number];
                                if (this.chart.highlightColor !== '' && !isNullOrUndefined(this.chart.highlightColor) && this.chart.highlightPattern === 'None') {
                                    child.setAttribute('fill', (child.id.indexOf('Text') > -1 || child.id.indexOf('TextShape') > -1) ?
                                        child.getAttribute('fill') : previousSeries.interior);
                                }
                                if (!this.isPersistentSelection(child)) {
                                    child.removeAttribute('style');
                                }
                            }
                        } else {
                            if (this.chart.highlightColor !== '' && !isNullOrUndefined(this.chart.highlightColor) && this.chart.highlightPattern === 'None') {
                                previousElement.setAttribute('fill', (previousElement.id.indexOf('Text') > -1 ||
                                    previousElement.id.indexOf('TextShape') > -1) ?
                                    previousElement.getAttribute('fill') : previousSeries.interior);
                            }
                            if (!keepSelection) {
                                previousElement.removeAttribute('style');
                            }
                        }
                        this.addOrRemoveIndex(this.highlightDataIndexes,
                                              this.indexFinder((<HTMLElement>this.previousSelectedEle[i as number]).id));
                    } else if (!isElement && this.previousSelectedEle[i as number].getAttribute('class').indexOf('highlight') > -1) {
                        this.performSelection(this.indexFinder(this.previousSelectedEle[i as number].id),
                                              this.chart, this.previousSelectedEle[i as number]);
                    }
                }
            }
        }
        return true;
    }


    private boostIndex(): { series: Series, index: Index, mode: string } {
        const chart: Chart = this.chart;
        if (!chart.boostModule || !chart.chartAxisLayoutPanel) { return null; }
        const mode: string = (this.chart.highlightModule as Selection) === this ? chart.highlightMode : chart.selectionMode;
        if (mode === 'None' || mode.indexOf('Drag') > -1 || mode === 'Lasso') { return null; }
        for (let i: number = chart.visibleSeries.length - 1; i >= 0; i--) {
            const series: Series = chart.visibleSeries[i as number];
            if (series.visible && chart.boostModule.isBoosted(series) && withInBounds(chart.mouseX, chart.mouseY, series.clipRect)) {
                const hit: PointData = chart.boostModule.hitTest(series, chart.mouseX, chart.mouseY);
                if (hit && hit.point) {
                    return { series: series, index: new Index(series.index, mode === 'Series' ? NaN : hit.point.index), mode: mode };
                }
            }
        }
        return null;
    }

    private sameBoostIndex(first: Index, second: Index, mode: string): boolean {
        return mode === 'Cluster' ? first.point === second.point :
            first.series === second.series && (mode === 'Series' || first.point === second.point);
    }

    // Boosted series have no SVG elements, so the legend drives the boost state instead.
    private boostLegendSelection(chart: Chart, series: number, eventType: string): boolean {
        const boost: Boost = chart.boostModule;
        const target: Series = chart.visibleSeries[series as number];
        if (!boost || !target || !boost.isBoosted(target)) { return false; }
        if (eventType === 'mousemove' || eventType === 'pointermove') {
            const current: Index = boost.highlighted[0];
            if (current && current.series === series && isNaN(current.point)) { return true; }
            boost.highlighted = [new Index(series, NaN)];
            this.boostLegendHover = true;
        } else {
            if (chart.selectionMode === 'None') { return true; }
            const at: number = boost.selected.map((item: Index): boolean => item.series === series && isNaN(item.point)).indexOf(true);
            if (at > -1) {
                boost.selected.splice(at, 1);
            } else {
                const item: Index = new Index(series, NaN);
                boost.selected = chart.isMultiSelect ? boost.selected.concat([item]) : [item];
            }
        }
        boost.refresh();
        this.updateBoostLegend();
        return true;
    }

    // Dims the legend items of the series that are not selected or highlighted, like the SVG path does.
    private updateBoostLegend(): void {
        const chart: Chart = this.chart;
        const boost: Boost = chart.boostModule;
        const active: number[] = boost.selected.concat(boost.highlighted).map((item: Index): number => item.series);
        for (const series of chart.visibleSeries) {
            const shape: Element = getElement(chart.element.id + '_chart_legend_shape_' + series.index);
            if (!shape) { continue; }
            if (active.length && active.indexOf(series.index) === -1) {
                this.addSvgClass(shape, this.unselected);
            } else {
                this.removeSvgClass(shape, this.unselected);
            }
        }
    }

    private boostHighlight(target: Element): void {
        const boost: Boost = this.chart.boostModule;
        if (!boost) { return; }
        if (this.boostLegendHover) {
            if (target && target.id && target.id.indexOf('_chart_legend_') > -1) { return; }
            this.boostLegendHover = false;
            boost.highlighted = [];
            boost.refresh();
            this.updateBoostLegend();
            return;
        }
        const hit: { series: Series, index: Index, mode: string } = this.boostIndex();
        const current: Index = boost.highlighted[0];
        if ((!hit && !current) || (hit && current && this.sameBoostIndex(hit.index, current, hit.mode))) { return; }
        boost.highlighted = hit ? [hit.index] : [];
        boost.refresh();
    }

    private boostSelect(): boolean {
        const chart: Chart = this.chart;
        const boost: Boost = chart.boostModule;
        const hit: { series: Series, index: Index, mode: string } = this.boostIndex();
        if (!boost || !hit) { return false; }
        const existing: number[] = [];
        boost.selected.forEach((item: Index, i: number): void => {
            if (this.sameBoostIndex(item, hit.index, hit.mode)) { existing.push(i); }
        });
        if (existing.length) {
            boost.selected.splice(existing[0], 1);
        } else {
            boost.selected = chart.isMultiSelect ? boost.selected.concat([hit.index]) : [hit.index];
        }
        this.selectedDataIndexes = this.selectedDataIndexes.filter((item: Indexes): boolean => {
            return chart.isMultiSelect && !chart.boostModule.isBoosted(chart.visibleSeries[item.series] as Series);
        });
        boost.refresh();
        const values: { x?: string | number | Date, y?: number, seriesIndex?: number, pointIndex?: number }[] = boost.selected.map(
            (item: Index): { x?: string | number | Date, y?: number, seriesIndex?: number, pointIndex?: number } => {
                if (isNaN(item.point)) { return { seriesIndex: item.series }; }
                const point: Points = boost.createPoint(chart.visibleSeries[item.series] as Series, item.point);
                return { x: point.x as number, y: point.yValue, seriesIndex: item.series, pointIndex: item.point };
            });
        const args: ISelectionCompleteEventArgs = { name: selectionComplete, selectedDataValues: values, cancel: false, chart: chart };
        chart.trigger(selectionComplete, args);
        return true;
    }

    private mouseClick(event: Event): void {
        if (this.chart.selectionModule === this && this.boostSelect()) { return; }
        this.calculateSelectedElements(event.target as HTMLElement, event.type, true);
        if (this.chart.highlightModule && this.chart.highlightModule.highlightDataIndexes
            && this.chart.highlightModule.highlightDataIndexes.length > 0 && (<Element>event.target).id.indexOf('_chart_legend_') === -1
            && this.chart.isTouch && Browser.isDevice) {
            this.removeLegendHighlightStyles();
        }
    }

    /**
     * Calculates the selected elements based on the target element and event type.
     *
     * @param {HTMLElement} targetElement - The target element for which to calculate selected elements.
     * @param {string} eventType - The type of event (e.g., 'mouse move', 'touch move').
     * @param {boolean} pointClick - Selection of series points.
     * @returns {void}
     */
    public calculateSelectedElements(targetElement: HTMLElement, eventType: string, pointClick?: boolean): void {
        if (isNullOrUndefined(targetElement)) {
            return;
        }
        if ((this.chart.selectionMode === 'None' && this.chart.highlightMode === 'None') ||
            targetElement.id && targetElement.id.indexOf(this.chart.element.id + '_') === -1) {
            return;
        }
        if (eventType === 'mousemove' || eventType === 'pointermove') {
            const isDragSelection: boolean = this.isDragSelectionMode();
            if (targetElement.hasAttribute('class') && (targetElement.getAttribute('class').indexOf('highlight') > -1 ||
                (!isDragSelection && targetElement.getAttribute('class').indexOf('selection') > -1))) {
                return;
            }
            if (!isNullOrUndefined(targetElement.parentNode) && (<Element>targetElement.parentNode).hasAttribute('class') &&
                ((<Element>targetElement.parentNode).getAttribute('class').indexOf('highlight') > 0 ||
                    (!isDragSelection && (<Element>targetElement.parentNode).getAttribute('class').indexOf('selection') > 0))) {
                return;
            }
        }
        this.isAlreadySelected(targetElement, eventType);
        if (targetElement.id && targetElement.id.indexOf('_Series_') > -1 && targetElement.id.indexOf('_Text_') === -1) {
            let element: Element;
            if (targetElement.id.indexOf('_Trackball_1') > -1) {
                element = getElement(targetElement.id.split('_Trackball_')[0] + '_Symbol');
                element = isNullOrUndefined(element) ? getElement(targetElement.id.split('_Trackball_')[0]) : element;
            } else if (targetElement.id.indexOf('_Trackball_0') > -1) {
                return null;
            }
            this.performSelection(this.indexFinder(targetElement.id), this.chart, element || <Element>targetElement, pointClick);
        }
    }
    /**
     * Performs selection based on the provided index and chart.
     *
     * @param {Index} index - The index for which to perform the selection.
     * @param {Chart} chart - The chart instance.
     * @param {Element} [element] - Optional. The element associated with the selection.
     * @param {boolean} pointClick - Selection of series points.
     * @returns {void}
     */
    public performSelection(index: Index, chart: Chart, element?: Element, pointClick?: boolean): void {
        this.isSeriesMode = this.currentMode === 'Series';
        const series: Series = this.getVisibleSeries(chart, index.series);
        if (!series) {
            return;
        }
        if (series.type === 'BoxAndWhisker' && element &&
            element.id === chart.element.id + '_Series_' + index.series + '_Point_' + index.point + '_BoxPath') {
            element = <Element>element.parentNode;
        }
        if (series.type === 'Area' && (this.currentMode === 'Point' || this.currentMode === 'Cluster') && element &&
            (element.id === this.chart.element.id + '_Series_' + index.series)) {
            const className: string = this.generateStyle(series);
            const selectionEle: NodeListOf<HTMLElement> = document.querySelectorAll('.' + className);
            this.findTrackballElements(selectionEle, className);
            this.blurEffect(chart.element.id, chart.visibleSeries, false, index.point);
        }
        switch (this.currentMode) {
        case 'Series':
            this.selection(chart, index, this.getSeriesElements(series));
            this.selectionComplete(chart, index, this.currentMode);
            this.blurEffect(chart.element.id, chart.visibleSeries, false, index.point);
            break;
        case 'Point':
            if ((!isNaN(index.point) && element) || (!pointClick && isNaN(index.point))) {
                const pointElements: Element[] = [];
                pointElements.push(element);
                const pointSeries: Series = series;
                const baseId: string = `${chart.element.id}_Series_${index.series}_Point_${index.point}`;
                // Smart Labels use a '_Smart_' id segment, so fall back to it when the regular label is absent.
                const textElement: HTMLElement = document.getElementById(`${baseId}_Text_0`) ||
                    document.getElementById(`${baseId}_Text_Smart_0`);
                if (pointSeries.marker.dataLabel.visible && textElement !== null) {
                    pointElements.push(textElement);
                    pointElements.push((document.getElementById(`${baseId}_TextShape_0`) ||
                        document.getElementById(`${baseId}_TextShape_Smart_0`)) as HTMLElement);
                }
                if (pointElements[0] !== null && series.marker.visible &&
                    (series.type.indexOf('Column') !== -1 || series.type.indexOf('Bar') !== -1)) {
                    if (!(element.id.indexOf('_Symbol') !== -1) && getElement(element.id + '_Symbol')) {
                        pointElements.push(getElement(element.id + '_Symbol'));
                    } else if (element.id.indexOf('_Symbol') !== -1 && getElement(element.id.replace('_Symbol', ''))) {
                        pointElements.push(getElement(element.id.replace('_Symbol', '')));
                    }
                }
                this.selection(chart, index, (!pointClick && isNaN(index.point)) ?
                    this.getSeriesElements(series) : pointElements);
                this.selectionComplete(chart, index, this.currentMode);
                this.blurEffect(chart.element.id, chart.visibleSeries, false, index.point);
            }
            break;
        case 'Cluster':
            if (!isNaN(index.point) || (!pointClick && isNaN(index.point))) {
                if (!pointClick && isNaN(index.point)) {
                    this.selection(chart, index, this.getSeriesElements(series));
                } else {
                    this.clusterSelection(chart, index);
                }
                this.selectionComplete(chart, index, this.currentMode);
                this.blurEffect(chart.element.id, chart.visibleSeries, false, index.point);
            }
            break;
        }
    }

    /**
     * Completes the selection process based on the provided index and selection mode.
     *
     * @param {Chart} chart - The chart instance.
     * @param {Index} index - The index for which the selection is completed.
     * @param {SelectionMode | HighlightMode} selectionMode - The selection mode.
     * @returns {void}
     */
    public selectionComplete(chart: Chart, index: Index, selectionMode: SelectionMode | HighlightMode): void {
        let points: Points[]; let pointIndex: number; let seriesIndex: number;
        const selectedPointValues: { x?: string | number | Date, y?: number, seriesIndex?: number, pointIndex?: number }[] = [];
        let yValue: number; let selectedPointX: string | number | Date;
        if (selectionMode === 'Cluster') {
            const sourceSeries: Series = this.getVisibleSeries(chart, index.series);
            const sourcePoint: Points = sourceSeries && sourceSeries.points[index.point];
            if (sourcePoint) {
                for (const series of chart.visibleSeries) {
                    if (series.visible && series.category !== 'Indicator') {
                        const clusterPoint: Points = series.points.filter((point: Points): boolean =>
                            !!point && point.visible && point.xValue === sourcePoint.xValue
                        )[0];
                        if (clusterPoint) {
                            pointIndex = clusterPoint.index;
                            seriesIndex = series.index;
                            yValue = (series.type !== 'RangeArea' || series.type.indexOf('SplineRangeArea') > -1 ||
                                series.type.indexOf('RangeStepArea') > -1) ? clusterPoint.yValue : clusterPoint.regions[0].y;
                            selectedPointX = clusterPoint.xValue;
                            if (chart.primaryXAxis.valueType === 'Category') {
                                selectedPointX = isNullOrUndefined(clusterPoint.x) ? '' : clusterPoint.x.toLocaleString();
                            } else if (chart.primaryXAxis.valueType === 'DateTime') {
                                selectedPointX = new Date(clusterPoint.xValue);
                            }
                            selectedPointValues.push({
                                x: selectedPointX, y: yValue, seriesIndex: seriesIndex, pointIndex: pointIndex
                            });
                        }
                    }
                }
            }
        } else if (selectionMode === 'Series') {
            if (chart.isMultiSelect) {
                for (let i: number = 0; i < this.selectedDataIndexes.length; i++) {
                    seriesIndex = this.selectedDataIndexes[i as number].series;
                    if (this.selectedDataIndexes.length > 0) {
                        selectedPointValues.push({
                            seriesIndex: seriesIndex
                        });
                    }
                }
            } else {
                seriesIndex = (this.selectedDataIndexes.length > 0) ? this.selectedDataIndexes[0].series :
                    (this.highlightDataIndexes && this.highlightDataIndexes.length > 0) ? this.highlightDataIndexes[0].series : 0;
                if (this.selectedDataIndexes.length > 0 || (this.highlightDataIndexes && this.highlightDataIndexes.length > 0)) {
                    selectedPointValues.push({
                        seriesIndex: seriesIndex
                    });
                }
            }
        } else if (selectionMode === 'Point') {
            let selectedData: Indexes[] = [];
            if (this.styleId.indexOf('highlight') > -1) {
                selectedData = this.highlightDataIndexes;
            } else {
                selectedData = this.selectedDataIndexes;
            }
            for (let i: number = 0; i < selectedData.length; i++) {
                pointIndex = selectedData[i as number].point;
                seriesIndex = selectedData[i as number].series;
                const series: Series = this.getVisibleSeries(chart, seriesIndex);
                if (!series) {
                    continue;
                }
                points = series.points;
                if (!isNaN(pointIndex) && pointIndex < points.length && points[pointIndex as number]) {
                    selectedPointX = points[pointIndex as number].xValue;
                    yValue = (series.type !== 'RangeArea' || series.type.indexOf('SplineRangeArea') > -1 || series.type.indexOf('RangeStepArea') > -1) ? points[pointIndex as number].yValue :
                        points[pointIndex as number].regions[0].y;
                    if (chart.primaryXAxis.valueType === 'Category') {
                        selectedPointX = isNullOrUndefined(points[pointIndex as number].x) ? '' : points[pointIndex as number].x.toLocaleString();
                    } else if (chart.primaryXAxis.valueType === 'DateTime') {
                        selectedPointX = new Date(points[pointIndex as number].xValue);
                    }
                    selectedPointValues.push({
                        x: selectedPointX, y: yValue, seriesIndex: seriesIndex,
                        pointIndex: pointIndex
                    });
                }
            }
        }
        const args: ISelectionCompleteEventArgs = {
            name: selectionComplete,
            selectedDataValues: selectedPointValues,
            cancel: false,
            chart: chart
        };
        chart.trigger(selectionComplete, args);
    }
    /**
     * Handles the selection logic for the chart.
     *
     * @param {Chart} chart - The chart instance.
     * @param {Index} index - The index of the selected data point.
     * @param {Element[]} selectedElements - The elements representing the selected data point.
     * @returns {void}
     */
    public selection(chart: Chart, index: Index, selectedElements: Element[]): void {
        if (!(this.currentMode === 'Lasso')) {
            if (!chart.isMultiSelect && (this.currentMode.indexOf('Drag') === -1 && this.styleId.indexOf('highlight') === -1 &&
                chart.selectionMode !== 'None')) {
                this.removeMultiSelectElements(chart, this.selectedDataIndexes, index, chart.series);
            }
        }
        const selectedSeries: Series = this.rangeColorMappingEnabled() ? chart.visibleSeries[0] :
            this.getVisibleSeries(chart, index.series);
        if (!isNullOrUndefined(selectedElements[0]) && selectedSeries) {
            if (selectedSeries.isRectSeries) {
                if (selectedElements[0].id) {
                    if (document.getElementById(selectedElements[0].id + '_Symbol')) {
                        selectedElements.push(getElement(selectedElements[0].id + '_Symbol'));
                    } else if (selectedElements[0].id.indexOf('SeriesGroup') !== -1) {
                        if (document.getElementById(selectedElements[0].id.replace('SeriesGroup', 'SymbolGroup'))) {
                            selectedElements.push(getElement(selectedElements[0].id.replace('SeriesGroup', 'SymbolGroup')));
                        }
                    }
                }
            }
            let isAdd: boolean;
            let className: string = selectedElements[0] && (selectedElements[0].getAttribute('class') || '');
            className = className.replace('e-chart-focused', '').trim();
            const pClassName: string = selectedElements[0].parentNode &&
                ((<Element>selectedElements[0].parentNode).getAttribute('class') || '');
            if (className !== '' && this.currentMode !== 'Cluster') {
                this.findTrackballElements(selectedElements, className);
            }
            if (selectedElements[0] && className.indexOf(this.getSelectionClass(selectedElements[0].id)) > -1) {
                this.removeStyles(selectedElements);
            } else if (selectedElements[0].parentNode && pClassName.indexOf(this.getSelectionClass(selectedElements[0].id)) > -1) {
                this.removeStyles([<Element>selectedElements[0].parentNode]);
            } else {
                this.previousSelectedEle = (chart.highlightMode !== 'None' || chart.legendSettings.enableHighlight) ? selectedElements : [];
                this.applyStyles(selectedElements);
                isAdd = true;
            }
            if (this.styleId.indexOf('highlight') > 0 && (chart.highlightMode !== 'None' || chart.legendSettings.enableHighlight)) {
                this.addOrRemoveIndex(this.highlightDataIndexes, index, isAdd);
            }
            else {
                this.addOrRemoveIndex(this.selectedDataIndexes, index, isAdd);
            }
        }
    }
    /**
     * Handles the selection logic for clustered data points in the chart.
     *
     * @param {Chart} chart - The chart instance.
     * @param {Index} index - The index of the selected clustered data point.
     * @returns {void}
     */
    public clusterSelection(chart: Chart, index: Index): void {
        const series: Series = chart.visibleSeries.filter((visibleSeries: Series): boolean =>
            visibleSeries.index === index.series
        )[0];
        const point: Points = series && series.points[index.point];
        if (!point) {
            return;
        }
        const clusterPoint: Points = series.points.filter((current: Points): boolean =>
            !!current && current.xValue === point.xValue && current.visible
        )[0];
        const clusterIndex: Index = new Index(index.series, clusterPoint ? clusterPoint.index : index.point);
        const clusterElements: Element[] = this.getClusterElements(chart, clusterIndex).filter((element: Element): boolean => !!element);
        if (!clusterElements.length) {
            return;
        }
        const selectionClass: string = this.getSelectionClass(clusterElements[0].id);
        const hasSelectedElement: boolean = clusterElements.some((element: Element): boolean =>
            (element.getAttribute('class') || '').indexOf(selectionClass) !== -1
        );
        if (hasSelectedElement) {
            this.removeStyles(clusterElements);
            this.addOrRemoveIndex(this.selectedDataIndexes, clusterIndex, false);
        } else {
            this.selection(chart, clusterIndex, clusterElements);
        }
    }
    /**
     * Removes the multi-selected elements from the chart.
     *
     * @param {Chart} chart - The chart instance.
     * @param {Index[]} index - The indices of the multi-selected elements to be removed.
     * @param {Index} currentIndex - The index of the current selected element.
     * @param {SeriesModel[]} seriesCollection - The collection of series in the chart.
     * @returns {void}
     */
    public removeMultiSelectElements(chart: Chart, index: Index[], currentIndex: Index, seriesCollection: SeriesModel[]): void {
        let series: SeriesModel;
        for (let i: number = 0; i < index.length; i++) {
            series = seriesCollection[index[i as number].series];
            if ((this.isSeriesMode && !this.toEquals(index[i as number], currentIndex, this.isSeriesMode)) ||
                (this.currentMode === 'Cluster' && !this.toEquals(index[i as number], currentIndex, false)) ||
                (!this.isSeriesMode && this.toEquals(index[i as number], currentIndex, true) &&
                !this.toEquals(index[i as number], currentIndex, false))) {
                this.removeStyles(this.findElements(chart, series, index[i as number], '', false));
                if (series.marker.visible) {
                    this.removeStyles(this.findElements(chart, series, index[i  as number], '', true));
                }
                if (series.marker.dataLabel.visible) {
                    this.removeStyles(this.findElements(chart, series, index[i as number], '', false, true));
                }
                index.splice(i, 1);
                i--;
            }
        }
    }
    /**
     * Applies a blur effect to a specific chart or legend.
     *
     * @param {string} chartId - The ID of the chart or legend.
     * @param {Series[]} visibleSeries - The collection of visible series in the chart.
     * @param {boolean} isLegend - Indicates whether the blur effect should be applied to a legend. Defaults to false.
     * @param {number} index - The index of the series or legend item to which the blur effect should be applied. Defaults to 0.
     * @returns {void}
     */
    public blurEffect(chartId: string, visibleSeries: Series[], isLegend: boolean = false, index: number = 0): void {
        const persistentIndexes: Indexes[] = this.isDragSelectionMode() && this.chart.selectionModule ?
            this.chart.selectionModule.selectedDataIndexes : this.selectedDataIndexes;
        const visibility: boolean = (this.checkVisibility(this.highlightDataIndexes, this.chart ) ||
            this.checkVisibility(persistentIndexes, this.chart)); // legend click scenario
        for (const series of visibleSeries) {
            let legendIndex: number; let legendStrokeColor: string;
            if (this.rangeColorMappingEnabled()) {
                if (isLegend === false) {
                    legendIndex = Object.keys(series.rangeColorPoints).indexOf(series.points[index as number].interior);
                    legendStrokeColor = series.points[index as number].interior;
                }
                else {
                    legendIndex = index;
                    legendStrokeColor = document.getElementById(chartId + '_chart_legend_shape_' + index).getAttribute('fill');
                }
            }
            else {
                legendIndex = series.index;
                legendStrokeColor = this.chart.visibleSeries[series.index].interior;
            }
            if (series.visible) {
                this.checkSelectionElements(
                    getElement(chartId + 'SeriesGroup' + series.index),
                    this.generateStyle(series), visibility, isLegend, legendIndex, legendStrokeColor
                );
                if (series.marker.dataLabel.visible && !isNullOrUndefined(series.shapeElement)) {
                    this.checkSelectionElements(series.shapeElement, this.generateStyle(series)
                        , visibility, isLegend, legendIndex, legendStrokeColor);
                    this.checkSelectionElements(series.textElement, this.generateStyle(series)
                        , visibility, isLegend, legendIndex, legendStrokeColor);
                }
                if (!isNullOrUndefined(getElement(chartId + 'SymbolGroup' + series.index))) {
                    this.checkSelectionElements(
                        getElement(chartId + 'SymbolGroup' + series.index),
                        this.generateStyle(series), visibility, isLegend, legendIndex, legendStrokeColor
                    );
                }
            }
        }
    }
    /**
     * Checks and updates the selection state of elements based on the provided criteria.
     *
     * @param {Element} element - The element to check for selection.
     * @param {string} className - The class name used for selecting elements.
     * @param {boolean} visibility - The visibility state of the element.
     * @param {boolean} isLegend - Indicates whether the element is a legend. Defaults to true.
     * @param {number} series - The index of the series associated with the element. Defaults to 0.
     * @param {string} legendStrokeColor - The stroke color of the legend. Defaults to '#D3D3D3'.
     * @returns {void}
     */
    public checkSelectionElements(element: Element, className: string, visibility: boolean, isLegend: boolean = true, series: number = 0, legendStrokeColor: string = '#D3D3D3'): void {
        if (element) {
            let children: HTMLCollection | Element[] = <Element[]>(this.isSeriesMode ?
                element.childNodes || [element] : element.childNodes || element);
            if (this.chart.selectionMode !== 'None' && (this.chart.highlightMode !== 'None' || this.chart.legendSettings.enableHighlight)) {
                children = (element.childNodes as any || element);
            }
            if (this.chart.selectionMode === 'Cluster' && element.tagName.toLowerCase() === 'text' && element.id.indexOf('_Text_') >= 0) {
                children = [element];
            }
            let elementClassName: string; let parentClassName: string; let legendShape: Element; let selectElement: Element = element;
            const labelSeries: Series = this.rangeColorMappingEnabled() ? this.chart.visibleSeries[0] :
                this.getVisibleSeries(this.chart, series as number);
            const labelSeriesIndex: number = labelSeries ? labelSeries.index : series as number;
            const isDataLabelTextElement: boolean = !!labelSeries && labelSeries.marker.dataLabel.visible &&
                (element.id.indexOf('Text') > -1 || element.id.indexOf('TextShape') > -1) && element.tagName !== 'g';
            for (let i: number = 0; i < children.length && !isDataLabelTextElement; i++) {
                elementClassName = children[i as number].getAttribute('class') || '';
                parentClassName = (<Element>children[i as number].parentNode).getAttribute('class') || '';
                if (this.chart.selectionMode !== 'None' && (this.chart.highlightMode !== 'None' || this.chart.legendSettings.enableHighlight)) {
                    className = elementClassName.indexOf('selection') > 0 ||
                        elementClassName.indexOf('highlight') > 0 ? elementClassName : className;
                    className = (parentClassName.indexOf('selection') > 0 ||
                        parentClassName.indexOf('highlight') > 0) ? parentClassName : className;
                }
                if (elementClassName.indexOf(className) === -1 &&
                    parentClassName.indexOf(className) === -1 && visibility) {
                    this.addSvgClass(children[i as number], this.unselected);
                    this.updateSeriesLabelOpacity(labelSeriesIndex, true);
                } else {
                    selectElement = children[i as number];
                    this.removeSvgClass(children[i as number], this.unselected);
                    this.removeSvgClass(<Element>children[i as number].parentNode, this.unselected);
                    this.updateSeriesLabelOpacity(labelSeriesIndex, false);
                    if (children[i as number].id !== '' && elementClassName.indexOf(this.unselected) !== -1 && parentClassName.indexOf(className) === -1) {
                        this.highlightAnimation(children[i as number] as HTMLElement, this.chart.series.length === 1 ? 0 :
                            this.indexFinder(children[i as number].id).series, 700, 0.3);
                    }
                }
                if (children[i as number].id.indexOf('Trackball') > 0 && selectElement.classList[0] === className) {
                    this.removeSvgClass(children[i as number], this.unselected);
                    this.removeSvgClass(<Element>children[i as number].parentNode, this.unselected);
                    this.updateSeriesLabelOpacity(labelSeriesIndex, false);
                    this.addSvgClass(children[i as number], className);
                }
            }
            if (element.id.indexOf('Symbol') > -1) {
                if ((element.querySelectorAll('.' + className)[0]) && element.querySelectorAll('.' + className)[0].getAttribute('class')
                    === className) {
                    const symbolEle: Element = getElement(this.control.element.id + '_Series_' + element.id[element.id.length - 1]);
                    const seriesClassName: string = symbolEle && symbolEle.hasAttribute('class') ? symbolEle.getAttribute('class') : '';
                    if (seriesClassName.indexOf(this.unselected) > -1) {
                        this.removeSvgClass(symbolEle, this.unselected);
                        this.updateSeriesLabelOpacity(labelSeriesIndex, false);
                    }
                }
            }
            if ((this.control as Chart).legendModule && (this.control as Chart).legendSettings.visible &&
                this.control.legendSettings.visible
                && !(isLegend && this.rangeColorMappingEnabled && (element === (this.control as Chart).visibleSeries[0].textElement
                    || element === (this.control as Chart).visibleSeries[0].shapeElement))) {
                legendShape = getElement(this.control.element.id + '_chart_legend_shape_' + series);
                if (legendShape) {
                    if (legendShape.hasAttribute('class')) {
                        this.removeSvgClass(legendShape, legendShape.getAttribute('class'));
                        if (!isNullOrUndefined(this.chart.highlightColor && this.chart.highlightColor !== '') && !this.chart.legendSettings.enableHighlight) {
                            legendShape.setAttribute('stroke', legendStrokeColor);
                            if (this.chart.highlightPattern === 'None' && !this.isSplineOrStepLineSeries((this.chart as Chart).visibleSeries[series as number])) {
                                legendShape.setAttribute('fill', legendStrokeColor);
                            }
                        }
                    }
                    elementClassName = selectElement.getAttribute('class') || '';
                    parentClassName = (<Element>selectElement.parentNode).getAttribute('class') || '';
                    if (elementClassName.indexOf(className) === -1 && parentClassName.indexOf(className) === -1 && visibility) {
                        this.addSvgClass(legendShape, (this.chart.highlightMode === 'None' && this.chart.legendSettings.enableHighlight && (!this.chart.selectionModule || this.chart.selectionModule.selectedDataIndexes.length === 0)) ? className : this.unselected);
                        this.removeSvgClass(legendShape, className);
                        this.updateSeriesLabelOpacity(labelSeriesIndex, true);
                        if (this.chart.highlightColor !== '' && !isNullOrUndefined(this.chart.highlightColor)) {
                            legendShape.setAttribute('stroke', (this.control as Chart).visibleSeries[series as number].interior);
                            if (this.chart.highlightPattern === 'None' && !this.isSplineOrStepLineSeries((this.control as Chart).visibleSeries[series as number])) {
                                legendShape.setAttribute('fill', (this.control as Chart).visibleSeries[series as number].interior);
                            }
                        }
                    } else {
                        this.removeSvgClass(legendShape, this.unselected);
                        this.updateSeriesLabelOpacity(labelSeriesIndex, false);
                        if (!isNullOrUndefined(this.chart.highlightColor) && this.chart.highlightColor !== '') {
                            legendShape.setAttribute('stroke', (this.control as Chart).visibleSeries[series as number].interior);
                            if (this.chart.highlightPattern === 'None' && !this.isSplineOrStepLineSeries((this.control as Chart).visibleSeries[series as number])) {
                                legendShape.setAttribute('fill', (this.control as Chart).visibleSeries[series as number].interior);
                            }
                        }
                        if ((elementClassName === '' && parentClassName === '') || elementClassName.trim() === 'EJ2-Trackball') {
                            this.removeSvgClass(legendShape, className);
                        } else {
                            this.addSvgClass(legendShape, className);
                            if (className.indexOf('highlight') > 0 && this.chart.highlightColor !== '' && this.chart.highlightColor !== 'transparent' && !isNullOrUndefined(this.chart.highlightColor)) {
                                legendShape.setAttribute('stroke', this.chart.highlightColor);
                                if (this.styleId.indexOf('highlight') > 0 && this.chart.highlightPattern === 'None' && !this.isSplineOrStepLineSeries((this.control as Chart).visibleSeries[series as number])) {
                                    legendShape.setAttribute('fill', this.chart.highlightColor);
                                }
                            }
                        }
                    }
                    let legendItemsId: Element;
                    if (this.rangeColorMappingEnabled()) {
                        for (let i: number = 0; i < this.chart.rangeColorSettings.length; i++) {
                            legendItemsId = document.getElementById(this.chart.element.id + '_chart_legend_shape_' + i);
                            if (legendShape !== legendItemsId) {
                                this.addSvgClass(legendItemsId, this.unselected);
                                this.removeSvgClass(legendItemsId, className);
                                this.updateSeriesLabelOpacity(labelSeriesIndex, true);
                            }
                            else if (isLegend === true) {
                                this.addSvgClass(legendItemsId, className);
                                this.updateSeriesLabelOpacity(labelSeriesIndex, false);
                            }
                            if (elementClassName.indexOf(className) === -1 && isLegend === false) {
                                this.removeSvgClass(legendItemsId, this.unselected);
                            }
                        }
                    }
                    if (isLegend && parentClassName.indexOf(className) > -1) {
                        this.addSvgClass(legendShape, className);
                        this.updateSeriesLabelOpacity(labelSeriesIndex, false);
                    }
                }
            }
        }
    }
    /**
     * Make the highlight opacity changes to applied for associated series labels.
     *
     * @param {nuber} seriesIndex - denotes the index for series, especially if highlight mode is "Series".
     * @param {boolean} isOpacityChanges - determines whether opacity should be changed.
     * @returns {void}
     * @private
     */
    public updateSeriesLabelOpacity(seriesIndex: number, isOpacityChanges: boolean): void {
        try {
            const textElement: HTMLElement = document.getElementById(`${(this.control as Chart).element.id}_Point_${seriesIndex}_Text_${seriesIndex}`);
            if (!textElement) { return; }
            if (isOpacityChanges) {
                textElement.style.opacity = '0.3';
            } else {
                textElement.style.opacity = '';
            }
        } catch {
            // no-op: defensive guard
        }
    }

    /**
     * Applies styles to the specified elements.
     *
     * @param {Element[]} elements - The elements to which styles will be applied.
     * @returns {void}
     */
    public applyStyles(elements: Element[]): void {
        for (const element of elements) {
            if (element) {
                this.removeSvgClass(<Element>element.parentNode, this.unselected);
                this.removeSvgClass(element, this.unselected);
                if (this.chart.series[0].pointColorMapping === 'fill' || this.rangeColorMappingEnabled()) {
                    const className: string = this.getSelectionClass(element.id);
                    const index: number = className.indexOf('highlight') > -1 ? parseInt(className.split(this.chart.element.id + '_ej2_chart_highlight_series_')[1], 10) : parseInt(className.split(this.chart.element.id + '_ej2_chart_selection_series_')[1], 10);
                    const patternName: string = this.styleId.indexOf('highlight') > 0 ? this.chart.highlightPattern : this.chart.selectionPattern;
                    let pattern: Element;
                    if (className.indexOf('highlight') > -1 || className.indexOf('selection') > -1) {
                        pattern = document.getElementById(this.chart.element.id + '_' + patternName + '_' + 'Selection' + '_' + index);
                    }
                    if (element.id.indexOf('legend') === -1 && element.id.indexOf('Text') === -1 && element.id.indexOf('TextShape') === -1 && element.id.indexOf('Group') === -1 && pattern != null) {
                        for (let i: number = 1; i < pattern.children.length; i++) {
                            pattern.children[i as number].setAttribute('fill', element.getAttribute('fill'));
                            pattern.children[i as number].setAttribute('stroke', element.getAttribute('fill'));
                        }
                    }
                }
                this.addSvgClass(element, this.getSelectionClass(element.id));
                if (element.id.indexOf('Group') > 0) {
                    const seriesIndex: Index = this.indexFinder(element.id);
                    for (let i: number = 0; i < element.children.length; i++) {
                        if (element.children[i as number].nodeName !== 'defs') {
                            this.stopElementAnimation(element.children[i as number] as HTMLElement, seriesIndex.series);
                        }
                    }
                }
                if (this.styleId.indexOf('highlight') > 0 && this.chart.highlightColor !== '' && !isNullOrUndefined(this.chart.highlightColor) && this.chart.highlightPattern === 'None' && this.chart.highlightColor !== 'transparent') {
                    if (element.id.indexOf('Group') > 0) {
                        for (let i: number = 0; i < element.children.length; i++) {
                            element.children[i as number].setAttribute('fill', (element.id.indexOf('Text') > -1
                                || element.id.indexOf('TextShape') > -1) ? element.children[i as number].getAttribute('fill')
                                : this.chart.highlightColor);
                        }
                    } else {
                        element.setAttribute('fill', (element.id.indexOf('Text') > -1
                            || element.id.indexOf('TextShape') > -1) ? element.getAttribute('fill')
                            : this.chart.highlightColor);
                    }
                }
            }
        }
    }
    /**
     * Gets the CSS class for selection based on the provided identifier.
     *
     * @param {string} id - The identifier used to determine the selection class.
     * @returns {string} - The CSS class for selection.
     */
    public getSelectionClass(id: string): string {
        const chart: Chart = this.control as Chart;
        const series: Series = this.getVisibleSeries(chart, this.indexFinder(id).series);
        return this.generateStyle(series);
    }
    /**
     * Removes styles from the provided elements.
     *
     * @param {Element[]} elements - The elements from which styles will be removed.
     * @returns {void}
     */
    public removeStyles(elements: Element[]): void {
        for (const element of elements) {
            if (element) {
                this.removeSvgClass(
                    element, this.getSelectionClass(element.id)
                );
                if (this.chart.highlightPattern === 'None' && this.chart.highlightColor !== '' && !isNullOrUndefined(this.chart.highlightColor) && this.chart.highlightColor !== 'transparent') {
                    if (element.id.indexOf('Group') > 0) {
                        for (let i: number = 0; i < element.children.length; i++) {
                            element.children[i as number].setAttribute('fill', (element.id.indexOf('Text') > -1
                                || element.id.indexOf('TextShape') > -1) ? element.children[i as number].getAttribute('fill')
                                : (this.control as Chart).visibleSeries[this.indexFinder(element.id).series].interior);
                        }
                    } else {
                        element.setAttribute('fill', (element.id.indexOf('Text') > -1
                            || element.id.indexOf('TextShape') > -1) ? element.getAttribute('fill')
                            : (this.control as Chart).visibleSeries[this.indexFinder(element.id).series].interior);
                    }
                }
            }
        }
    }
    /**
     * Adds or removes an index from the provided array of indexes.
     *
     * @param {Index[]} indexes - The array of indexes.
     * @param {Index} index - The index to add or remove.
     * @param {boolean} [isAdd] - Optional parameter to specify whether to add or remove the index. Defaults to true (add).
     * @returns {void}
     */
    public addOrRemoveIndex(indexes: Index[], index: Index, isAdd?: boolean): void {
        for (let i: number = 0; i < indexes.length; i++) {
            if (this.toEquals(indexes[i as number], index, this.isSeriesMode)) {
                indexes.splice(i, 1);
                i--;
            }
        }
        if (isAdd) { indexes.push(index); }
    }
    /**
     * Checks if two Index objects are equal.
     *
     * @param {Index} first - The first Index object.
     * @param {Index} second - The second Index object.
     * @param {boolean} checkSeriesOnly - Specifies whether to check series properties only.
     * @returns {boolean} - True if the two Index objects are equal, otherwise false.
     */
    public toEquals(first: Index, second: Index, checkSeriesOnly: boolean): boolean {
        return ((first.series === second.series || (this.currentMode === 'Cluster' && !checkSeriesOnly))
            && (checkSeriesOnly || (first.point === second.point)));
    }
    /**
     * Redraws the selection or highlight on the chart.
     *
     * @param {Chart} chart - The chart instance.
     * @param {SelectionMode | HighlightMode} oldMode - The previous selection or highlight mode.
     * @param {boolean} chartRedraw - Specifies whether to redraw the entire chart.
     * @returns {void}
     */
    public redrawSelection(chart: Chart, oldMode: SelectionMode | HighlightMode, chartRedraw?: boolean): void {
        this.isSeriesMode = oldMode === 'Series';
        if (!isNullOrUndefined(oldMode)) {
            if (oldMode.indexOf('Drag') !== -1 || oldMode === 'Lasso' || chartRedraw) {
                chart.isRedrawSelection = false;
            } else {
                chart.isRedrawSelection = true;
            }
        }
        let selectedDataIndexes: Indexes[] = <Indexes[]>extend([], this.selectedDataIndexes, null, true);
        const highlightDataIndexes: Indexes[] = <Indexes[]>extend([], this.highlightDataIndexes, null, true);
        if (this.styleId.indexOf('highlight') > 0 && highlightDataIndexes.length > 0 ) {
            this.removeSelectedElements(chart, this.highlightDataIndexes, chart.series);
            selectedDataIndexes = highlightDataIndexes;
        } else {
            this.removeSelectedElements(chart, this.selectedDataIndexes, chart.series);
        }
        this.blurEffect(chart.element.id, chart.visibleSeries, false);
        this.selectDataIndex(chart, selectedDataIndexes);
    }
    /**
     * Handles selection on legend item click.
     *
     * @param {Chart} chart - The chart instance.
     * @param {number} series - The index of the series.
     * @param {Element} targetElement - The target element clicked.
     * @param {string} eventType - The type of event triggered.
     * @returns {void}
     */
    public legendSelection(chart: Chart, series: number, targetElement: Element, eventType: string): void {
        if (this.boostLegendSelection(chart, series, eventType)) { return; }
        if (eventType === 'mousemove') {
            if (targetElement.id.indexOf('text') > 1) {
                targetElement = getElement(targetElement.id.replace('text', 'shape'));
            }
            if (targetElement.id.indexOf('marker') > 1) {
                targetElement = getElement(targetElement.id.replace('_marker', ''));
            }
            if (targetElement.id.indexOf('g') > 1) {
                targetElement = getElement(targetElement.id.replace('_g_', '_shape_'));
            }
            if (targetElement.hasAttribute('class') && (targetElement.getAttribute('class').indexOf('highlight') > -1 ||
                targetElement.getAttribute('class').indexOf('selection') > -1)) {
                return;
            }
            if (this.checkLegendTemplateAncestor(targetElement, true) === true) {
                return;
            }
            this.currentMode = this.chart.highlightMode;
        }
        const isPreSelected: boolean = this.isAlreadySelected(targetElement, eventType);
        if (isPreSelected) {
            let seriesStyle: string = this.generateStyle(chart.visibleSeries[series as number]);
            let selectedElements: NodeListOf<HTMLElement> =  <NodeListOf<HTMLElement>>(document.querySelectorAll('.' + seriesStyle));
            this.isSeriesMode = this.currentMode === 'Series';
            const isBlurEffectNeeded: boolean = true;
            if (selectedElements.length > 0) {
                this.removeSelection(chart, series, selectedElements, seriesStyle, isBlurEffectNeeded);
            } else {
                for (const element of chart.visibleSeries) {
                    if (element.index !== series && !chart.isMultiSelect) {
                        seriesStyle = this.generateStyle(chart.visibleSeries[element.index]);
                        selectedElements = document.querySelectorAll('.' + seriesStyle);
                        this.removeSelection(chart, series, selectedElements, seriesStyle, isBlurEffectNeeded);
                    }
                }
                let seriesElements: Element[] = [];
                if (this.rangeColorMappingEnabled()) {
                    for (let i: number = 0, a: HTMLCollection = chart.visibleSeries[0].seriesElement.children; i < a.length; i++) {
                        const point: Element = a[i as number];
                        if (targetElement.getAttribute('fill') === point.getAttribute('fill')) {
                            if (chart.visibleSeries[0].marker.dataLabel.visible) {
                                const pointIndex: number = this.indexFinder(point.id).point;
                                if (!isNaN(pointIndex) && pointIndex >= 0) {
                                    const dataLabel: Element = document.getElementById(`${this.chart.element.id}_Series_0_Point_${pointIndex}_Text_0`);
                                    const dataLabelBorder: Element = document.getElementById(`${this.chart.element.id}_Series_0_Point_${pointIndex}_TextShape_0`);
                                    if (dataLabel) {
                                        seriesElements.push(dataLabel);
                                    }
                                    if (dataLabelBorder) {
                                        seriesElements.push(dataLabelBorder);
                                    }
                                }
                            }
                            seriesElements.push(point);
                        }
                    }
                    for (const element of seriesElements) {
                        if (isNullOrUndefined(element)) {
                            return;
                        }
                        this.checkSelectionElements(element, seriesStyle, false, true, series);
                    }
                }
                else {
                    if (chart.visibleSeries[series as number].visible) {
                        seriesElements = this.getSeriesElements(chart.visibleSeries[series as number]);
                        for (const seriesElement of seriesElements) {
                            if (isNullOrUndefined(seriesElement)) {
                                return;
                            }
                            this.checkSelectionElements(seriesElement, seriesStyle, false, true, series);
                        }
                    }
                }
                this.isSeriesMode = true;
                this.selection(chart, new Index(series, NaN), seriesElements);
                this.isSeriesMode = chart.selectionMode === 'Series';
                this.blurEffect(chart.element.id, chart.visibleSeries, true, series);
            }
        }
    }

    /**
     * Traverses ancestor elements to check if the target is inside a legend template,
     * and whether the corresponding series is already highlighted or selected.
     *
     * @param {Element} element - The starting element to traverse upward from.
     * @param {boolean} [checkHighlightState=false] - When true, also checks if the series style is already applied.
     *   Returns `true` (highlighted) only if a matching style class is found on the DOM;
     *   returns `false` (not yet highlighted) if inside a template but no style applied.
     *   When false, simply returns `true` if any legend template ancestor is found.
     * @returns {boolean | null} - `true` if should early-return, `false` if inside template but not highlighted, `null` if not inside any legend template.
     */
    private checkLegendTemplateAncestor(element: Element, checkHighlightState: boolean = false): boolean | null {
        let ancestor: Element = element;
        while (ancestor) {
            if (ancestor.id &&
                ancestor.id.indexOf(this.chart.element.id + '_chart_legend_template_') > -1) {
                if (!checkHighlightState) {
                    return true;
                }
                const seriesIndex: number = parseInt(ancestor.id.split('_chart_legend_template_')[1], 10);
                const seriesStyle: string = this.generateStyle(this.chart.visibleSeries[seriesIndex as number]);
                return document.querySelectorAll('.' + seriesStyle).length > 0;
            }
            ancestor = ancestor.parentElement;
        }
        return null;
    }

    /**
     * Checks if range color mapping is enabled for the chart.
     *
     * @returns {boolean} - Returns true if range color mapping is enabled, otherwise false.
     */
    public rangeColorMappingEnabled(): boolean {
        if ((this.chart.rangeColorSettings && this.chart.rangeColorSettings.length > 0 && this.chart.visibleSeries.length === 1 &&
            this.chart.rangeColorSettings[0].colors.length > 0  &&
            (this.chart.series[0].type === 'Column' || this.chart.series[0].type === 'Bar' ||
                this.chart.series[0].type === 'Scatter' || this.chart.series[0].type === 'Bubble'))) {
            return true;
        }
        else {
            return false;
        }
    }
    public removeSelection(
        chart: Chart, series: number, selectedElements: NodeListOf<HTMLElement>,
        seriesStyle: string, isBlurEffectNeeded: boolean): void {
        if (selectedElements.length > 0) {
            const elements: Element[] = [];
            for (let i: number = 0; i < selectedElements.length; i++) {
                elements.push(selectedElements[i as number]);
            }
            this.removeStyles(elements);
            this.isSeriesMode = true;
            this.addOrRemoveIndex(this.selectedDataIndexes, new Index(series, NaN));
            for (const value of chart.visibleSeries) {
                seriesStyle = this.generateStyle(value);
                if (document.querySelectorAll('.' + seriesStyle).length > 0) {
                    for (const element of elements) {
                        this.checkSelectionElements(element, seriesStyle, true, true, series);
                    }
                    isBlurEffectNeeded = false;
                    break;
                }
            }
            if (isBlurEffectNeeded) {
                this.isSeriesMode = chart.selectionMode === 'Series';
                this.blurEffect(chart.element.id, chart.visibleSeries);
            }
        }
    }
    /**
     * Retrieves the SVG elements associated with a particular series in the chart.
     *
     * @param {SeriesModel} series - The series for which to retrieve the SVG elements.
     * @returns {Element[]} - An array of SVG elements representing the series.
     */
    public getSeriesElements(series: SeriesModel): Element[] {
        const seriesElements: Element[] = [(<Series>series).seriesElement];
        if (series.marker.visible && series.type !== 'Scatter' && series.type !== 'Bubble' && !(<Series>series).isRectSeries) {
            seriesElements.push((<Series>series).symbolElement);
        } else if (series.marker.visible && (<Series>series).isRectSeries) {
            seriesElements.push((<Series>series).symbolElement);
        }
        if (series.marker.dataLabel.visible) {
            seriesElements.push((<Series>series).textElement);
            seriesElements.push((<Series>series).shapeElement);
        }
        return seriesElements;
    }
    /**
     * Finds the index associated with a particular element ID.
     *
     * @param {string} id - The ID of the element to find the index for.
     * @returns {Index} - The index associated with the element ID.
     */
    public indexFinder(id: string): Index {
        let ids: string[] = ['NaN', 'NaN'];
        if (id.indexOf('SeriesGroup') > -1) {
            ids = id.split('SeriesGroup');
            ids[0] = ids[1];
        } else if (id.indexOf('SymbolGroup') > -1) {
            ids = id.split('SymbolGroup');
            ids[0] = ids[1];
        } else if (id.indexOf('_Point_') > -1) {
            ids = id.split('_Series_')[1].split('_Point_');
        }else if (id.indexOf('_border_') > -1) {
            ids[0] = id.split('_border_')[1];
        }else if (id.indexOf('_Series_') > -1) {
            ids[0] = id.split('_Series_')[1];
        } else if (id.indexOf('_chart_legend_shape_') > -1) {
            ids = id.split('_chart_legend_shape_');
            ids[0] = ids[1];
        }
        else if (id.indexOf('TextGroup') > -1) {
            ids = id.split('TextGroup');
            ids[0] = ids[1];
        }
        else if (id.indexOf('ShapeGroup') > -1) {
            ids = id.split('ShapeGroup');
            ids[0] = ids[1];
        }
        return new Index(parseInt(ids[0], 10), parseInt(ids[1], 10));
    }
    /**
     * Calculates the elements selected by dragging a rectangle on the chart.
     *
     * @param {Chart} chart - The chart instance.
     * @param {Rect} dragRect - The rectangle representing the selection area.
     * @param {boolean} isClose - Flag indicating whether the selection should be close.
     * @returns {void}
     */
    public calculateDragSelectedElements(chart: Chart, dragRect: Rect, isClose?: boolean): void {
        this.removeSelectedElements(chart, this.selectedDataIndexes, chart.series);
        const isLasso: boolean = chart.selectionMode === 'Lasso';
        const rect: Rect = new Rect(dragRect.x, dragRect.y, dragRect.width, dragRect.height);
        const axisOffset: ChartLocation = new ChartLocation(
            chart.chartAxisLayoutPanel.seriesClipRect.x,
            chart.chartAxisLayoutPanel.seriesClipRect.y
        );
        this.removeOffset(rect, axisOffset);
        let points: Points[];
        let index: Index;
        let selectedPointValues: { x: string | number | Date, y: number }[] = [];
        const selectedSeriesValues: { x: string | number | Date, y: number }[][] = [];
        this.isSeriesMode = false;
        const isDragResize: boolean = (chart.allowMultiSelection) && (this.rectGrabbing || this.resizing);
        this.rectPoints = this.dragRectArray[isDragResize ? this.targetIndex : this.count] =
            new Rect(dragRect.x, dragRect.y, dragRect.width, dragRect.height);
        if (dragRect.width && dragRect.height && !isClose) {
            const rt: Rect = new Rect(dragRect.x, dragRect.y, dragRect.width, dragRect.height);
            this.removeOffset(rt, axisOffset);
            this.filterArray[isDragResize ? this.targetIndex : this.count] = rt;
        }
        for (const series of chart.visibleSeries) {
            if (series.visible) {
                points = (<Series>series).points;
                selectedPointValues = [];
                let xAxisOffset: number;
                let yAxisOffset: number;
                if ((chart.isTransposed || series.type.indexOf('Bar') !== -1) &&
                    !(chart.isTransposed && series.type.indexOf('Bar') !== -1)) {
                    xAxisOffset = series.xAxis.rect.y - axisOffset.y;
                    yAxisOffset = series.yAxis.rect.x - axisOffset.x;
                } else {
                    xAxisOffset = series.xAxis.rect.x - axisOffset.x;
                    yAxisOffset = series.yAxis.rect.y - axisOffset.y;
                }
                for (let j: number = 0; j < points.length; j++) {
                    const yValue: number = (series.type !== 'RangeArea' || series.type.indexOf('SplineRangeArea') > -1 || series.type.indexOf('RangeStepArea') > -1) ? points[j as number].yValue :
                        points[j as number].regions[0].y;
                    let isCurrentPoint: boolean;
                    let selectedPointX: string | number | Date = points[j as number].xValue;
                    if (chart.primaryXAxis.valueType === 'Category') {
                        selectedPointX = isNullOrUndefined(points[j as number].x) ? '' : points[j as number].x.toLocaleString();
                    } else if (chart.primaryXAxis.valueType === 'DateTime') {
                        selectedPointX = new Date(points[j as number].xValue);
                    }
                    if (series.type === 'BoxAndWhisker') {
                        isCurrentPoint = points[j as number].regions.some((region: Rect): boolean => {
                            return withInBounds(
                                region.x + xAxisOffset,
                                region.y + yAxisOffset, rect
                            );
                        });
                    } else {
                        if (chart.selectionMode === 'Lasso') {
                            isCurrentPoint = points[j as number].isSelect;
                        } else {
                            isCurrentPoint = (chart.allowMultiSelection) ?
                                this.isPointSelect(points[j as number], xAxisOffset, yAxisOffset, this.filterArray) :
                                (points[j as number].symbolLocations || []).some((location: ChartLocation) => {
                                    return location && withInBounds(location.x + xAxisOffset, location.y + yAxisOffset, rect);
                                });
                        }
                    }
                    if (isCurrentPoint && series.category !== 'Indicator') {
                        index = new Index((<Series>series).index, points[j as number].index);
                        const dragElements: Element[] = this.findElements(
                            chart, series, index, '', !series.isRectSeries ? series.marker.visible : false);
                        if (series.marker.dataLabel.visible) {
                            for (const label of this.getPointDataLabelElements(chart, series.index, points[j as number].index)) {
                                dragElements.push(label);
                            }
                        }
                        this.selection(chart, index, dragElements);
                        selectedPointValues.push({ x: selectedPointX, y: yValue });
                    }
                    if (isCurrentPoint && (series.type === 'RangeArea' || series.type === 'SplineRangeArea' || series.type === 'RangeStepArea')) {
                        selectedPointValues.push({ x: selectedPointX, y: points[j as number].regions[0].y });
                    }
                }
                selectedSeriesValues.push(selectedPointValues);
            }
        }
        this.blurEffect(chart.element.id, chart.visibleSeries);
        const x: number = isLasso ? chart.mouseDownX : (dragRect.x + dragRect.width);
        const y: number = isLasso ? chart.mouseDownY : dragRect.y;
        if (!isClose) {
            this.createCloseButton(x, y);
        }
        const args: IDragCompleteEventArgs = {
            name: dragComplete,
            selectedDataValues: selectedSeriesValues,
            cancel: false
        };
        chart.trigger(dragComplete, args);
    }

    private removeOffset(rect: Rect, clip: ChartLocation): void {
        rect.x -= clip.x;
        rect.y -= clip.y;
    }
    private isPointSelect(
        points: Points, xAxisOffset: number, yAxisOffset: number,
        rectCollection: Rect[]): boolean {
        const location: ChartLocation = points.symbolLocations ? points.symbolLocations[0] : null;
        for (const rect of rectCollection) {
            if (rect && location && withInBounds(location.x + xAxisOffset, location.y + yAxisOffset, rect)) {
                return true;
            }
        }
        return false;
    }
    /**
     * Draws the dragging rectangle on the chart.
     *
     * @param {Chart} chart - The chart instance.
     * @param {Rect} dragRect - The rectangle representing the dragging area.
     * @returns {void}
     */
    public drawDraggingRect(chart: Chart, dragRect: Rect): void {
        const cartesianLayout: Rect = chart.chartAxisLayoutPanel.seriesClipRect;
        const border: number = chart.chartArea.border.width;
        const rectFill: string = chart.themeStyle.selectionRectFill;
        const rectStroke: string = chart.themeStyle.selectionRectStroke;
        const isLasso: boolean = chart.selectionMode === 'Lasso';
        if (this.isdrawRect) {
            cartesianLayout.x = cartesianLayout.x - border / 2;
            cartesianLayout.y = cartesianLayout.y - border / 2;
            cartesianLayout.width = cartesianLayout.width + border;
            cartesianLayout.height = cartesianLayout.height + border;
            this.isdrawRect = false;
        }
        switch (chart.selectionMode) {
        case 'DragX':
            dragRect.y = cartesianLayout.y;
            dragRect.height = cartesianLayout.height;
            break;
        case 'DragY':
            dragRect.x = cartesianLayout.x;
            dragRect.width = cartesianLayout.width;
            break;
        }
        if ((dragRect.width < 5 || dragRect.height < 5) && !isLasso) {
            return null;
        }
        const isDragMode: boolean = chart.selectionMode.indexOf('Drag') > -1 || chart.selectionMode === 'Lasso';
        if ((chart.allowMultiSelection) && isDragMode) {
            let element: Element;
            let dragGroup: Element;
            let multiGroup: Element = getElement(this.multiRectGroup);
            if (!multiGroup) {
                multiGroup = chart.svgRenderer.createGroup({ id: this.multiRectGroup });
                chart.svgObject.appendChild(multiGroup);
            }
            if (this.rectGrabbing || this.resizing) {
                const rectElement: Element = getElement(this.draggedRect + this.targetIndex);
                if (rectElement.nextSibling) {
                    remove(rectElement.nextSibling);
                }
                this.setAttributes(rectElement, dragRect);
            } else if (!getElement(this.draggedRectGroup + this.count)) {
                dragGroup = chart.svgRenderer.createGroup({ id: this.draggedRectGroup + this.count });
                const svgElement: HTMLElement = document.getElementById(chart.element.id + '_series_svg');
                if (chart.enableCanvas) {
                    svgElement.appendChild(dragGroup);
                }
                else {
                    multiGroup.appendChild(dragGroup);
                }
                // chart.enableCanvas ? svgElement.appendChild(dragGroup) : multiGroup.appendChild(dragGroup);
            }
            if (!(chart.selectionMode === 'Lasso')) {
                element = chart.svgRenderer.drawRectangle(new RectOption(
                    this.draggedRect + this.count, rectFill, { color: rectStroke, width: 1 }, 1, dragRect, 0, 0, '', chart.theme.indexOf('Fluent2') < 1 ? '3' : ''));
                (element as HTMLElement).style.cursor = 'move';
            } else {
                element = chart.svgRenderer.drawPath(
                    new PathOption(
                        this.lassoPath + this.count, rectFill, 3,
                        rectStroke, 1, '', this.path
                    )
                );
            }
            if (!dragGroup && !this.rectGrabbing && !this.resizing) {
                getElement(this.draggedRectGroup + this.count).appendChild(element);
            } else if (!this.rectGrabbing && !this.resizing) {
                dragGroup.appendChild(element);
            }
        } else {
            let element: Element = isLasso ?
                getElement(this.lassoPath) : getElement(this.draggedRect);
            if (this.closeIcon) { removeElement(this.closeIconId); }
            if (element) {
                if (isLasso) {
                    element.setAttribute('d', this.path);
                } else {
                    this.setAttributes(element, dragRect);
                }
            } else {
                const dragGroup: Element = chart.svgRenderer.createGroup({ id: this.draggedRectGroup });
                const svgElement: HTMLElement = document.getElementById(chart.element.id + '_series_svg');
                if (chart.enableCanvas) {
                    svgElement.appendChild(dragGroup);
                }
                else {
                    chart.svgObject.appendChild(dragGroup);
                }
                // chart.enableCanvas ? svgElement.appendChild(dragGroup) : chart.svgObject.appendChild(dragGroup);
                if (!(chart.selectionMode === 'Lasso')) {
                    element = chart.svgRenderer.drawRectangle(new RectOption(
                        this.draggedRect, rectFill, { color: rectStroke, width: 1 }, 1, dragRect, 0, 0, '', chart.theme.indexOf('Fluent2') < 1 ? '3' : ''));
                } else {
                    element = chart.svgRenderer.drawPath(new PathOption(this.lassoPath, rectFill, 3, rectStroke, 1, '', this.path));
                }
                //element.setAttribute('style', 'cursor:move;');
                dragGroup.appendChild(element);
            }
        }
    }

    /**
     * Retrieves the index of a particular item based on its identifier.
     *
     * @param {string} id - The identifier of the item.
     * @returns {number} - The index of the item, or -1 if not found.
     */
    private getIndex(id: string): number {
        let i: number;
        for (i = id.length - 1; i > 0; i--) {
            const x: number = Number(id[i as number]);
            if (!isNaN(x)) {
                continue;
            } else {
                break;
            }
        }
        const index: number = +id.substr(i + 1, id.length - 1);
        return index;
    }
    private createCloseButton(x: number, y: number): void {
        const isMultiDrag: boolean = this.chart.allowMultiSelection;
        const circleStroke: string = this.chart.themeStyle.selectionCircleStroke;
        const isDrag: boolean = this.rectGrabbing || this.resizing;
        const closeIcon: Element = this.chart.svgRenderer.createGroup({
            id: this.closeIconId + (isMultiDrag ? (isDrag ? this.targetIndex : this.count) : ''),
            style: 'cursor:pointer; visibility: visible;'
        });
        closeIcon.appendChild(this.chart.svgRenderer.drawCircle(
            new CircleOption(
                this.closeIconId + '_circle' + (isMultiDrag ? (isDrag ? this.targetIndex : this.count) : ''), '#FFFFFF',
                { color: circleStroke, width: 1 }, 1, x, y, 10)
        ));
        const direction: string = 'M ' + (x - 4) + ' ' + (y - 4) + ' L ' + (x + 4) + ' ' + (y + 4) + ' M ' + (x - 4) + ' ' + (y + 4) +
            ' L ' + (x + 4) + ' ' + (y - 4);
        closeIcon.appendChild(this.chart.svgRenderer.drawPath(
            {
                id: this.closeIconId + '_cross' +
                    (isMultiDrag ? (isDrag ? this.targetIndex : this.count) : ''), d: direction,
                stroke: circleStroke, 'stroke-width': 2, fill: circleStroke
            })
        );
        this.closeIcon = closeIcon;
        const pathElement: Element = getElement(this.draggedRectGroup + (isMultiDrag ? (isDrag ? this.targetIndex : this.count) : ''));
        if (pathElement) {
            pathElement.appendChild(closeIcon);
        }
    }
    /**
     * Method to remove dragged element.
     *
     * @returns {void}
     * @private
     */

    public removeDraggedElements(chart: Chart, targetElement: HTMLElement, eventType: string): void {
        if ((targetElement.id && targetElement.id.indexOf(this.closeIconId) > -1) && (eventType.indexOf('move') === -1)) {
            let isSelectedvalues: boolean = true;
            if ((chart.allowMultiSelection)) {
                const index: number = this.getIndex(targetElement.id);
                const multiRectGroupElement: Element = getElement(this.multiRectGroup);
                remove(getElement(this.draggedRectGroup + index));
                this.dragRectArray[index as number] = null;
                this.filterArray[index as number] = null;
                this.totalSelectedPoints[index as number] = null;
                if (multiRectGroupElement && multiRectGroupElement.childElementCount === 0) {
                    removeElement(multiRectGroupElement);
                    this.dragRectArray = [];
                    this.filterArray = [];
                    this.totalSelectedPoints = [];
                }
                if (this.currentMode === 'Lasso') {
                    if (this.multiDataIndexes[index as number] != null) {
                        for (let i: number = 0; i < this.multiDataIndexes[index as number].length; i++) {
                            this.multiDataIndexes[index as number][i as number].isSelect = false;
                        }
                    }
                    this.multiDataIndexes[index as number] = null;
                    for (let j: number = 0; j < this.multiDataIndexes.length; j++) {
                        if (this.multiDataIndexes[j as number] != null) {
                            isSelectedvalues = false;
                            for (let k: number = 0; k < this.multiDataIndexes[j as number].length; k++) {
                                this.multiDataIndexes[j as number][k as number].isSelect = true;
                            }
                        }
                    }
                    this.calculateDragSelectedElements(chart, this.dragRect, true);
                } else if (this.filterArray.length) {
                    for (let i: number = 0; i < this.filterArray.length; i++) {
                        if (this.filterArray[i as number]) {
                            isSelectedvalues = false;
                            this.calculateDragSelectedElements(chart, this.filterArray[i as number], true);
                        }
                    }
                } else {
                    this.calculateDragSelectedElements(chart, new Rect(0, 0, 0, 0), true);
                }
            } else {
                remove(getElement(this.draggedRectGroup));
                this.removeSelectedElements(chart, this.selectedDataIndexes, chart.series);
            }
            this.blurEffect(chart.element.id, chart.visibleSeries);
            this.changeCursorStyle(false, chart.svgObject, 'auto');
            if (!(chart.allowMultiSelection) || isSelectedvalues) {
                this.rectPoints = null;
            }
        }
    }
    /**
     * Updates the selection rectangle during resizing.
     *
     * @param {Chart} chart - The chart instance.
     * @param {ChartLocation} location - The location of the resizing action.
     * @param {boolean} [tapped=false] - Indicates whether the resizing action was initiated by tapping.
     * @param {Element} [target] - The target element of the resizing action.
     * @returns {void}
     */
    public resizingSelectionRect(chart: Chart, location: ChartLocation, tapped?: boolean, target?: Element): void {
        let rect: Rect;
        if (((chart.allowMultiSelection) && (target.id.indexOf('_ej2_drag_rect') > -1)) ||
            this.dragRectArray[this.targetIndex]) {
            if (target && target.id.indexOf('_ej2_drag_rect') > -1) {
                this.targetIndex = this.getIndex(target.id);
            }
            const r: Rect = this.dragRectArray[this.targetIndex];
            rect = new Rect(r.x, r.y, r.width, r.height);
        }
        if (!(chart.allowMultiSelection)) {
            rect = new Rect(this.rectPoints.x, this.rectPoints.y, this.rectPoints.width, this.rectPoints.height);
        }
        if (rect) {
            const resize: boolean = this.findResizeMode(chart.svgObject, rect, location);
            if (this.resizing) {
                rect = getDraggedRectLocation(
                    rect.x, rect.y, (rect.x + rect.width), (rect.y + rect.height),
                    chart.chartAxisLayoutPanel.seriesClipRect
                );
                this.drawDraggingRect(chart, rect);
                this.dragRect = rect;
            }
            if (tapped) {
                this.resizing = resize;
            }
        } else {
            return;
        }
    }
    private findResizeMode(chartSvgObject: Element, rect: Rect, location: ChartLocation): boolean {
        let cursorStyle: string = 'se-resize';
        let resize: boolean = false;
        if (!this.resizing) {
            const resizeEdges: Rect[] = [new Rect(rect.x, (rect.y), rect.width - 5, 5), // top
                new Rect((rect.x), rect.y, 5, rect.height), //left
                new Rect(rect.x, (rect.y + rect.height - 5), rect.width - 5, 5), //bottom
                new Rect((rect.x + rect.width - 5), rect.y + 5, 5, rect.height - 15), //right
                new Rect((rect.x + rect.width - 10), (rect.y + rect.height - 10), 10, 10)]; //corner
            for (let i: number = 0; i < resizeEdges.length; i++) {
                if (withInBounds(location.x, location.y, resizeEdges[i as number])) {
                    cursorStyle = (i === 4) ? cursorStyle : (i % 2 === 0) ? 'ns-resize' : 'ew-resize';
                    resize = true;
                    this.resizeMode = i;
                    break;
                }
            }
        } else {
            const x: number = rect.x;
            const y: number = rect.y;
            let width: number = (location.x - x);
            let height: number = (location.y - y);
            switch (this.resizeMode) {
            case 0:
                height = Math.abs((rect.height + rect.y) - location.y);
                rect.y = Math.min((rect.height + rect.y), location.y);
                rect.height = height;
                break;
            case 1:
                width = Math.abs((rect.width + rect.x) - location.x);
                rect.x = Math.min((rect.width + rect.x), location.x);
                rect.width = width;
                break;
            case 2:
                rect.height = Math.abs(height);
                rect.y = Math.min(location.y, y);
                break;
            case 3:
                rect.width = Math.abs(width);
                rect.x = Math.min(location.x, x);
                break;
            case 4:
                rect.width = Math.abs(width);
                rect.height = Math.abs(height);
                rect.x = Math.min(location.x, x);
                rect.y = Math.min(location.y, y);
                break;
            }
        }
        if (this.currentMode !== 'Lasso') {
            this.changeCursorStyle(
                resize, getElement((this.chart.allowMultiSelection) ? this.draggedRect +
                    this.targetIndex : this.draggedRect),
                cursorStyle
            );
        }
        this.changeCursorStyle(resize, chartSvgObject, cursorStyle);
        return resize;
    }
    private changeCursorStyle(isResize: boolean, rectelement: Element, cursorStyle: string): void {
        cursorStyle = isResize ? cursorStyle : (this.control.svgObject === rectelement) ? 'auto' : 'move';
        if (rectelement) {
            (rectelement as HTMLElement).style.cursor = cursorStyle;
        }
    }
    private removeSelectedElements(chart: Chart, index: Index[], seriesCollection: SeriesModel[]): void {
        index = chart.isRedrawSelection ? index : index.splice(0, index.length); // No need to remove selected indexes while redrawing
        let seriesElements: Element[];
        for (const series of seriesCollection) {
            if (series.visible) {
                seriesElements = this.getSeriesElements(series);
                this.removeStyles(seriesElements);
                for (const seriesElement of seriesElements) {
                    if (seriesElement) { this.removeStyles(this.getChildren(seriesElement)); }
                }
            }
        }
    }
    private setAttributes(ele: Element, object: Object): void {
        const keys: string[] = Object.keys(object);
        for (const key of keys) {
            ele.setAttribute(key, object[key as string]);
        }
    }
    /**
     * Updates the position of the dragged rectangle.
     *
     * @param {Chart} chart - The chart instance.
     * @param {Rect} grabbedPoint - The rectangle representing the grabbed point.
     * @param {boolean} [doDrawing=false] - Indicates whether to redraw the dragging rectangle.
    //  * @param {Element} [target] - The target element related to the dragging action.
     * @returns {void}
     */
    public draggedRectMoved(chart: Chart, grabbedPoint: Rect, doDrawing?: boolean): void {
        let rect: Rect;
        if ((this.resizing || this.rectGrabbing) && (chart.allowMultiSelection)) {
            const r: Rect = this.dragRectArray[this.targetIndex];
            rect = new Rect(r.x, r.y, r.width, r.height);
        } else {
            rect = new Rect(this.rectPoints.x, this.rectPoints.y, this.rectPoints.width, this.rectPoints.height);
        }
        rect.x -= (grabbedPoint.x - chart.mouseX);
        rect.y -= (grabbedPoint.y - chart.mouseY);
        rect = getDraggedRectLocation(rect.x, rect.y, rect.x + rect.width, rect.height + rect.y, chart.chartAxisLayoutPanel.seriesClipRect);
        if (doDrawing) {
            this.drawDraggingRect(chart, rect);
        } else {
            this.calculateDragSelectedElements(chart, rect);
        }
    }

    private mouseLeave(event: Event): void {
        if ((this.chart.highlightModule as Selection) === this && this.chart.boostModule && this.chart.boostModule.highlighted.length) {
            this.chart.boostModule.highlighted = [];
            this.boostLegendHover = false;
            this.chart.boostModule.refresh();
            this.updateBoostLegend();
        }
        this.completeSelection(event.target as HTMLElement, event.type);
    }
    /**
     * Completes the selection process.
     *
     * @param {HTMLElement} target - The target element where the selection is completed.
     * @param {string} eventType - The type of event that triggered the selection completion.
     * @returns {void}
     */
    public completeSelection(target: HTMLElement, eventType: string): void {
        const chart: Chart = this.chart;
        if (chart.selectionMode === 'None') {
            return;
        }
        this.currentMode = chart.selectionMode;
        if ((this.dragging || this.resizing) && this.dragRect.width > 5 && this.dragRect.height > 5) {
            this.calculateDragSelectedElements(chart, this.dragRect);
        } else if (!(chart.allowMultiSelection) && this.rectGrabbing &&
            this.rectPoints.width && this.rectPoints.height) {
            this.draggedRectMoved(chart, this.dragRect);
        } else if (this.rectGrabbing && this.dragRectArray[this.targetIndex].width && this.dragRectArray[this.targetIndex].height) {
            this.draggedRectMoved(chart, this.dragRect);
        }
        if (chart.selectionMode === 'Lasso' && this.dragging && this.path) {
            if ((this.path as string).indexOf('L') !== -1) {
                if (!(chart.allowMultiSelection)) {
                    getElement(this.lassoPath).setAttribute('d', this.path + 'Z');
                    this.pointChecking(getElement(this.lassoPath) as SVGPathElement);
                } else if (getElement(this.lassoPath + this.count)) {
                    getElement(this.lassoPath + this.count).setAttribute('d', this.path + 'Z');
                    this.pointChecking(getElement(this.lassoPath + this.count) as SVGPathElement);
                }
                if (this.dragging || this.resizing) {
                    this.calculateDragSelectedElements(chart, this.dragRect);
                }
            }
        }
        this.dragging = false;
        this.rectGrabbing = false;
        this.resizing = false;
        this.removeDraggedElements(chart, target, eventType);
    }
    private getDragRect(chart: Chart, seriesClipRect: Rect): Rect {
        return getDraggedRectLocation(chart.mouseDownX, chart.mouseDownY, chart.mouseX, chart.mouseY, seriesClipRect);
    }

    /**
     * Initiates the drag operation.
     *
     * @param {Chart} chart - The chart instance where the drag operation is initiated.
     * @param {Rect} seriesClipRect - The clipping rectangle of the series.
     * @param {number} mouseDownX - The X-coordinate where the mouse was pressed down.
     * @param {number} mouseDownY - The Y-coordinate where the mouse was pressed down.
     * @param {Event} event - The event object associated with the mouse down event.
     * @returns {void}
     */
    public dragStart(chart: Chart, seriesClipRect: Rect, mouseDownX: number, mouseDownY: number, event: Event): void {
        const mode: SelectionMode = chart.selectionMode;
        this.currentMode = chart.selectionMode;
        this.dragging = (mode.indexOf('Drag') > - 1 || mode === 'Lasso') && (chart.isDoubleTap || !chart.isTouch) &&
            chart.chartAreaType !== 'PolarRadar';
        const target: HTMLElement = <HTMLElement>event.target;
        this.path = undefined;
        if (this.dragging) {
            this.count = getElement(this.multiRectGroup) ? (this.count + 1) : 0;
            this.dragRect = new Rect(chart.mouseDownX, chart.mouseDownY, 0, 0);
            if (chart.mouseDownX < seriesClipRect.x || chart.mouseDownX > (seriesClipRect.x + seriesClipRect.width) ||
                chart.mouseDownY < seriesClipRect.y || chart.mouseDownY > (seriesClipRect.y + seriesClipRect.height)) {
                this.dragging = false;
            }
        }
        if (mode === 'Lasso') {
            for (const series of chart.visibleSeries) {
                if (series.visible) {
                    for (const point of series.points) {
                        if (!(chart.allowMultiSelection)) {
                            point.isSelect = false;
                        }
                    }
                }
            }
        }
        if (!(mode === 'Lasso')) {
            if (this.rectPoints && !(chart.allowMultiSelection)) {
                this.dragRect = new Rect(chart.mouseDownX, chart.mouseDownY, 0, 0);
                this.resizingSelectionRect(chart, new ChartLocation(mouseDownX, mouseDownY), true);
                this.rectGrabbing = withInBounds(mouseDownX, mouseDownY, this.rectPoints);
            }
            if ((chart.allowMultiSelection)) {
                const index: number = this.getIndex(target.id);
                this.targetIndex = this.isDragRect(target.id) ? index : undefined;
                if (this.dragRectArray.length && this.isDragRect(target.id)) {
                    this.resizingSelectionRect(chart, new ChartLocation(mouseDownX, mouseDownY), true, target);
                    this.rectGrabbing = withInBounds(mouseDownX, mouseDownY, this.dragRectArray[index as number]);
                }
            }
        }
    }

    private isDragRect(id: string): boolean {
        return id.indexOf('_ej2_drag_rect') > -1;
    }
    /**
     * Handles the mouse move event.
     *
     * @param {PointerEvent | TouchEvent} event - The pointer event or touch event associated with the mouse move.
     * @returns {void}
     */
    public mouseMove(event: PointerEvent | TouchEvent): void {
        const chart: Chart = this.chart;
        const target: Element = <Element>event.target;
        const eventType: string = event.type;
        if ((this.chart.highlightModule as Selection) === this) { this.boostHighlight(target); }
        if (this.isDragSelectionOwner()) {
            chart.highlightModule.highlightChart(target, eventType);
        } else {
            this.highlightChart(target, eventType);
        }
        if (chart.selectionMode === 'None') {
            return;
        }
        if (eventType === 'touchmove' && (Browser.isIos || Browser.isIos7) && this.dragging && event.preventDefault) {
            event.preventDefault();
        }
        this.selectionAndDrag(chart, target, eventType);
    }

    /**
     * Highlights the specified chart element.
     *
     * @param {Element} target - The target element to highlight.
     * @param {string} eventType - The type of event triggering the highlighting.
     * @returns {void}
     */
    public highlightChart(target: Element, eventType: string): void {
        if (this.chart.highlightMode !== 'None' || this.chart.legendSettings.enableHighlight) {
            if (!isNullOrUndefined(target)) {
                if (target.id.indexOf('_legend_text') > 1) {
                    target = getElement(target.id.replace('text', 'shape'));
                }
                if (target.id.indexOf('marker') > 1) {
                    target = getElement(target.id.replace('_marker', ''));
                }
                if (target.id.indexOf('g') > 1) {
                    target = getElement(target.id.replace('_g_', '_shape_'));
                }
                if ((target).hasAttribute('class') && ((target).getAttribute('class').indexOf('highlight') > -1 ||
                    (!this.isDragSelectionMode() && target.getAttribute('class').indexOf('selection') > -1))) {
                    return;
                }
                if (this.checkLegendTemplateAncestor(target) === true) {
                    return;
                }
                this.calculateSelectedElements(target as HTMLElement, eventType);
                if (this.chart.highlightModule.highlightDataIndexes && this.chart.highlightModule.highlightDataIndexes.length > 0 &&
                    target.id.indexOf('_chart_legend_g_') === -1 && target.id.indexOf('chart_legend_shape') === -1 && target.id.indexOf('_Series_') === -1) {
                    this.removeLegendHighlightStyles();
                }
                else if (this.chart.highlightModule.highlightDataIndexes && this.chart.highlightModule.highlightDataIndexes.length > 0 &&
                    target.id.indexOf('_chart_legend_') === -1 && target.id.indexOf('_Series_') > -1 && this.chart.tooltip && this.chart.tooltip.enableHighlight && this.chart.highlightMode === 'None') {
                    this.removeLegendHighlightStyles(true);
                }
            }
            return;
        }
    }

    /**
     * Handles the selection and dragging functionality for the chart.
     *
     * @param {Chart} chart - The chart instance.
     * @param {Element} target - The target element involved in the selection or dragging action.
     * @param {string} eventType - The type of event triggering the selection or dragging action.
     * @returns {void}
     */
    public selectionAndDrag(chart: Chart, target: Element, eventType: string): void {
        const insideMoving: boolean = withInBounds(chart.mouseX, chart.mouseY, chart.chartAxisLayoutPanel.seriesClipRect);
        if (insideMoving && !this.chart.enableCanvas) {
            if (this.rectGrabbing && !this.resizing) {
                this.draggedRectMoved(chart, this.dragRect, true);
            } else if (this.dragging && !this.resizing) {
                if (chart.selectionMode === 'Lasso') {
                    this.getPath(chart.mouseDownX, chart.mouseDownY, chart.mouseX, chart.mouseY);
                    this.drawDraggingRect(chart, this.dragRect);
                } else {
                    this.dragRect = this.getDragRect(chart, chart.chartAxisLayoutPanel.seriesClipRect);
                    this.drawDraggingRect(chart, this.dragRect);
                }
            }
            if (this.rectPoints && !(chart.allowMultiSelection)) {
                this.resizingSelectionRect(chart, new ChartLocation(chart.mouseX, chart.mouseY), null, target);
            } else if (((chart.allowMultiSelection) && !this.dragging) || this.resizing) {
                this.resizingSelectionRect(chart, new ChartLocation(chart.mouseX, chart.mouseY), null, target);
            }
        } else {
            this.completeSelection(target as HTMLElement, eventType);
        }
    }
    /**
     * Remove highlighted legend when not focused.
     * @param {boolean} tooltipHighlight - Specifies whether the tooltip highlighting is enabled.
     * @private
     * @returns {void}
     */
    public removeLegendHighlightStyles(tooltipHighlight?: boolean): void {
        this.chart.highlightModule.highlightDataIndexes = [];
        const selectedDataIndexes: Indexes[] = this.chart.selectionModule && this.chart.selectionModule.selectedDataIndexes ?
            this.chart.selectionModule.selectedDataIndexes : [];
        let elementCollection: HTMLCollection;
        for (let i: number = 0; i < this.chart.visibleSeries.length; i++) {
            elementCollection = document.getElementsByClassName(this.generateStyle(this.chart.visibleSeries[i as number]));
            if (selectedDataIndexes.length === 0) {
                elementCollection = document.getElementsByClassName(this.generateStyle(this.chart.visibleSeries[i as number]));
                while (elementCollection.length > 0) {
                    const element: HTMLElement = elementCollection[0] as HTMLElement;
                    if (element) {
                        this.removeSvgClass(element, element.getAttribute('class'));
                        if (element.id.indexOf('Group') > 0 && !this.chart.visibleSeries[i as number].isRectSeries) {
                            const seriesIndex: Index = this.indexFinder(element.id);
                            for (let j: number = 0; j < element.children.length; j++) {
                                if (element.children[j as number].nodeName !== 'defs') {
                                    this.highlightAnimation(element.children[j as number] as HTMLElement, seriesIndex.series,
                                                            tooltipHighlight ? 0 : 700, 0.3, !tooltipHighlight);
                                }
                            }
                        } else if (this.chart.highlightPattern === 'None' && this.chart.highlightColor !== '' &&
                            !isNullOrUndefined(this.chart.highlightColor) && this.chart.highlightColor !== 'transparent') {
                            if (element.id.indexOf('_legend_') > -1) {
                                const index: Index = this.indexFinder(element.id);
                                const series: Series = this.getVisibleSeries(this.chart, index.series);
                                const legendFill: string = (element.id.indexOf('Text') > -1 ||
                                    element.id.indexOf('TextShape') > -1 || !series) ? element.getAttribute('fill') : series.interior;
                                element.setAttribute('fill', legendFill);
                                element.setAttribute('stroke', legendFill);
                            }
                            else {
                                for (let j: number = 0; j < element.children.length; j++) {
                                    const child: Element = element.children[j as number];
                                    if (child.nodeName !== 'defs') {
                                        child.setAttribute('fill', (element.id.indexOf('Text') > -1 ||
                                            element.id.indexOf('TextShape') > -1) ? child.getAttribute('fill') :
                                            this.chart.visibleSeries[this.indexFinder(element.id).series].interior);
                                    }
                                }
                            }
                        }
                    }
                }
                elementCollection = document.getElementsByClassName(this.unselected);
                while (elementCollection.length > 0) {
                    const element: HTMLElement = elementCollection[0] as HTMLElement;
                    if (element) {
                        this.removeSvgClass(element, element.getAttribute('class'));
                        if (element.id !== '') {
                            this.highlightAnimation(element, this.chart.series.length === 1 ? 0 : this.indexFinder(element.id).series
                                , tooltipHighlight ? 0 : 700, 0.3);
                        }
                    }
                }
                this.updateSeriesLabelOpacity(this.rangeColorMappingEnabled() ? 0 : i, false);
            } else {
                elementCollection = document.getElementsByClassName(this.generateStyle(this.chart.visibleSeries[i as number]));
                while (elementCollection.length > 0) {
                    const element: HTMLElement = elementCollection[0] as HTMLElement;
                    if (element) {
                        this.removeSvgClass(element, element.getAttribute('class'));
                        this.addSvgClass(element, this.unselected);
                    }
                }
            }
        }
    }

    private getPath(startX: number, startY: number, endX: number, endY: number): void {
        if (this.dragging) {
            if (this.path) {
                this.path = this.path + ' L' + endX + ' ' + endY;
            } else {
                this.path = 'M ' + startX + ' ' + startY;
            }
        }
    }

    /**
     * Performs a highlight animation on the specified HTML element.
     *
     * @param {HTMLElement} element - The HTML element to animate.
     * @param {number} index - The index to find the opacity value of the series.
     * @param {number} duration - The duration of the animation in milliseconds.
     * @param {number} startOpacity - The starting opacity value for the animation.
     * @param {boolean} strokeWidth - The starting opacity value for the animation.
     * @returns {void}
     */
    private highlightAnimation(element: HTMLElement, index: number, duration: number, startOpacity: number, strokeWidth?: boolean): void {
        let endOpacity: number;
        let endWidth: number;
        const startWidth: number = parseFloat(this.chart.visibleSeries[index as number].width.toString()) + 1;
        if (strokeWidth) {
            if (element.id.indexOf('border') !== -1 && this.chart.visibleSeries[index as number].border.width) {
                endWidth = parseFloat(this.chart.visibleSeries[index as number].border.width.toString());
            }
            else if (element.id.indexOf('Symbol') !== -1 && this.chart.visibleSeries[index as number].marker.border.width) {
                endWidth = parseFloat(this.chart.visibleSeries[index as number].marker.border.width.toString());
            }
            else {
                endWidth = parseFloat(this.chart.visibleSeries[index as number].width.toString());
            }
        }
        else {
            if (element.id.indexOf('border') !== -1) {
                endOpacity = 1;
            }
            else if (element.id.indexOf('Symbol') !== -1) {
                endOpacity = parseFloat(this.chart.visibleSeries[index as number].marker.opacity.toString());
            }
            else if (element.id.indexOf('legend_shape') !== -1) {
                endOpacity = parseFloat(this.chart.legendSettings.opacity.toString());
            }
            else {
                endOpacity = parseFloat(this.chart.visibleSeries[index as number].opacity.toString());
            }
            if (isNullOrUndefined(this.chart.selectionModule) && this.chart.selectionMode === 'None' && this.chart.highlightColor !== '') {
                startOpacity = 1;
            }
        }
        if (endOpacity || (strokeWidth && endWidth && startWidth)) {
            new Animation({}).animate(element, {
                duration: duration,
                progress: (args: AnimationOptions): void => {
                    element.style.animation = '';
                    if (this.chart.tooltip.enableHighlight && this.chart.tooltipModule.svgTooltip) {
                        return;
                    }
                    const progress: number = args.timeStamp / args.duration;
                    if (strokeWidth) {
                        const currentWidth: number = startWidth + (endWidth - startWidth) * progress;
                        element.setAttribute('stroke-width', currentWidth.toString());
                    }
                    else {
                        const currentOpacity: number = startOpacity + (endOpacity - startOpacity) * progress;
                        element.setAttribute('opacity', currentOpacity.toString());
                    }
                },
                end: (): void => {
                    if (this.chart.tooltip.enableHighlight && this.chart.tooltipModule.svgTooltip) {
                        return;
                    }
                    if (strokeWidth) {
                        element.setAttribute('stroke-width', endWidth.toString());
                    }
                    else {
                        element.setAttribute('opacity', endOpacity.toString());
                    }
                }
            });
        }
    }

    /**
     * Stops the animation and sets opacity of the specified HTML element.
     *
     * @param {HTMLElement} element - The HTML element to stop the animation.
     * @param {number} index - The index to find the opacity value of the series.
     * @returns {void}
     *
     * @private
     *
     */
    public stopElementAnimation(element: HTMLElement, index: number): void {
        let endOpacity: number;
        if (element.id.indexOf('border') !== -1) {
            endOpacity = 1;
        }
        else if (element.id.indexOf('Symbol') !== -1) {
            endOpacity = parseFloat(this.chart.visibleSeries[index as number].marker.opacity.toString());
        }
        else {
            endOpacity = parseFloat(this.chart.visibleSeries[index as number].opacity.toString());
        }
        if (element.getAttribute('e-animate')) {
            Animation.stop(element);
        }
        element.setAttribute('opacity', endOpacity.toString());
    }

    private pointChecking(path: SVGPathElement): void {
        const chart: Chart = this.chart;
        let element: SVGPathElement;
        const svgRect: ClientRect = getElement(chart.svgId).getBoundingClientRect();
        const offsetX: number = chart.chartAxisLayoutPanel.seriesClipRect.x + Math.max(svgRect.left, 0);
        const offsetY: number = chart.chartAxisLayoutPanel.seriesClipRect.y + Math.max(svgRect.top, 0);
        this.multiDataIndexes[this.count] = [];
        for (const series of chart.visibleSeries) {
            series.points.filter((point: Points) => {
                // To check whether the point have symbol location value or not.
                if (point.symbolLocations && point.symbolLocations.length) {
                    element = document.elementFromPoint(
                        point.symbolLocations[0].x + offsetX,
                        point.symbolLocations[0].y + offsetY
                    ) as SVGPathElement;
                }
                if (element === path) {
                    point.isSelect = true;
                    if ((this.chart.allowMultiSelection) && this.currentMode === 'Lasso') {
                        this.multiDataIndexes[this.count][this.seriesIndex] = point;
                        this.seriesIndex++;
                    }
                } else if (!(chart.allowMultiSelection)) {
                    point.isSelect = false;
                }
            });
        }
        this.seriesIndex = 0;
    }

    /**
     * Checks if a series is Spline or StepLine type.
     * These series types require transparent fill for legend markers on hover.
     *
     * @private
     * @param {Series} series - The series to check.
     * @returns {boolean} - Returns true if the series is Spline or StepLine, false otherwise.
     */
    private isSplineOrStepLineSeries(series: Series): boolean {
        return series && (series.type === 'Spline' || series.type === 'StepLine');
    }

    /**
     * Get module name.
     *
     * @private
     * @returns {string} - Returns the module name.
     */
    public getModuleName(): string {
        return 'Selection';
    }
    /**
     * To destroy the selection.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        this.removeEventListener();
        // Destroy method performed here
    }
}
