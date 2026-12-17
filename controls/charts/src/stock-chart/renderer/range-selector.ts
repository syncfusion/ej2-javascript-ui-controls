/**
 * Render range navigator for financial chart
 */
import { RangeNavigator } from '../../range-navigator/range-navigator';
import { RangeNavigatorSeriesModel } from '../../range-navigator/model/range-base-model';
import { RangeValueType } from '../../range-navigator/utils/enum';
import { IChangedEventArgs } from '../../range-navigator/model/range-navigator-interface';
import { remove } from '@syncfusion/ej2-base';
import { StockChart } from '../stock-chart';
import { StockSeriesModel } from '../model/base-model';
import { MarginModel } from '../../common/model/base-model';
import { getElement } from '../../common/utils/helper';
import { IRangeChangeEventArgs, StockSeries } from '../model/base';
import { DataGrouping, IGroupingResult } from '../data-grouping/data-grouping';
import { Size } from '@syncfusion/ej2-svg-base';
import { RangeSlider } from '../../range-navigator';

/** @private */
export class RangeSelector {
    private stockChart: StockChart;
    constructor(stockChart: StockChart) {
        this.stockChart = stockChart;
    }

    public initializeRangeNavigator(): void {
        const stockChart: StockChart = this.stockChart;
        const padding: number = stockChart.chart.axisCollections[1].labelPadding +
            stockChart.chart.axisCollections[1].lineStyle.width * 0.5;
        if (!stockChart.selectorObject) {
            stockChart.selectorObject = stockChart.renderer.createGroup({
                id: stockChart.element.id + '_stockChart_rangeSelector',
                transform: 'translate(' + 0 + ',' + stockChart.cartesianChart.cartesianChartSize.height + ')'
            });
            stockChart.mainObject.appendChild(stockChart.selectorObject);
        } else {
            const chartElement: Element = document.getElementById(stockChart.selectorObject.id);
            while (chartElement.firstChild) {
                chartElement.removeChild(chartElement.firstChild);
            }
            if (getElement(stockChart.selectorObject.id + '_leftTooltip')) {
                remove(getElement(stockChart.selectorObject.id + '_leftTooltip'));
            }
            if (getElement(stockChart.selectorObject.id + '_rightTooltip')) {
                remove(getElement(stockChart.selectorObject.id + '_rightTooltip'));
            }
        }
        stockChart.rangeNavigator = new RangeNavigator({
            locale: 'en',
            valueType: stockChart.primaryXAxis.valueType as RangeValueType,
            theme: this.stockChart.theme,
            series: this.findSeriesCollection(stockChart.series),
            height: this.calculateChartSize().height.toString(),
            tickPosition: 'Inside',
            majorTickLines: { width: 0 },
            value: [ stockChart.isDateTimeCategory ? new Date(stockChart.sortedData[Math.floor(stockChart.startValue)]) :
                new Date(stockChart.startValue),
            stockChart.isDateTimeCategory ? new Date(stockChart.sortedData[Math.floor(stockChart.endValue)]) :
                new Date(stockChart.endValue)],
            margin : this.findMargin(),
            tooltip: { enable: stockChart.tooltip.enable, displayMode: 'OnDemand' },
            labelPlacement: 'OnTicks',
            labelPosition: 'Inside',
            dataSource: stockChart.dataSource,
            intervalType : stockChart.primaryXAxis.intervalType,
            enableRtl: stockChart.enableRtl,
            changed: (args: IChangedEventArgs) => {

                const arg: IRangeChangeEventArgs = {
                    name: 'rangeChange',
                    end : args.end,
                    selectedData : args.selectedData,
                    start : args.start,
                    zoomFactor : args.zoomFactor,
                    zoomPosition : args.zoomPosition,
                    data: undefined
                };

                this.stockChart.trigger('rangeChange', arg );

                const rangeSlider: RangeSlider | null =
                    stockChart.rangeNavigator &&
                    stockChart.rangeNavigator.rangeSlider
                        ? stockChart.rangeNavigator.rangeSlider
                        : null;

                if (rangeSlider && rangeSlider.isDrag) {
                    const sliderType: string = String(
                        rangeSlider.currentSlider
                    ).toLowerCase();

                    this.stockChart.activeSelectionMethod = 'slider';
                    this.stockChart.isManualSliderRange = true;
                    this.stockChart.manualSliderChanged = true;
                    this.stockChart.draggedSliderType = sliderType;

                    if (sliderType === 'left') {
                        /*
                         * Left slider defines the range width.
                         * The right slider will follow the latest X
                         * when a new point is added.
                         */
                        this.stockChart.savedSliderStart =
                            Number(args.start);

                        this.stockChart.savedSliderEnd =
                            Number(args.end);
                    } else if (sliderType === 'right') {
                        /*
                         * Right slider movement fixes both positions.
                         */
                        this.stockChart.savedSliderStart =
                            Number(args.start);

                        this.stockChart.savedSliderEnd =
                            Number(args.end);
                    } else if (sliderType === 'middle') {
                        /*
                         * Dragging the selected area (middle slider)
                         * shifts both boundaries by the same amount.
                         * Persist the new start/end so the next
                         * addPoint live update keeps the user-selected
                         * range instead of reverting to the previous
                         * position.
                         */
                        this.stockChart.savedSliderStart =
                            Number(args.start);

                        this.stockChart.savedSliderEnd =
                            Number(args.end);
                    }

                    this.stockChart.isUserZoomed = false;
                    this.stockChart.savedZoomStart = null;
                    this.stockChart.savedZoomEnd = null;

                    this.stockChart.isDatePickerRangeSet = false;
                    this.stockChart.savedDatePickerStart = null;
                    this.stockChart.savedDatePickerEnd = null;

                    this.stockChart.isPeriodSelectorChange = false;
                }

                /*
                 * Update the current chart range only after saving
                 * the previous range.
                 */
                this.stockChart.startValue = args.start  as number; this.stockChart.endValue = args.end as number;
                if (!this.stockChart.zoomChange && this.stockChart.cartesianChart) {
                    this.stockChart.cartesianChart.cartesianChartRefresh(this.stockChart, arg.data);
                }
                if (stockChart.periodSelector && stockChart.periodSelector.datePicker) {
                    stockChart.periodSelector.datePicker.startDate = this.stockChart.isDateTimeCategory ?
                        new Date (this.stockChart.sortedData[Math.floor(args.start as number)]) : new Date(args.start as number);
                    stockChart.periodSelector.datePicker.endDate = this.stockChart.isDateTimeCategory ?
                        new Date (this.stockChart.sortedData[Math.floor(args.end as number)]) : new Date(args.end as number);
                    stockChart.periodSelector.datePicker.dataBind();
                }
            }
        });
        stockChart.rangeNavigator.stockChart = stockChart;
        // PERF (REQ-STOCK-INITRENDER-005): the cartesian Chart has
        // already built per-series `Points[]` arrays for the full
        // 525,600-point dataset. Pass those references to the Range
        // Navigator's `chartSeries` so its `dataManagerSuccess` can
        // skip the 525,600-iteration `processJsonData` pass.
        if (stockChart.rangeNavigator && stockChart.rangeNavigator.chartSeries &&
            stockChart._sharedPointsForRangeNavigator) {
            stockChart.rangeNavigator.chartSeries._sharedPoints =
                stockChart._sharedPointsForRangeNavigator;
        }
        stockChart.rangeNavigator.appendTo(stockChart.selectorObject as HTMLElement);
    }

    private findMargin() : MarginModel {
        const margin : MarginModel = {};
        margin.top = 5;
        margin.left = 0;
        margin.right = 0;
        margin.bottom = 0;
        return margin;
    }

    private findSeriesCollection(series : StockSeriesModel[]) : RangeNavigatorSeriesModel[] {
        const chartSeries : RangeNavigatorSeriesModel[] = [];
        for (let i: number = 0, len: number = series.length; i < len; i++) {
            chartSeries.push(<RangeNavigatorSeriesModel>series[i as number]);
            chartSeries[i as number].xName = series[i as number].xName;
            chartSeries[i as number].yName = series[i as number].yName;
        }
        this.applyNavigatorGrouping(series, chartSeries);
        return chartSeries;
    }

    private applyNavigatorGrouping(series: StockSeriesModel[], chartSeries: RangeNavigatorSeriesModel[]): void {
        const module: DataGrouping = this.stockChart.dataGroupingModule;
        if (!module || !module.hasActiveSeries()) {
            return;
        }
        const length: number = this.stockChart.availableSize.width - this.stockChart.margin.left - this.stockChart.margin.right;
        for (let i: number = 0; i < series.length; i++) {
            const stockSeries: StockSeries = series[i as number] as StockSeries;
            const source: Object[] = (stockSeries.liveCompleteData as Object[]) || (stockSeries.dataSource as Object[]) ||
                (this.stockChart.dataSource as Object[]);
            const result: IGroupingResult = module.processNavigatorSeries(stockSeries, source, length);
            if (result && result.data) {
                // The navigator receives grouped records; its own series copy keeps the stock series untouched.
                const copy: RangeNavigatorSeriesModel = {
                    type: chartSeries[i as number].type, xName: stockSeries.xName, yName: stockSeries.yName,
                    animation: chartSeries[i as number].animation, border: chartSeries[i as number].border,
                    query: chartSeries[i as number].query, dataSource: result.data
                };
                chartSeries[i as number] = copy;
                this.stockChart._sharedPointsForRangeNavigator = null;
            }
        }
    }

    private calculateChartSize(): Size {
        const stockChart: StockChart = this.stockChart;
        return (
            new Size(stockChart.availableSize.width, (stockChart.enableSelector) ? 51 : 0)
        );
    }

    /**
     * Performs slider change
     *
     * @param {number} start slider start value
     * @param {number} end slider end value
     * @param {boolean} animate - When true, animates the slider thumb
     *   from the current position to (start, end). When false (the
     *   default), snaps the slider to (start, end) in a single frame.
     * @param {boolean} isZoomSync - When true (during wheel zoom), only
     *   updates slider visuals without triggering events and computing
     *   selectedData slices (which can be expensive for 500K+ points).
     *
     * @returns {void}
     */
    public sliderChange(start: number, end: number, animate: boolean = false, isZoomSync: boolean = false): void {
        // PERF: the wheel-zoom path calls this from the cartesian's
        // `zoomComplete` callback. The prior implementation called
        // `performAnimation` which runs for ~500ms and fires
        // `triggerEvent` on every animation frame. Each frame
        // propagated to the Stock Chart's `changed` callback which
        // called `cartesianChartRefresh`, triggering a full cartesian
        // rebuild (`new Chart + appendTo`) per frame. With 500K
        // points each rebuild is multi-second, so 30 frames of
        // animation produced a hard page hang after every wheel
        // zoom. Snapping (animate = false, the default) collapses
        // the 30-frame cascade to a single cartesian refresh.
        const slider: RangeSlider = this.stockChart.rangeNavigator.rangeSlider;
        if (animate) {
            slider.performAnimation(start, end, this.stockChart.rangeNavigator);
        } else {
            // PERF: on wheel zoom the cartesian chart has already applied
            // the new zoom range. We only need to sync the slider thumb
            // visuals. Triggering `changed` computes `selectedData` and
            // can copy a very large slice on every wheel tick, which
            // stalls zoom interaction for big data. `isZoomSync` makes
            // wheel-zoom calls non-triggering while manual slider drags
            // still fire `changed` so the stock chart updates its range.
            slider.setSlider(
                start, end,
                /* trigger */ !isZoomSync,
                /* showTooltip */ false,
                /* resize */ false
            );
        }
    }
}

