/**
 * Cartesian chart renderer for financial chart
 */
import { Chart } from '../../chart/chart';
import { Series } from '../../chart/series/chart-series';
import { StockChart } from '../stock-chart';
import { Size } from '@syncfusion/ej2-svg-base';
import { Axis } from '../../chart/axis/axis';
import { remove, extend } from '@syncfusion/ej2-base';
import { StockSeriesModel } from '../model/base-model';
import { ITooltipRenderEventArgs, IAxisLabelRenderEventArgs, IZoomCompleteEventArgs } from '../../chart/model/chart-interface';
import { ISeriesRenderEventArgs, IPointEventArgs, IZoomingEventArgs } from '../../chart/model/chart-interface';
import { StockSeries } from '../model/base';
import { onZooming } from '../../common/model/constants';
import { getElement } from '../../common/utils/helper';
import { MarginModel } from '../../common/model/base-model';
import { BaseLegend } from '../../common/legend/legend';
import { StockLegend } from '../legend/legend';
import { DataUtil } from '@syncfusion/ej2-data';
import { DataGrouping, IGroupingResult } from '../data-grouping/data-grouping';
import { Rect } from '@syncfusion/ej2-svg-base';
import { VisibleRangeModel, ICrosshairLabelRenderEventArgs  } from '../../common/model/interface';

interface Range {
    start: number;
    end: number;
}

interface IIndicatorGroupCache {
    source: Object[];
    count: number;
    start: number;
    end: number;
    length: number;
    data: Object[];
}

/** @private */
export class CartesianChart {

    //Module Declaration of Chart.
    /**
     * `legendModule` is used to manipulate and add legend to the chart.
     */
    public stockLegendModule: StockLegend;

    /** @private */
    public legend: BaseLegend;
    private stockChart: StockChart;
    public cartesianChartSize: Size;
    // PERF: cache the most-recent (source, numStart, numEnd) → filtered
    // result for the seriesRender filter. On slider drag, period
    // change, and post-zoom rebuild the cartesian re-runs the same
    // filter over the same 525,600-point source with the same range
    // many times per second; this cache collapses the repeats.
    // The cache field type matches `ISeriesRenderEventArgs.data`
    // (Object) so a hit can be assigned back to `args.data` without
    // a type cast.
    private _lastFilterSource: Object | null = null;
    private _lastFilterStart: number | null = null;
    private _lastFilterEnd: number | null = null;
    private _lastFilterResult: Object | null = null;
    // PERF: cache the most-recent (startValue, endValue) the cartesian
    // was refreshed with. The Range Navigator fires `changed` on every
    // mouse-move during a drag, and successive events frequently carry
    // the same (startValue, endValue) when the cursor moved by less
    // than a pixel between two animation frames. Re-running the
    // full cartesian rebuild in that case is pure waste, so this
    // short-circuit skips it.
    private _lastRefreshStart: number | null = null;
    private _lastRefreshEnd: number | null = null;
    private _lastRefreshWidth: number | null = null;
    private _lastRefreshHeight: number | null = null;
    // Grouped indicator data of the last call, so several indicators share one grouping pass.
    private indicatorGroupCache: IIndicatorGroupCache = null;
    constructor(chart: StockChart) {
        this.stockChart = chart;
    }
    public initializeChart(chartArgsData ?: object[]): void {
        const stockChart: StockChart = this.stockChart;
        const isProtect: string = 'isProtectedOnChange';
        let startValue: number = null;
        let endValue: number = null;
        stockChart[isProtect as string]  = true;
        if (!stockChart.chartObject) {
            stockChart.chartObject = stockChart.renderer.createGroup({
                id: stockChart.element.id + '_stockChart_chart'
            });
            stockChart.mainObject.appendChild(stockChart.chartObject);
        } else {
            const chartElement: Element = document.getElementById(stockChart.chartObject.id);
            while (chartElement.firstChild) {
                chartElement.removeChild(chartElement.firstChild);
            }
            if (getElement(stockChart.chartObject + '_tooltip')) {
                remove(getElement(stockChart.chartObject + '_tooltip'));
            }
        }

        this.stockChart.isDateTimeCategory = this.stockChart.primaryXAxis.valueType === 'DateTimeCategory';
        if (this.stockChart.isDateTimeCategory && this.stockChart.sortedData.length === 0) {
            // PERF (REQ-STOCK-INITRENDER-009): O(n²) → O(n) de-dup.
            // The prior implementation called `Array.indexOf` per row on a
            // growing array — quadratic at 525,600 points (~1.4e11 ops).
            // Set<number>.has is amortised O(1), so the loop becomes linear
            // in the total point count across all series.
            //
            // The surrounding guard (`sortedData.length === 0`) ensures
            // this block runs at most once per chart instance. The Set
            // is therefore seeded empty: there is no pre-existing data
            // to carry over.
            const seen: Set<number> = new Set<number>();
            for (const series of this.stockChart.series) {
                const dataSource: object[] = series.dataSource as object[];
                const xName: string = series.xName;
                for (const dataItem of dataSource) {
                    const raw: number | string | Date = dataItem[xName as string];
                    let t: number;
                    if (typeof raw === 'number') {
                        t = raw;
                    } else if (raw instanceof Date) {
                        t = raw.getTime();
                    } else if (DataUtil && DataUtil.parse && typeof DataUtil.parse.parseJson === 'function') {
                        t = Date.parse(new Date(DataUtil.parse.parseJson({ val: raw }).val).toString());
                    } else {
                        t = Date.parse(new Date(raw as string).toString());
                    }
                    if (!seen.has(t)) {
                        seen.add(t);
                        this.stockChart.sortedData.push(t);
                    }
                }
            }
            this.stockChart.sortedData.sort((a: number, b: number) => a - b);
        }
        this.cartesianChartSize = this.calculateChartSize();
        // Record what this rebuild was built for, so cartesianChartRefresh only skips a truly identical rebuild.
        this._lastRefreshStart = stockChart.startValue;
        this._lastRefreshEnd = stockChart.endValue;
        this._lastRefreshWidth = this.cartesianChartSize.width;
        this._lastRefreshHeight = this.cartesianChartSize.height;
        stockChart.chart = new Chart({
            chartArea : stockChart.chartArea,
            margin : this.findMargin(stockChart),
            primaryXAxis: this.copyObject(stockChart.primaryXAxis),
            primaryYAxis: this.copyObject(stockChart.primaryYAxis),
            rows: stockChart.rows,
            indicators: stockChart.indicators,
            axes: stockChart.axes,
            tooltipRender : (args : ITooltipRenderEventArgs) => {
                this.stockChart.trigger('tooltipRender', args);
            },
            axisLabelRender : (args : IAxisLabelRenderEventArgs) => {
                this.stockChart.trigger('axisLabelRender', args);
            },
            crosshairLabelRender : (args: ICrosshairLabelRenderEventArgs) => {
                this.stockChart.trigger('crosshairLabelRender', args);
            },
            seriesRender : (args : ISeriesRenderEventArgs) => {
                const _startValue: number = this.stockChart.startValue;
                const _endValue: number = this.stockChart.endValue;
                startValue = (_startValue != null && this.stockChart.isDateTimeCategory) ?
                    this.stockChart.sortedData[Math.floor(_startValue)] : _startValue;
                endValue = (_endValue != null && this.stockChart.isDateTimeCategory) ?
                    this.stockChart.sortedData[Math.floor(_endValue)] : _endValue;
                // PERF: resolve visible X range with explicit null checks
                // (the original used truthy `startValue && endValue`,
                // which would treat 0/wrong-type as falsy and silently
                // skip filtering — keep that semantic by treating
                // non-number as 'no filter').
                const hasStart: boolean = startValue != null && !isNaN(Number(startValue));
                const hasEnd: boolean = endValue != null && !isNaN(Number(endValue));
                if (args.data && hasStart && hasEnd) {
                    const numStart: number = Number(startValue);
                    const numEnd: number = Number(endValue);
                    const source: Object[] = (args.series.liveCompleteData as Object[]) || (args.data as Object[]);
                    const xName: string = args.series.xName;
                    const hasJsonParse: boolean = !!(DataUtil && DataUtil.parse && typeof DataUtil.parse.parseJson === 'function');
                    // PERF: cache hit short-circuit. The slider drag,
                    // period change, and post-zoom rebuild all re-fire
                    // this filter with the same (source, numStart,
                    // numEnd) tuple many times per second. On a hit
                    // we skip the 525,600-row walk and reuse the prior
                    // filtered result.
                    if (this._lastFilterSource === source
                        && this._lastFilterStart === numStart
                        && this._lastFilterEnd === numEnd
                        && this._lastFilterResult) {
                        args.data = this._lastFilterResult;
                    } else {
                        // PERF: All-range fast path. When the supplied range
                        // already covers the full extent of the source
                        // collection, assign the source directly instead of
                        // materialising a fresh 525,600-item filtered array.
                        // Guard: numeric X, ascending data, first and last
                        // samples bracket [numStart, numEnd]. Anything else
                        // (Date objects, ISO strings, partial ranges, empty
                        // source) falls through to the dispatching loop.
                        let isAllRange: boolean = false;
                        if (source.length > 0
                            && typeof numStart === 'number'
                            && typeof numEnd === 'number'
                            && !isNaN(numStart)
                            && !isNaN(numEnd)) {
                            const firstRawX: number | string | Date = source[0][xName as string];
                            const lastRawX: number | string | Date = source[source.length - 1][xName as string];
                            const firstTime: number | null = (typeof firstRawX === 'number') ? firstRawX
                                : (firstRawX instanceof Date) ? firstRawX.getTime()
                                    : null;
                            const lastTime: number | null = (typeof lastRawX === 'number') ? lastRawX
                                : (lastRawX instanceof Date) ? lastRawX.getTime()
                                    : null;
                            // PERF: All-range no-filter pass-through is only
                            // valid when the data range [firstTime, lastTime]
                            // is contained within the visible range
                            // [numStart, numEnd]. If the visible range is
                            // NARROWER than the data, points outside the
                            // range would leak through.
                            if (firstTime !== null
                                && lastTime !== null
                                && numStart <= firstTime
                                && numEnd >= lastTime) {
                                isAllRange = true;
                            }
                        }
                        if (isAllRange) {
                            args.data = source;
                        } else {
                            // PERF: collapse the per-row
                            //   new Date(DataUtil.parse.parseJson({val:x}).val).getTime()
                            // chain to a fast numeric dispatch. Avoids JSON
                            // serialization per row and avoids one Date + a
                            // getTime() call for the numeric / Date cases.
                            const filtered: Object[] = [];
                            for (const data of source) {
                                const rawX: number | string | Date = data[xName as string];
                                let time: number;
                                if (typeof rawX === 'number') {
                                    time = rawX;
                                } else if (rawX instanceof Date) {
                                    time = rawX.getTime();
                                } else if (hasJsonParse) {
                                    time = new Date(DataUtil.parse.parseJson({ val: rawX }).val).getTime();
                                } else {
                                    time = new Date(rawX).getTime();
                                }
                                if (time >= numStart && time <= numEnd) {
                                    filtered.push(data);
                                }
                            }
                            args.data = filtered;
                        }
                        // PERF: record the (source, range) → result pair so
                        // the next cartesian rebuild with the same inputs
                        // hits the cache.
                        this._lastFilterSource = source;
                        this._lastFilterStart = numStart;
                        this._lastFilterEnd = numEnd;
                        this._lastFilterResult = args.data;
                    }
                }
                args.data = chartArgsData ? chartArgsData : args.data;
                if (!chartArgsData) {
                    this.applyDataGrouping(args, startValue, endValue);
                }
                //args.data = this.stockChart.findCurrentData(args.data ,args.series.xName);
                this.stockChart.trigger('seriesRender', args);
            },
            onZooming: (args: IZoomingEventArgs) => { this.stockChart.trigger(onZooming, args); },
            pointClick: (args: IPointEventArgs) => {
                this.stockChart.trigger('pointClick', args);
            },
            pointMove: (args: IPointEventArgs) => {
                this.stockChart.trigger('pointMove', args);
            },
            dataSource: stockChart.dataSource,
            series: this.findSeriesCollection(stockChart.series),
            zoomSettings: this.copyObject(stockChart.zoomSettings),
            tooltip: stockChart.tooltip,
            crosshair: stockChart.crosshair,
            height: this.cartesianChartSize.height.toString(),
            selectedDataIndexes: stockChart.selectedDataIndexes,
            selectionMode: stockChart.selectionMode,
            isMultiSelect: stockChart.isMultiSelect,
            annotations: stockChart.annotations,
            theme: stockChart.theme,
            legendSettings: { visible: false},
            enableRtl: stockChart.enableRtl,
            zoomComplete: (args: IZoomCompleteEventArgs) => {
                if (args.axis.valueType.indexOf('DateTime') !== -1 && stockChart.rangeNavigator) {
                    this.stockChart.zoomChange = true;
                    const newRange: Range = this.calculateUpdatedRange(args.currentZoomFactor, args.currentZoomPosition, <Axis>args.axis);
                    // PERF: isZoomSync=true tells sliderChange to skip event
                    // triggering and selectedData slicing, which can hang large
                    // datasets on every wheel tick. Persist startValue/endValue
                    // and clear zoomChange so subsequent events see the new range.
                    stockChart.startValue = newRange.start;
                    stockChart.endValue = newRange.end;
                    stockChart.rangeSelector.sliderChange(newRange.start, newRange.end, false, true);
                    this.stockChart.zoomChange = false;
                    this.regroupIfRequired();
                }

                // Capture zoom state to preserve the user's zoom range while
                // live points are added. currentZoomFactor < 1 means the user
                // is zoomed in; >= 1 means zoomed out (back to full range).
                if (typeof args.currentZoomFactor !== 'undefined' && args.currentZoomFactor < 1) {
                    stockChart.activeSelectionMethod = 'zoom';
                    stockChart.isUserZoomed = true;
                    stockChart.isPeriodSelectorChange = false;
                    if (args.axis && args.axis.name === 'primaryXAxis') {
                        stockChart.savedZoomStart = (args.axis as Axis).visibleRange.min as number;
                        stockChart.savedZoomEnd = (args.axis as Axis).visibleRange.max as number;
                    } else if (stockChart.rangeNavigator && args.axis.name === 'primaryXAxis') {
                        stockChart.savedZoomStart = Number(stockChart.rangeNavigator.rangeSlider.currentStart);
                        stockChart.savedZoomEnd = Number(stockChart.rangeNavigator.rangeSlider.currentEnd);
                    }
                } else if (typeof args.currentZoomFactor !== 'undefined' && args.axis.name === 'primaryXAxis' && args.currentZoomFactor >= 1) {
                    stockChart.activeSelectionMethod = null;
                    stockChart.isUserZoomed = false;
                    stockChart.savedZoomStart = null;
                    stockChart.savedZoomEnd = null;
                }
            }
        });
        if (stockChart.indicators.length !== 0) {
            if (stockChart.isSelect) {
                for (let i: number = 0; i < stockChart.indicators.length; i++) {
                    stockChart.chart.indicators[i as number].animation.enable = false;
                    stockChart.chart.indicators[i as number].dataSource = extend([], this.indicatorSource(), null, true);
                }
            }
            stockChart.isSelect = true;
        }
        stockChart.chart.stockChart = stockChart;
        stockChart.chart.appendTo(stockChart.chartObject as HTMLElement);
        stockChart[isProtect as string] = false;
        this.verifyPlotEstimate();
        if (stockChart.onPanning) {
            getElement(this.stockChart.element.id + '_stockChart_chart').setAttribute('cursor', 'pointer');
            stockChart.chart.mouseMove(stockChart.mouseMoveEvent);
        }
    }

    private groupingModule(): DataGrouping {
        const module: DataGrouping = this.stockChart.dataGroupingModule;
        return module && module.hasActiveSeries() ? module : null;
    }

    private plotContainerLength(): number {
        const size: Size = this.cartesianChartSize;
        return this.stockChart.isTransposed ? size.height : size.width;
    }

    private applyDataGrouping(args: ISeriesRenderEventArgs, start: number, end: number): void {
        const module: DataGrouping = this.groupingModule();
        if (!module) {
            return;
        }
        const stockSeries: StockSeries = this.stockChart.series[this.stockChart.chart.series.indexOf(args.series)] as StockSeries;
        if (!stockSeries || !module.isActive(stockSeries)) {
            return;
        }
        const margin: MarginModel = this.stockChart.margin;
        const margins: number = this.stockChart.isTransposed ? margin.top + margin.bottom : margin.left + margin.right;
        const length: number = module.plotLength(this.plotContainerLength(), margins);
        const source: Object[] = (args.series.liveCompleteData as Object[]) || (stockSeries.localData as Object[]) ||
            (this.stockChart.dataSource as Object[]);
        const visibleMin: number = start != null && !isNaN(Number(start)) ? Number(start) : null;
        const visibleMax: number = end != null && !isNaN(Number(end)) ? Number(end) : null;
        const result: IGroupingResult = module.processSeries(stockSeries, source instanceof Array ? source : args.data as Object[],
                                                             visibleMin, visibleMax, length);
        if (result && result.data) {
            args.data = result.data;
        }
        if (module.isRegrouping) {
            args.series.animation.enable = false;
        }
    }

    private verifyPlotEstimate(): void {
        const module: DataGrouping = this.groupingModule();
        const clip: Rect = this.stockChart.chart && this.stockChart.chart.chartAxisLayoutPanel ?
            this.stockChart.chart.chartAxisLayoutPanel.seriesClipRect : null;
        if (!module || !clip) {
            return;
        }
        const measured: number = this.stockChart.isTransposed ? clip.height : clip.width;
        // Re-render only when the measured plot length selects a different grouping than the estimate did.
        if (module.recordMeasured(measured, this.plotContainerLength()) && !module.isRegrouping && this.groupingChanged(module)) {
            module.isRegrouping = true;
            this.initializeChart();
            module.isRegrouping = false;
        }
    }

    private groupingChanged(module: DataGrouping): boolean {
        const stockChart: StockChart = this.stockChart;
        const margin: MarginModel = stockChart.margin;
        const margins: number = stockChart.isTransposed ? margin.top + margin.bottom : margin.left + margin.right;
        const hasRange: boolean = stockChart.startValue != null && stockChart.endValue != null;
        const min: number = !hasRange ? null : Number(stockChart.isDateTimeCategory ?
            stockChart.sortedData[Math.floor(stockChart.startValue)] : stockChart.startValue);
        const max: number = !hasRange ? null : Number(stockChart.isDateTimeCategory ?
            stockChart.sortedData[Math.floor(stockChart.endValue)] : stockChart.endValue);
        return module.needsRegroup(min, max, module.plotLength(this.plotContainerLength(), margins));
    }

    private regroupIfRequired(): void {
        const module: DataGrouping = this.groupingModule();
        const stockChart: StockChart = this.stockChart;
        if (!module || module.isRegrouping || stockChart.startValue == null || stockChart.endValue == null) {
            return;
        }
        const min: number = stockChart.isDateTimeCategory ?
            stockChart.sortedData[Math.floor(stockChart.startValue)] : stockChart.startValue;
        const max: number = stockChart.isDateTimeCategory ?
            stockChart.sortedData[Math.floor(stockChart.endValue)] : stockChart.endValue;
        const margin: MarginModel = stockChart.margin;
        const margins: number = stockChart.isTransposed ? margin.top + margin.bottom : margin.left + margin.right;
        if (module.needsRegroup(Number(min), Number(max), module.plotLength(this.plotContainerLength(), margins))) {
            module.isRegrouping = true;
            this.initializeChart();
            module.isRegrouping = false;
        }
    }

    /**
     * Gets the grouped points of the first series, so indicators are calculated on them instead of the raw data.
     *
     * @returns {Object[]} grouped records, or null when data grouping is not applied.
     * @private
     */
    public groupedIndicatorSource(): Object[] {
        const module: DataGrouping = this.groupingModule();
        const stockSeries: StockSeries = this.stockChart.series[0] as StockSeries;
        if (!module || !module.isActive(stockSeries)) {
            return null;
        }
        const source: Object[] = (stockSeries.liveCompleteData as Object[]) || (stockSeries.localData as Object[]) ||
            (this.stockChart.dataSource as Object[]);
        if (!(source instanceof Array)) {
            return null;
        }
        const toTime: (value: number) => number = (value: number): number => {
            return value != null && !isNaN(Number(value)) && this.stockChart.isDateTimeCategory ?
                this.stockChart.sortedData[Math.floor(value)] : value;
        };
        const margin: MarginModel = this.stockChart.margin;
        const margins: number = this.stockChart.isTransposed ? margin.top + margin.bottom : margin.left + margin.right;
        const start: number = toTime(this.stockChart.startValue);
        const end: number = toTime(this.stockChart.endValue);
        const length: number = module.plotLength(this.plotContainerLength(), margins);
        const cache: IIndicatorGroupCache = this.indicatorGroupCache;
        if (cache && cache.source === source && cache.count === source.length && cache.start === start &&
            cache.end === end && cache.length === length) {
            return cache.data;
        }
        const result: IGroupingResult = module.processSeries(
            stockSeries, source, start != null && !isNaN(Number(start)) ? Number(start) : null,
            end != null && !isNaN(Number(end)) ? Number(end) : null, length);
        // Not deep-copied: the non-enumerable '__dataGroup' bounds on each record would be lost.
        const data: Object[] = result && result.data ? result.data as Object[] : null;
        this.indicatorGroupCache = { source: source, count: source.length, start: start, end: end, length: length, data: data };
        return data;
    }

    private indicatorSource(): Object[] {
        const series: Series = this.stockChart.chart.series[0] as Series;
        const module: DataGrouping = this.groupingModule();
        return (module && series && series.currentViewData && (series.currentViewData as Object[]).length ?
            series.currentViewData : series.dataSource) as Object[];
    }

    private findMargin(stockChart: StockChart): MarginModel {
        const margin: MarginModel = {};
        margin.top = stockChart.stockLegendModule && stockChart.legendSettings.visible && stockChart.legendSettings.position === 'Top' ?
            stockChart.margin.top : stockChart.margin.top * 2;
        margin.left = stockChart.margin.left;
        margin.right = stockChart.margin.right;
        margin.bottom = stockChart.margin.bottom;
        return margin;
    }

    private findSeriesCollection(series: StockSeriesModel[]) : Series[] {
        const chartSeries : Series[] = [];
        for (let i: number = 0, len: number = series.length; i < len; i++) {
            chartSeries.push(<Series>series[i as number]);
            chartSeries[i as number].high = series[i as number].high;
            chartSeries[i as number].low = series[i as number].low;
            chartSeries[i as number].open = series[i as number].open;
            chartSeries[i as number].close = series[i as number].close;
            chartSeries[i as number].xName = series[i as number].xName;
            chartSeries[i as number].volume = series[i as number].volume;
            chartSeries[i as number].animation = series[i as number].animation;
            if ((series[i as number] as StockSeries).localData) {
                chartSeries[i as number].dataSource = (series[i as number] as StockSeries).localData;
            }
            chartSeries[i as number].yName = series[i as number].yName === '' ? series[i as number].close :  series[i as number].yName;
            chartSeries[i as number].splineType = chartSeries[i as number].type === 'Spline' ? 'Cardinal' : 'Natural';
        }
        return chartSeries;
    }

    public calculateChartSize(): Size {
        const stockChart: StockChart = this.stockChart;
        return (
            new Size(
                stockChart.availableSize.width, (stockChart.enablePeriodSelector && stockChart.enableSelector) ?
                    ((stockChart.availableSize.height - stockChart.toolbarHeight - 51)) :
                    (stockChart.enableSelector && !stockChart.enablePeriodSelector) ? (stockChart.availableSize.height - 51) :
                        (stockChart.enablePeriodSelector && !stockChart.enableSelector) ?
                            stockChart.availableSize.height - stockChart.toolbarHeight : stockChart.availableSize.height)
        );
    }

    /**
     * Maps an axis label position to a valid index of the sorted raw data (DateTimeCategory).
     *
     * @param {Axis} axis - The category axis.
     * @param {number} position - The label position.
     * @returns {number} The index in sortedData.
     * @private
     */
    public getSortedDataIndex(axis: Axis, position: number): number {
        const sortedData: number[] = this.stockChart.sortedData;
        const labels: string[] = axis.labels;
        if (!sortedData || !sortedData.length || !labels || !labels.length) {
            return 0;
        }
        const labelIndex: number = Math.min(Math.max(Math.floor(position), 0), labels.length - 1);
        const time: number = parseInt(labels[labelIndex as number], 10);
        const index: number = sortedData.indexOf(time);
        if (index !== -1 || isNaN(time)) {
            return index !== -1 ? index : 0;
        }
        let nearest: number = 0;
        for (let i: number = 1; i < sortedData.length; i++) {
            if (Math.abs(sortedData[i as number] - time) < Math.abs(sortedData[nearest as number] - time)) {
                nearest = i;
            }
        }
        return nearest;
    }

    private calculateUpdatedRange(zoomFactor: number, zoomPosition: number, axis: Axis): Range {
        let start: number;
        let end: number;
        //if (zoomFactor < 1 || zoomPosition > 0) {
        const chartRange: VisibleRangeModel = axis.actualRange;
        const inversed: boolean = false;
        if (!inversed) {
            start = chartRange.min + zoomPosition * chartRange.delta;
            end = start + zoomFactor * chartRange.delta;
        } else {
            start = chartRange.max - (zoomPosition * chartRange.delta);
            end = start - (zoomFactor * chartRange.delta);
        }
        //}
        if (this.stockChart.isDateTimeCategory) {
            start = this.stockChart.sortedData.indexOf(parseInt(axis.labels[Math.floor(start)], 10));
            end = this.stockChart.sortedData.indexOf(parseInt(axis.labels[Math.floor(end)], 10));
        }
        const result: Range = { start: start, end: end };
        return result;
    }

    /**
     * Cartesian chart refreshes based on start and end value
     *
     * @param {StockChart} stockChart stock chart instance
     * @param {Object[]} data stock chart data
     * @returns {void}
     */
    public cartesianChartRefresh(stockChart: StockChart, data?: Object[]): void {
        // PERF: skip the rebuild when the (start, end) tuple is
        // unchanged from the previous refresh. This collapses the
        // duplicate events fired by the slider's mouse-move handler
        // and by the post-zoom cascade when the visible range has
        // not actually moved (sub-pixel motion, no-op zoomComplete,
        // etc.). The cartesian already shows the right window; the
        // only thing that changed in those events is the slider's
        // own visual position, which it has already redrawn
        // independently of us.
        const nextStart: number = stockChart.startValue;
        const nextEnd: number = stockChart.endValue;
        const nextSize: Size = this.calculateChartSize();
        if (this._lastRefreshStart === nextStart
            && this._lastRefreshEnd === nextEnd
            && this._lastRefreshWidth === nextSize.width
            && this._lastRefreshHeight === nextSize.height
            && this._lastRefreshStart !== null) {
            return;
        }
        stockChart.cartesianChart.initializeChart(data);
    }

    private copyObject(originalObject: Object): Object {
        return (extend({}, originalObject, {}, true));
    }
}

