import { StockChart } from '../stock-chart';
import { FontModel, PeriodsModel } from '../../common/model/base-model';
import { titlePositionX, textElement, appendChildElement, getElement, RectOption } from '../../common/utils/helper';
import { ExportType } from '../../common/utils/enum';
import { TrendlineTypes, ChartSeriesType, TechnicalIndicators } from '../../chart/utils/enum';
import { AxisModel, RowModel } from '../../chart/axis/axis-model';
import { TechnicalIndicatorModel } from '../../chart/technical-indicators/technical-indicator-model';
import { TrendlineModel  } from '../../chart/series/chart-series-model';
import { DropDownButton, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { ItemModel } from '@syncfusion/ej2-navigations';
import { Rect, TextOption, measureText, SvgRenderer } from '@syncfusion/ej2-svg-base';
import { remove } from '@syncfusion/ej2-base';
import { IBeforeIndicatorChangeEventArgs, IIndicatorChangedEventArgs, StockSeries } from '../model/base';
import { StockSeriesModel } from '../model/base-model';

/**
 * Period selector for range navigator
 */

/** @private */
export class ToolBarSelector {
    private stockChart: StockChart;
    private indicatorDropDown: DropDownButton;
    private trendlineDropDown: DropDownButton;
    private selectedSeries: string = '';
    private selectedIndicator: string = '';
    private selectedTrendLine: string = '';
    constructor(chart: StockChart) {
        this.stockChart = chart;
        this.selectedSeries = this.stockChart.series[0].type;
    }

    public initializePeriodSelector(): void {
        const periods: PeriodsModel[] = this.stockChart.tempPeriods;
        this.stockChart.periods = periods;
        this.stockChart.periodSelector.rootControl = this.stockChart;
        const rect : Rect = this.stockChart.chart.chartAxisLayoutPanel.seriesClipRect;
        const htmlElement : HTMLElement = getElement(this.stockChart.element.id + '_Secondary_Element') as HTMLElement;
        const height : number = this.stockChart.toolbarHeight;
        this.stockChart.periodSelector.appendSelector({thumbSize: 0, element: htmlElement, width: rect.width, height: height},
                                                      rect.x);
        if (this.stockChart.seriesType.length > 0) {
            this.initializeSeriesSelector();
        }
        this.initializeIndicatorSelector();
        if (this.stockChart.trendlineType.length > 0) {
            this.initializeTrendlineSelector();
        }
        this.exportButton();
    }

    /**
     * This method returns itemModel for dropdown button.
     *
     * @param {ChartSeriesType[] | TechnicalIndicators[] | ExportType[] | TrendlineTypes[]} type - The type of data for the dropdown button (e.g., ChartSeriesType, TechnicalIndicators, ExportType, TrendlineTypes).
     * @returns {ItemModel[]} - An array of item models for the dropdown button.
     */
    private getDropDownItems(type: ChartSeriesType[] | TechnicalIndicators[] | ExportType[] | TrendlineTypes[]): ItemModel[] {
        const result: ItemModel[] = [];
        if (type === this.stockChart.seriesType) {
            for (let i: number = 0; i < type.length; i++) {
                result.push({ text: '&nbsp;&nbsp;&nbsp;' + type[i as number].toString() });
            }
            for (let i: number = 0; i < this.stockChart.series.length; i++) {
                for (let j: number = 0; j < result.length; j++) {
                    let text: string = result[j as number].text.replace('&nbsp;&nbsp;&nbsp;', '');
                    text = (text === 'OHLC') ? 'HiloOpenClose' : text;
                    if (text === this.stockChart.series[i as number].type) {
                        result[j as number].text = result[j as number].text.replace('&nbsp;&nbsp;&nbsp;', '&#10004&nbsp;');
                    }
                }
            }
        } else if (type === this.stockChart.indicatorType) {
            for (let i: number = 0; i < type.length; i++) {
                result.push({ text: '&nbsp;&nbsp;&nbsp;' + type[i as number].toString() });
            }
            for (let i: number = 0; i < this.stockChart.indicators.length; i++) {
                for (let j: number = 0; j < result.length; j++) {
                    let text: string = result[j as number].text.replace('&nbsp;&nbsp;&nbsp;', '');
                    text = text.toLowerCase().replace(/(^\w|_\w)/g, (match: string) => match.toUpperCase()).replace(/_/g, '');
                    text = (text === 'Accumulation distribution' || text === 'Accumulationdistribution') ?
                        'AccumulationDistribution' : text === 'Bollinger bands' ? 'BollingerBands' : text;
                    if (text === this.stockChart.indicators[i as number].type) {
                        result[j as number].text = result[j as number].text.replace('&nbsp;&nbsp;&nbsp;', '&#10004&nbsp;');
                        this.indicators.push(text);
                    }
                }
            }
        } else if (type === this.stockChart.exportType) {
            for (let i: number = 0; i < type.length; i++) {
                result.push({ text: type[i as number].toString() });
            }
        } else {
            for (let i: number = 0; i < type.length; i++) {
                if (type[i as number].toString() !== 'Print') {
                    result.push({ text: '&nbsp;&nbsp;&nbsp;' + type[i as number].toString() });
                }
            }
        }
        return result;
    }

    /**
     * This method changes the type of series while selectind series in dropdown button.
     *
     * @param {string} seriesType - The type of series selected from the dropdown button.
     * @returns {void}
     */
    private addedSeries(seriesType: string): void {
        const series: StockSeriesModel[] = this.stockChart.series;
        for (let i: number = 0; i < series.length; i++) {
            if (series[i as number].yName === 'volume') {
                continue;
            }
            series[i as number].type = <ChartSeriesType>(seriesType.indexOf('Candle') > -1 ? 'Candle' :
                (seriesType.indexOf('OHLC') > -1 ? 'HiloOpenClose' : seriesType) );
            series[i as number].enableSolidCandles = seriesType === 'Candle';
            for (let index: number = 0; index < series[i as number].trendlines.length; index++) {
                const trendLine: TrendlineModel = series[i as number].trendlines[index as number];
                trendLine.animation.enable = false;
                trendLine.enableTooltip = false;
            }
        }
    }
    public initializeSeriesSelector(): void {
        if (this.stockChart.seriesType.indexOf('HiloOpenClose') > -1) {
            this.stockChart.seriesType[this.stockChart.seriesType.indexOf('HiloOpenClose')] = 'OHLC' as ChartSeriesType;
        }
        if (this.stockChart.seriesType.indexOf('Candle') > -1 && this.stockChart.seriesType.indexOf('Hollow Candle' as ChartSeriesType) === -1) {
            this.stockChart.seriesType[this.stockChart.seriesType.length] = 'Hollow Candle' as ChartSeriesType;
        }
        const seriesType: DropDownButton = new DropDownButton({
            enableHtmlSanitizer: false,
            items: this.getDropDownItems(this.stockChart.seriesType),
            select: (args: MenuEventArgs) => {
                this.selectedSeries = args.item.text;
                const text: string = this.tickMark(args);
                this.addedSeries(text);
                if (this.stockChart.cartesianChart) {
                    this.stockChart.cartesianChart.initializeChart();
                }
                if (this.stockChart.stockLegendModule && this.stockChart.stockLegendModule.legendCollections.length
                    && this.stockChart.legendSettings.visible) {
                    const bounds: Rect = this.stockChart.stockLegendModule.legendBounds;
                    this.stockChart.stockLegendModule.renderLegend(this.stockChart, this.stockChart.legendSettings, bounds);
                }
            }
        });
        seriesType.appendTo('#' + this.stockChart.element.id + '_seriesType');
    }

    //private variables:
    private trendline: TrendlineTypes;
    private indicators: TechnicalIndicators[] = [];

    public initializeTrendlineSelector(): void {
        this.trendlineDropDown = new DropDownButton({
            enableHtmlSanitizer: false,
            items: this.stockChart.resizeTo ? this.trendlineDropDown.items :
                this.getDropDownItems(this.stockChart.trendlineType),
            select: (args: MenuEventArgs) => {
                const type: TrendlineTypes = <TrendlineTypes>this.tickMark(args);
                this.selectedTrendLine = this.selectedTrendLine === '' ? type : this.selectedTrendLine + ',' + type;
                if (this.trendline !== type) {
                    this.trendline = type;
                    for (let i: number = 0; i < this.stockChart.series.length; i++) {
                        if (this.stockChart.series[i as number].yName === 'volume') {
                            continue;
                        }
                        if (this.stockChart.series[0].trendlines.length === 0) {
                            let trendlines: TrendlineModel[];
                            if (this.stockChart.trendlinetriggered) {
                                trendlines = [{ type: type, width: 1, enableTooltip : false }];
                                this.stockChart.trendlinetriggered = false;
                            }
                            this.stockChart.series[0].trendlines = trendlines;
                        } else {
                            this.stockChart.series[0].trendlines[0].width = 1;
                            this.stockChart.series[0].trendlines[0].type = type;
                            this.stockChart.series[0].trendlines[0].animation.enable = this.stockChart.trendlinetriggered ? true : false;
                        }
                    }
                    if (this.stockChart.cartesianChart) {
                        this.stockChart.cartesianChart.initializeChart();
                    }
                } else {
                    args.item.text = '&nbsp;&nbsp;&nbsp;' + args.item.text.replace('&#10004&nbsp;', '');
                    this.stockChart.series[0].trendlines[0].width = 0;
                    this.trendline = null;
                    if (this.stockChart.cartesianChart) {
                        this.stockChart.cartesianChart.initializeChart();
                    }
                }
            }
        });
        this.trendlineDropDown.appendTo('#' + this.stockChart.element.id + '_trendType');
    }
    public initializeIndicatorSelector(): void {
        this.indicatorDropDown = new DropDownButton({
            enableHtmlSanitizer: false,
            items: this.stockChart.resizeTo ? this.indicatorDropDown.items :
                this.getDropDownItems(this.stockChart.indicatorType),
            select: (args: MenuEventArgs) => {
                for (let l: number = 0; l < this.stockChart.series.length; l++) {
                    if (this.stockChart.series[l as number].trendlines.length !== 0) {
                        this.stockChart.series[l as number].trendlines[0].animation.enable = false;
                    }
                }
                const indicatorText: string = args.item.text.indexOf('&#10004&nbsp;') >= 0 ? args.item.text.substr(args.item.text.indexOf(';') + 1) :
                    args.item.text;
                let text: string = indicatorText.replace('&nbsp;&nbsp;&nbsp;', '');
                text = text.split(' ')[0].toLocaleLowerCase() + (text.split(' ')[1] ? text.split(' ')[1] : '');
                text = text.substr(0, 1).toUpperCase() + text.substr(1);
                const type: TechnicalIndicators = <TechnicalIndicators>text;
                const isAdd: boolean = this.indicators.indexOf(type) === -1;
                const beforeIndicatorChangeArgs: IBeforeIndicatorChangeEventArgs = {
                    name: 'beforeIndicatorChange', type: type, isAdd: isAdd, cancel: false
                };
                this.stockChart.trigger('beforeIndicatorChange', beforeIndicatorChangeArgs);
                if (beforeIndicatorChangeArgs.cancel) {
                    return;
                }
                args.item.text = indicatorText;
                this.selectedIndicator = this.selectedIndicator.indexOf(type) === -1 ? this.selectedIndicator + ' ' + type :
                    this.selectedIndicator.replace(type, '');
                if (type === 'Tma' || type === 'BollingerBands' || type === 'Sma' || type === 'Ema') {
                    if (this.indicators.indexOf(type) === -1) {
                        args.item.text = '&#10004&nbsp;' + args.item.text.replace('&nbsp;&nbsp;&nbsp;', '');
                        const indicator: TechnicalIndicatorModel[] = this.getIndicator(type, this.stockChart.series[0].yAxisName);
                        this.indicators.push(type);
                        this.stockChart.indicators = this.stockChart.indicators.concat(indicator);
                    } else {
                        args.item.text = '&nbsp;&nbsp;&nbsp;' + args.item.text;
                        for (let z: number = 0; z < this.stockChart.indicators.length; z++) {
                            if (this.stockChart.indicators[z as number].type === type) {
                                this.stockChart.indicators.splice(z, 1);
                            }
                        }
                        this.indicators.splice(this.indicators.indexOf(type), 1);
                    }
                } else {
                    this.createIndicatorAxes(type, args);
                }
                if (this.stockChart.cartesianChart) {
                    this.stockChart.cartesianChart.initializeChart();
                }
                const indicatorChangedArgs: IIndicatorChangedEventArgs = {
                    name: 'indicatorChanged', type: type, isAdd: isAdd
                };
                this.stockChart.trigger('indicatorChanged', indicatorChangedArgs);
            }
        });
        this.indicatorDropDown.appendTo('#' + this.stockChart.element.id + '_indicatorType');
    }
    private getIndicator(type: TechnicalIndicators, yAxisName: string): TechnicalIndicatorModel[] {
        const currentSeries: StockSeries = this.stockChart.series[0] as StockSeries;
        const indicator: TechnicalIndicatorModel[] = [{
            type: type, period: 3, yAxisName: yAxisName,
            dataSource : currentSeries.localData,
            xName : currentSeries.xName,
            open : currentSeries.open,
            close : currentSeries.close,
            high : currentSeries.high,
            low : currentSeries.low,
            volume : currentSeries.volume,
            fill: type === 'Sma' ? '#32CD32' : '#6063ff',
            animation: { enable: false }, upperLine: { color: '#FFE200', width: 1 },
            periodLine: { width: 2 }, lowerLine: { color: '#FAA512', width: 1 },
            fastPeriod: 8, slowPeriod: 5, macdType: 'Both', width: 1,
            macdPositiveColor: '#6EC992', macdNegativeColor: '#FF817F',
            bandColor: 'rgba(245, 203, 35, 0.12)'
        }];
        return indicator;
    }
    public createIndicatorAxes(type: TechnicalIndicators, args: MenuEventArgs ): void {
        if (this.indicators.indexOf(type) === -1) {
            args.item.text = '&#10004&nbsp;' + args.item.text.replace('&nbsp;&nbsp;&nbsp;', '');
            this.indicators.push(type);
            const len: number = this.stockChart.rows.length;
            this.stockChart.rows[this.stockChart.rows.length - 1].height = '15%';
            const row: RowModel[] = [{ height: '' + (100 - len * 15) + 'px' }];
            if (this.stockChart.rows.length === 1) {
                this.stockChart.isSingleAxis = true;
            }
            this.stockChart.rows = this.stockChart.rows.concat(row);
            if (!this.stockChart.isSingleAxis) {
                this.stockChart.axes[0].rowIndex += 1;
            } else {
                for (let i: number = 0; i < this.stockChart.axes.length; i++) {
                    this.stockChart.axes[i as number].rowIndex += 1;
                }
            }
            const axis: AxisModel[] = [{
                plotOffset: 10, opposedPosition: true,
                rowIndex: (!this.stockChart.isSingleAxis ? this.stockChart.axes.length : 0),
                desiredIntervals: 1,
                labelFormat : 'n2',
                majorGridLines: this.stockChart.primaryYAxis.majorGridLines,
                lineStyle: this.stockChart.primaryYAxis.lineStyle,
                labelPosition : this.stockChart.primaryYAxis.labelPosition,
                majorTickLines: this.stockChart.primaryYAxis.majorTickLines,
                rangePadding: 'None',  name: type.toString()
            }];
            this.stockChart.axes = this.stockChart.axes.concat(axis);
            this.stockChart.primaryYAxis.rowIndex = (!this.stockChart.isSingleAxis ? 0 : len + 1);
            const indicator: TechnicalIndicatorModel[] = this.getIndicator(type, type.toString());
            this.stockChart.indicators = this.stockChart.indicators.concat(indicator);
        } else {
            args.item.text = '&nbsp;&nbsp;&nbsp;' + args.item.text;
            for (let i: number = 0; i < this.stockChart.indicators.length; i++) {
                if (this.stockChart.indicators[i as number].type === type) {
                    this.stockChart.indicators.splice(i, 1);
                }
            }
            this.indicators.splice(this.indicators.indexOf(type), 1);
            let removedIndex: number = 0;
            for (let z: number = 0; z < this.stockChart.axes.length; z++) {
                if (this.stockChart.axes[z as number].name === type) {
                    removedIndex = this.stockChart.axes[z as number].rowIndex;
                    this.stockChart.rows.splice(z, 1);
                    this.stockChart.axes.splice(z, 1);
                }
            }
            for (let z: number = 0; z < this.stockChart.axes.length; z++) {
                if (this.stockChart.axes[z as number].rowIndex !== 0 && this.stockChart.axes[z as number].rowIndex > removedIndex) {
                    this.stockChart.axes[z as number].rowIndex = this.stockChart.axes[z as number].rowIndex - 1;
                }
            }
        }
    }
    public tickMark(args: MenuEventArgs): string {
        let text: string;
        const items: ItemModel[] = args.item['parentObj'].items;
        for (let i: number = 0 ; i < items.length; i++ ) {
            items[i as number].text = items[i as number].text.indexOf('&#10004&nbsp;') >= 0 ?
                items[i as number].text.substr(items[i as number].text.indexOf(';') + 1) :
                items[i as number].text;
            if ( !(items[i as number].text.indexOf('&nbsp;&nbsp;&nbsp;') >= 0)) {
                items[i as number].text = '&nbsp;&nbsp;&nbsp;' + items[i as number].text;
            }
        }
        if (args.item.text.indexOf('&nbsp;&nbsp;&nbsp;') >= 0) {
            text = args.item.text.replace('&nbsp;&nbsp;&nbsp;', '');
            args.item.text = args.item.text.replace('&nbsp;&nbsp;&nbsp;', '&#10004&nbsp;');
        } else {
            text = args.item.text.replace('&#10004&nbsp;', '');
        }
        return text;
    }
    public exportButton(): void {
        const exportChart: DropDownButton = new DropDownButton({
            enableHtmlSanitizer: false,
            items: this.getDropDownItems(this.stockChart.exportType),
            select: (args: MenuEventArgs) => {
                this.exportChart(<ExportType>args.item.text);
            }
        });
        exportChart.appendTo('#' + this.stockChart.element.id + '_export');
    }

    /**
     * Exports or prints the Stock Chart using the same layout that the export button applies.
     *
     * @param {ExportType} type - The export type, or `Print` to print the chart.
     * @returns {void}
     */
    public exportChart(type: ExportType): void {
        if (!this.stockChart.chart.exportModule) {
            return;
        }
        const stockChart: StockChart = this.stockChart;
        const stockID: string = stockChart.element.id + '_stockChart_';
        const svgHeight: ClientRect = stockChart.svgObject.getBoundingClientRect();
        this.stockChart.svgObject.insertAdjacentElement('afterbegin', this.addExportSettings(type === 'Print'));
        const additionalRect: ClientRect = stockChart.svgObject.firstElementChild.getBoundingClientRect();
        const rect: RectOption = new RectOption(
            'additionalRect', 'transparent',
            { width: 0, color: 'transparent' }, 1,
            new Rect(0, 0, this.stockChart.availableSize.width, additionalRect.height)
        );
        stockChart.svgObject.firstElementChild.insertAdjacentElement('afterbegin', this.stockChart.renderer.drawRectangle(rect) as HTMLElement);
        this.stockChart.svgObject.setAttribute('height', (svgHeight.height + additionalRect.height).toString());
        (getElement(stockID + 'chart') as HTMLElement).style.transform = 'translateY(' + additionalRect.height + 'px)';
        if (stockChart.enableSelector) {
            (getElement(stockID + 'rangeSelector') as HTMLElement).setAttribute('transform',
                                                                                'translate(' + 0 + ',' + (stockChart.cartesianChart.cartesianChartSize.height + additionalRect.height) + ')');
        }
        if (this.stockChart.legendSettings.visible && this.stockChart.stockLegendModule) {
            (getElement(stockChart.element.id + '_chart_legend_g') as HTMLElement).style.transform = 'translateY(' + additionalRect.height + 'px)';
        }
        if (type === 'Print') {
            this.stockChart.chart.print(this.stockChart.svgObject.id);
        }
        else {
            stockChart.chart.exportModule.export(type, 'StockChart', null, [stockChart], null, stockChart.svgObject.clientHeight);
        }
        remove(getElement(this.stockChart.element.id + '_additionalExport'));
        (getElement(stockID + 'chart') as HTMLElement).style.transform = '';
        if (stockChart.enableSelector) {
            (getElement(stockID + 'rangeSelector') as HTMLElement).setAttribute('transform', 'translate(' + 0 + ',' + (stockChart.cartesianChart.cartesianChartSize.height) + ')');
        }
        if (this.stockChart.legendSettings.visible && this.stockChart.stockLegendModule) {
            (getElement(stockChart.element.id + '_chart_legend_g') as HTMLElement).style.transform = 'translateY(0px)';
        }
        this.stockChart.svgObject.setAttribute('height', (svgHeight.height).toString());
    }
    public calculateAutoPeriods(): PeriodsModel[] {
        let defaultPeriods: PeriodsModel[] = [];
        const min: number = this.stockChart.isDateTimeCategory ? this.stockChart.sortedData[this.stockChart.seriesXMin] :
            this.stockChart.seriesXMin;
        const max: number = this.stockChart.isDateTimeCategory ? this.stockChart.sortedData[this.stockChart.seriesXMax] :
            this.stockChart.seriesXMax;
        defaultPeriods = this.findRange(min, max);
        defaultPeriods.push({ text: 'YTD', selected: true }, { text: 'All' });
        return defaultPeriods;
    }

    /**
     * Finds the range of periods between the specified minimum and maximum values.
     *
     * @param {number} min - The minimum value of the range.
     * @param {number} max - The maximum value of the range.
     * @returns {PeriodsModel[]} - An array of PeriodsModel objects that fall within the specified range.
     * @private
     */
    public findRange(min: number, max: number): PeriodsModel[] {
        const defaultPeriods: PeriodsModel[] = [];
        if (((max - min) / 3.154e+10) >= 1) {
            defaultPeriods.push(
                { text: '1M', interval: 1, intervalType: 'Months' },
                { text: '3M', interval: 3, intervalType: 'Months' },
                { text: '6M', interval: 6, intervalType: 'Months' },
                { text: '1Y', interval: 1, intervalType: 'Years' });
        } else if ((max - min) / 1.577e+10 >= 1) {
            defaultPeriods.push(
                { text: '1M', interval: 1, intervalType: 'Months' },
                { text: '3M', interval: 3, intervalType: 'Months' },
                { text: '6M', interval: 6, intervalType: 'Months' });
        } else if ((max - min) / 2.628e+9 >= 1) {
            defaultPeriods.push(
                { text: '1D', interval: 1, intervalType: 'Days' },
                { text: '3W', interval: 3, intervalType: 'Weeks' },
                { text: '1M', interval: 1, intervalType: 'Months' });
        } else if ((max - min) / 8.64e+7 >= 1) {
            defaultPeriods.push(
                { text: '1H', interval: 1, intervalType: 'Hours' },
                { text: '12H', interval: 12, intervalType: 'Hours' },
                { text: '1D', interval: 1, intervalType: 'Days' }
            );
        }
        return defaultPeriods;
    }

    /**
     * Text elements added to while export the chart
     * It details about the seriesTypes, indicatorTypes and Trendlines selected in chart.
     *
     * @param {boolean} isPrint - Specifies whether the export is for printing.
     * @returns {Element} - The element containing the exported chart details.
     */
    private addExportSettings(isPrint?: boolean): Element {
        const exportElement: Element = this.stockChart.renderer.createGroup({
            id: this.stockChart.element.id + '_additionalExport',
            width: this.stockChart.availableSize.width,
            fill: this.stockChart.background ? this.stockChart.background : 'transparent'
        });
        const titleHeight: number =  measureText(this.stockChart.title, this.stockChart.titleStyle,
                                                 this.stockChart.themeStyle.chartTitleFont).height;
        const options: TextOption = new TextOption(
            exportElement.id + '_Title',
            titlePositionX(new Rect(0, 0, this.stockChart.availableSize.width, 0), this.stockChart.titleStyle),
            0, 'middle', this.stockChart.title, '', 'text-before-edge'
        );
        textElement(this.stockChart.renderer as SvgRenderer, options, this.stockChart.titleStyle,
                    this.stockChart.titleStyle.color || this.stockChart.themeStyle.chartTitleFont.color, exportElement,
                    null, null, null, null, null, null, null, null, null, null, this.stockChart.themeStyle.chartTitleFont);
        if (isPrint) {
            return exportElement;
        }
        const style: FontModel = { size: '16px', fontWeight: '600', color: this.stockChart.themeStyle.chartTitleFont.color, fontStyle: 'Normal', fontFamily: this.stockChart.themeStyle.chartTitleFont.fontFamily };
        let x: number = measureText('Series: ' + this.selectedSeries, style).width / 2;
        const y: number = titleHeight;
        this.textElementSpan(
            new TextOption(exportElement.id + '_Series', x, y, 'start', ['Series : ', this.selectedSeries], '', 'text-before-edge'), style,
            this.stockChart.themeStyle.chartTitleFont.color, exportElement
        );
        x += measureText('Series: ' + this.selectedSeries + ' Z', style).width;
        if (this.selectedIndicator !== '') {
            this.textElementSpan(
                new TextOption(exportElement.id + '_Indicator', x, y, 'start', ['Indicator :', this.selectedIndicator],
                               '', 'text-before-edge'),
                style, this.stockChart.themeStyle.chartTitleFont.color, exportElement
            );
            x += measureText('Indicator: ' + this.selectedIndicator +  ' Z', style).width;
        }

        if (this.selectedTrendLine !== '') {
            this.textElementSpan(
                new TextOption(exportElement.id + '_TrendLine', x, y, 'start', ['Trendline :' , this.selectedTrendLine],
                               '', 'text-before-edge'),
                style, this.stockChart.themeStyle.chartTitleFont.color, exportElement
            );
        }
        return exportElement;
    }

    /** @private */

    private textElementSpan(
        options: TextOption, font: FontModel, color: string,
        parent: HTMLElement | Element, isMinus: boolean = false, redraw?: boolean, isAnimate?: boolean,
        forceAnimate: boolean = false, animateDuration?: number
    ): Element {
        const renderer: SvgRenderer = new SvgRenderer('');
        let renderOptions: Object = {};
        let tspanElement: Element;
        renderOptions = {
            'id': options.id,
            'font-style': font.fontStyle,
            'font-family': font.fontFamily,
            'font-weight': font.fontWeight,
            'text-anchor': options.anchor,
            'x': options.x,
            'y': options.y,
            'fill': color,
            'font-size': font.size,
            'transform': options.transform,
            'opacity': font.opacity,
            'dominant-baseline': options.baseLine
        };
        const text: string = typeof options.text === 'string' ? options.text : isMinus ? options.text[options.text.length - 1] : options.text[0];
        const htmlObject: Element = renderer.createText(renderOptions, text);
        if (typeof options.text !== 'string' && options.text.length > 1) {
            for (let i: number = 1, len: number = options.text.length; i < len; i++) {
                options.text[i as number] = ' ' + options.text[i as number];
                tspanElement = renderer.createTSpan(
                    {
                        'x': options.x + measureText(text, font).width + 5, 'id': options.id,
                        'y': (options.y), opacity : 0.5
                    },
                    options.text[i as number]
                );
                htmlObject.appendChild(tspanElement);
            }
        }
        appendChildElement(false, parent, htmlObject, redraw, isAnimate, 'x', 'y', null, null, forceAnimate, false, null, animateDuration);
        return htmlObject;
    }
}
