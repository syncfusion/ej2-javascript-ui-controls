import { Chart } from '../chart';
import { extend, Browser, remove, getValue } from '@syncfusion/ej2-base';
import { PointData, ChartLocation, isNullXShown } from '../../common/utils/helper';
import { getElement, measureText, Rect } from '@syncfusion/ej2-svg-base';
import { valueToCoefficient, removeElement, valueToPolarCoefficient, withInBounds, getValueXByPoint, getValueYByPoint } from '../../common/utils/helper';
import { Axis } from '../axis/axis';
import { Series, Points } from '../series/chart-series';
import { BaseTooltip } from '../../common/user-interaction/tooltip';
import { ChartShape } from '../utils/enum';
import { StockChart } from '../../stock-chart/stock-chart';
import { ITooltipRenderEventArgs, ISharedTooltipRenderEventArgs, IPointData } from '../model/chart-interface';
import { tooltipRender, sharedTooltipRender } from '../../common/model/constants';
import { isNullOrUndefined, initializeTelemetryFeature } from '@syncfusion/ej2-base';
import { TooltipSettingsModel } from '../../common/model/base-model';
import { getColumnDataLength, getColumnRow } from '../utils/column-data';
/**
 * The `Tooltip` module is used to render tooltips for chart series.
 */
export class Tooltip extends BaseTooltip {
    /**
     * Constructor for the Touch module.
     *
     * @param {Chart} chart - The chart instance.
     */
    constructor(chart: Chart) {
        initializeTelemetryFeature('Tooltip', 'Charts');
        super(chart);
        this.commonXvalues = [];
        this.addEventListener();
    }

    /**
     * Adds event listeners for the chart.
     *
     * @returns {void}
     */
    private addEventListener(): void {
        if (this.chart.isDestroyed) { return; }
        const cancelEvent: string = Browser.isPointer ? 'pointerleave' : 'mouseleave';
        this.chart.on(cancelEvent, this.mouseLeaveHandler, this);
        this.chart.on('tapHold', this.longPress, this);
        this.chart.on(Browser.touchMoveEvent, this.mouseMoveHandler, this);
        this.chart.on(Browser.touchEndEvent, this.mouseUpHandler, this);
    }

    private mouseUpHandler(): void {
        const chart: Chart = this.control as Chart;
        const data: PointData = this.getData();
        data.lierIndex = this.lierIndex;
        if (chart.isTouch && !this.isSelected(chart) &&
            ((withInBounds(chart.mouseX, chart.mouseY, chart.chartAxisLayoutPanel.seriesClipRect)
            && (chart.tooltip.shared || chart.tooltip.split))
             || (!this.chart.tooltip.shared && !this.chart.tooltip.split))) {
            if (!chart.crosshair.enable) {
                this.tooltip();
                if (chart.tooltip.fadeOutMode === 'Move') {
                    this.removeTooltip(chart.tooltip.fadeOutDuration);
                }
            } else if (chart.startMove && chart.tooltip.fadeOutMode === 'Move') {
                this.removeTooltip(2000);
            }
        } else if (!this.findData(data, this.previousPoints[0] as PointData) && chart.tooltip.fadeOutMode === 'Click') {
            this.removeTooltip(0);
        }
    }

    private mouseLeaveHandler(): void {
        this.removeTooltip(this.chart.tooltip.fadeOutDuration);
    }

    public mouseMoveHandler(): void {
        const chart: Chart = this.chart;
        if (chart.stockChart && chart.stockChart.onPanning) {
            if (chart.mouseY < chart.chartAxisLayoutPanel.seriesClipRect.y) {
                chart.mouseY = chart.chartAxisLayoutPanel.seriesClipRect.y;
            }
            else if (chart.mouseY > chart.chartAxisLayoutPanel.seriesClipRect.y + chart.chartAxisLayoutPanel.seriesClipRect.height) {
                chart.mouseY = chart.chartAxisLayoutPanel.seriesClipRect.y + chart.chartAxisLayoutPanel.seriesClipRect.height;
            }
        }
        // Tooltip for chart series.
        if (!chart.disableTrackTooltip && !this.isSelected(chart)) {
            if ((!this.chart.tooltip.shared && !this.chart.tooltip.split) && (!chart.isTouch || (chart.startMove))) {
                this.tooltip();
            }
            if (withInBounds(chart.mouseX, chart.mouseY, chart.chartAxisLayoutPanel.seriesClipRect)) {
                if ((chart.tooltip.shared || chart.tooltip.split) && (!chart.isTouch || (chart.startMove))) {
                    this.tooltip();
                }
            } else {
                if ((chart.tooltip.shared || chart.tooltip.split) && chart.tooltip.fadeOutMode === 'Move') {
                    this.removeTooltip(this.chart.tooltip.fadeOutDuration);
                }
            }
        }
    }

    /**
     * Handles the long press on chart.
     *
     * @returns {boolean} false
     * @private
     */
    private longPress(): boolean {
        const chart: Chart = this.chart;
        if (chart.crosshair.enable && withInBounds(chart.mouseX, chart.mouseY, chart.chartAxisLayoutPanel.seriesClipRect)) {
            this.tooltip();
            chart.markerRender.markerMove(false);
        }
        return false;
    }


    /**
     * Renders the tooltip.
     *
     * @returns {void}
     * @private
     */
    public tooltip(): void {
        const elementId: string = this.chart.enableCanvas ? this.element.id + '_tooltip_group' : this.element.id + '_tooltip_svg';
        const svgElement: HTMLElement = this.getElement(elementId);
        // To prevent the disappearance of the tooltip, while resize the stock chart.
        const isStockSvg: boolean = this.chart.stockChart && svgElement && (svgElement.firstChild.childNodes.length > 1);
        const isTooltip: boolean = (svgElement && parseInt(svgElement.getAttribute('opacity'), 10) > 0 && !isStockSvg);
        const tooltipDiv: HTMLDivElement = this.getTooltipElement(isTooltip);
        const tooltipSvg: HTMLElement = (document.getElementById(this.chart.element.id + '_tooltip_svg'));
        if (this.chart.enableCanvas && tooltipDiv && tooltipSvg) {
            document.getElementById(this.chart.element.id + '_Secondary_Element').appendChild(tooltipDiv);
            tooltipDiv.appendChild(tooltipSvg);
        }
        if (!this.chart.tooltip.shared && !this.chart.tooltip.split) {
            this.renderSeriesTooltip(this.chart, !isTooltip, tooltipDiv);
        } else {
            this.renderGroupedTooltip(this.chart, !isTooltip, tooltipDiv);
        }
    }

    private getHoveredXValue(chart: Chart, xValues: number[]): number {
        for (const series of chart.visibleSeries) {
            if (series.visible && series.enableTooltip && series.clipRect && xValues && xValues.length) {
                const rect: Rect = series.clipRect;
                if (chart.mouseX > rect.x + rect.width || chart.mouseX < rect.x) {
                    return null;
                }
                const value: number = !chart.requireInvertedAxis ?
                    getValueXByPoint(chart.mouseX - rect.x, rect.width, series.xAxis) :
                    getValueYByPoint(chart.mouseY - rect.y, rect.height, series.xAxis);
                // Search every series' x-values; a single series' own range may not cover the hovered category.
                let closest: number = null;
                let distance: number = Infinity;
                for (const xValue of xValues) {
                    if (Math.abs(xValue - value) < distance) {
                        distance = Math.abs(xValue - value);
                        closest = xValue;
                    }
                }
                return closest;
            }
        }
        return null;
    }

    private getHeaderData(dataCollection: PointData[], hoveredX: number): PointData {
        let result: PointData = null;
        let distance: number = Infinity;
        for (const item of dataCollection) {
            if (Math.abs(item.point.xValue - hoveredX) < distance) {
                distance = Math.abs(item.point.xValue - hoveredX);
                result = item;
            }
        }
        return result;
    }

    private findHeader(data: PointData): string {
        if (this.header === '') {
            return '';
        }
        const groupHeader: string = (data.point && data.point.rawdata && data.point.rawdata['__dataGroup']) ?
            this.findGroupHeader(data) : null;
        if (groupHeader !== null) {
            return groupHeader.trim() !== '' ? groupHeader : '';
        }
        const header: string = this.parseTemplate(data.point, data.series, this.header, data.series.xAxis, data.series.yAxis);
        if (header.replace(/<b>/g, '').replace(/<\/b>/g, '').trim() !== '') {
            return header;
        }
        return '';
    }

    /**
     * Builds the '<groupStart>–<groupEnd>' header of a grouped stock chart point (inclusive end).
     *
     * @param {PointData} data - point data.
     * @returns {string} header or null for ungrouped points.
     */
    private findGroupHeader(data: PointData): string {
        const bounds: { start: number, end: number } = data.point && data.point.rawdata ?
            data.point.rawdata['__dataGroup'] as { start: number, end: number } : null;
        if (!bounds || !this.chart.stockChart) {
            return null;
        }
        const axis: Axis = data.series.xAxis;
        const span: number = bounds.end - bounds.start;
        const unit: number = span >= 86400000 ? 86400000 : span >= 60000 ? 60000 : span >= 1000 ? 1000 : 1;
        const end: Date = new Date(bounds.end);
        const lastInclusive: number = span >= 86400000 ? new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1).getTime() :
            bounds.end - unit;
        const options: { type?: string, skeleton: string } = span >= 86400000 ? { skeleton: 'yMd' } :
            { type: 'dateTime', skeleton: span >= 60000 ? 'short' : 'medium' };
        const format: Function = axis.labelFormat ? axis.format : this.chart.intl.getDateFormat(options);
        return format(new Date(bounds.start)) + '\u2013' + format(new Date(lastInclusive));
    }

    private findShapes(): ChartShape[] {
        if (!this.chart.tooltip.enableMarker) {
            return [];
        }
        const marker: ChartShape[] = [];
        for (const data of this.currentPoints) {
            marker.push((<PointData>data).point.marker.shape || (<Series>data.series).marker.shape || 'Circle');
        }
        return marker;
    }

    private renderSeriesTooltip(chart: Chart, isFirst: boolean, tooltipDiv: HTMLDivElement): void {
        let data: PointData = this.getData();
        let closestPointData: PointData = null;
        let smallestDistance: number = Infinity;
        data.lierIndex = this.lierIndex;
        this.currentPoints = [];
        if (this.findData(data, this.previousPoints[0] as PointData)) {
            if (!(chart.dataEditingModule && chart.dataEditingModule.isPointDragging) && (this.previousPoints[0] &&
                data.point.index === this.previousPoints[0].point.index
                && data.series.index === this.previousPoints[0].series.index && !(chart.tooltip.followPointer))) {
                return null;
            }
            if (this.pushData(data, isFirst, tooltipDiv, true)) {
                this.triggerTooltipRender(data, isFirst, this.getTooltipText(data), this.findHeader(data));
            }
        } else {
            const tooltipWithInBounds: boolean = withInBounds(chart.mouseX, chart.mouseY, chart.chartAxisLayoutPanel.seriesClipRect);
            if (!data.point && this.isRemove && chart.tooltip.fadeOutMode === 'Move' && (!chart.tooltip.showNearestTooltip || !tooltipWithInBounds)) {
                this.removeTooltip(this.chart.tooltip.fadeOutDuration);
                this.isRemove = false;
            } else {
                const commonXvalues: number[] = this.mergeXvalues(this.chart.visibleSeries);
                for (let i : number = chart.visibleSeries.length - 1; i >= 0; i--) {
                    const series: Series = chart.visibleSeries[i as number];
                    if (series.visible && !(series.category === 'TrendLine')) {
                        data = this.getClosestX(chart, series, commonXvalues) || data;
                        if (chart.tooltip.showNearestTooltip && tooltipWithInBounds && series.showNearestTooltip && data &&
                             data.point && series.enableTooltip && data.point.symbolLocations[0]) {
                            const currentDistance: number = Math.sqrt(Math.pow((chart.mouseX - data.series.clipRect.x) -
                                data.point.symbolLocations[0].x, 2) + Math.pow((chart.mouseY -
                                    data.series.clipRect.y) - data.point.symbolLocations[0].y, 2));
                            if (currentDistance < smallestDistance) {
                                smallestDistance = currentDistance;
                                closestPointData = data;
                            }

                        }
                    }
                }
                if (chart.tooltip.showNearestTooltip && closestPointData && this.pushData(closestPointData, isFirst, tooltipDiv, true)) {
                    data = closestPointData;
                    this.triggerTooltipRender(data, isFirst, this.getTooltipText(data), this.findHeader(data));
                }
            }
        }
        if (data && data.point) {
            this.findMouseValues(data, chart, this);
        }
    }

    private triggerTooltipRender(point: PointData, isFirst: boolean, textCollection: string,
                                 headerText: string): void {
        let tooltipTemplate: string;
        const argsData: ITooltipRenderEventArgs = {
            cancel: false, name: tooltipRender, text: textCollection, headerText : headerText, template : tooltipTemplate,
            series: point.series, textStyle: this.textStyle,  point: point.point,
            data : { pointX: point.point.x , pointY: point.point.y, seriesIndex: point.series.index, seriesName: point.series.name,
                pointIndex: point.point.index, pointText: point.point.text, rawData: this.getRawData(point) } as IPointData
        };
        const borderWidth : number = this.chart.border.width;
        const padding : number = 3;
        const tooltip: TooltipSettingsModel = this.chart.tooltip;
        const chartTooltipSuccess: Function = (argsData: ITooltipRenderEventArgs) => {
            if (!argsData.cancel) {
                if (point.series.type === 'BoxAndWhisker') {
                    this.removeText();
                    isFirst = true;
                }
                this.headerText = argsData.headerText;
                this.formattedText = this.formattedText.concat(argsData.text);
                this.text = this.formattedText;
                let location: ChartLocation = this.getSymbolLocation(point);
                location = location ? location : new ChartLocation(null, null);
                this.applyTooltipDistance(location, point, this.chart);
                location.x = tooltip.location.x !== null ? tooltip.location.x : location.x;
                location.y = tooltip.location.y !== null ? tooltip.location.y : location.y;
                location = (location.x === null && location.y === null) ? null : location;
                this.createTooltip(
                    this.chart, isFirst, location,
                    point.series.clipRect, point.point, this.findShapes(),
                    this.findMarkerHeight(<PointData>this.currentPoints[0]),
                    new Rect(borderWidth, borderWidth, this.chart.availableSize.width - padding - borderWidth * 2,
                             this.chart.availableSize.height - padding - borderWidth * 2),
                    this.chart.crosshair.enable, null, this.getTemplateText(point),
                    this.template ? argsData.template : ''
                );
            } else {
                this.removeHighlight();
                remove(this.getElement(this.element.id + '_tooltip'));
            }
            this.isRemove = true;
        };
        chartTooltipSuccess.bind(this, point);
        this.chart.trigger(tooltipRender, argsData, chartTooltipSuccess);
    }

    private findMarkerHeight(pointData: PointData): number {
        let markerHeight: number = 0;
        const series: Series = <Series>pointData.series;
        markerHeight = ((series.marker.visible || ((this.chart.tooltip.shared || this.chart.tooltip.split) &&
            (!series.isRectSeries || series.marker.visible)) || series.type === 'Scatter' || series.drawType === 'Scatter')
            && series.type !== 'Bubble'
            && !(series.type === 'Candle' || series.type === 'Hilo' || series.type === 'HiloOpenClose')) ?
            ((series.marker.height + 2) / 2 + (2 * series.marker.border.width)) : 0;
        return markerHeight;
    }

    private findData(data : PointData, previous : PointData) : boolean {
        return data.point && ((!previous || (previous.point !== data.point)) ||
        (previous && previous.lierIndex > 3 && previous.lierIndex !== this.lierIndex) || (previous.point === data.point));
    }

    /**
     * Resolves a copy of the complete underlying datasource record for a point.
     * The returned record can be modified without changing the chart datasource.
     *
     * @param {PointData} data - The hovered point data.
     * @returns {Object} - A copy of the underlying datasource record, or null.
     * @private
     */
    private getRawData(data: PointData): Object {
        if (!data || !data.point || !data.series) {
            return null;
        }

        const rawRecord: Object = this.resolveRawRecord(<Points>data.point, <Series>data.series);
        return rawRecord != null ? extend({}, rawRecord, null, true) : null;
    }

    /**
     * Resolves the underlying datasource record for a point and series.
     *
     * @param {Points} point - The chart point.
     * @param {Series} series - The chart series.
     * @returns {Object} - The underlying datasource record, or null.
     * @private
     */
    private resolveRawRecord(point: Points, series: Series): Object {
        if (!point || !series || point.index == null) {
            return null;
        }

        if (point.rawdata !== undefined && point.rawdata !== null) {
            return point.rawdata;
        }

        const pointIndex: number = point.index as number;
        const currentViewData: Object[] = series.currentViewData as Object[];

        if (Array.isArray(currentViewData) && currentViewData[pointIndex as number] != null) {
            return currentViewData[pointIndex as number];
        }

        const dataSource: Object[] = series.dataSource as Object[];

        if (Array.isArray(dataSource) && dataSource[pointIndex as number] != null) {
            return dataSource[pointIndex as number];
        }

        if ((series as Series).columnSource && pointIndex >= 0 && pointIndex < getColumnDataLength((series as Series).columnSource)) {
            return getColumnRow((series as Series).columnSource, pointIndex);
        }

        return null;
    }

    private getSymbolLocation(data : PointData) : ChartLocation {
        let location: ChartLocation;
        if (data.series.type !== 'BoxAndWhisker') {
            if (!data.point.symbolLocations[0]) {
                return null;
            }
            location = new ChartLocation(data.point.symbolLocations[0].x, data.point.symbolLocations[0].y);
        }
        switch (data.series.type) {
        case 'BoxAndWhisker':
            return this.getBoxLocation(data);
        case 'Waterfall':
            return this.getWaterfallRegion(data, location);
        case 'RangeArea':
        case 'RangeStepArea':
        case 'SplineRangeArea':
        case 'RangeColumn':
            return this.getRangeArea(data, location);
        default:
            return location;
        }
    }

    private getRangeArea(data : PointData , location : ChartLocation) : ChartLocation {
        if (data.point.regions[0]) {
            if (!this.inverted) {
                location.y = data.point.regions[0].y + data.point.regions[0].height / 2;
            } else {
                location.x = data.point.regions[0].x + data.point.regions[0].width / 2;
            }
            if (data.series.type === 'RangeStepArea'){
                location.y = data.point.regions[0].y + data.point.regions[0].height / 2 + data.point.regions[0].width;
            }
        }
        return location;
    }

    private getWaterfallRegion(data : PointData, location : ChartLocation) : ChartLocation {
        if (!this.inverted) {
            location.y = (data.point.y < 0) ?
                location.y - data.point.regions[0].height : location.y;
        } else {
            location.x = (data.point.y < 0) ?
                location.x + (this.chart.enableRtl ? -data.point.regions[0].width : data.point.regions[0].width) : location.x;
        }
        return location;
    }

    private getTooltipText(pointData: PointData): string {
        const series: Series = pointData.series;
        return this.parseTemplate(pointData.point, series, this.getFormat(this.chart, series), series.xAxis, series.yAxis);
    }

    private getTemplateText(data: any): Points | Points[] {
        this.template = this.chart.enableHtmlSanitizer ? this.chart.sanitize(this.template as string) : this.template;
        if (this.template && (this.chart.tooltip.shared || this.chart.tooltip.split)) {
            const point: Points[] = [];
            for (let i: number = 0; i < data.length; i++) {
                point[i as number] = extend({}, data[i as number].point) as Points;
                point[i as number].x = this.formatPointValue(data[i as number].point, data[i as number].series.xAxis, 'x', true, false);
                if ((data[i as number].series.seriesType === 'XY')) {
                    point[i as number].y = this.formatPointValue(data[i as number].point, data[i as number].series.yAxis, 'y', false, true);
                } else {
                    point[i as number].low = this.formatPointValue(data[i as number].point, data[i as number].series.yAxis, 'low', false, true);
                    point[i as number].high = this.formatPointValue(data[i as number].point, data[i as number].series.yAxis, 'high', false, true);
                }
                const rawRecord: Object = this.resolveRawRecord(data[i as number].point, <Series>data[i as number].series);
                (point[i as number] as Points & { data?: Object }).data = rawRecord != null ? extend({}, rawRecord) : null;
            }
            return point;
        } else if (this.template) {
            const point: Points = extend({}, data.point) as Points;
            point.x = this.formatPointValue(data.point, data.series.xAxis, 'x', true, false);
            if ((data.series.seriesType === 'XY')) {
                point.y = this.formatPointValue(data.point, data.series.yAxis, 'y', false, true);
            } else {
                point.low = this.formatPointValue(data.point, data.series.yAxis, 'low', false, true);
                point.high = this.formatPointValue(data.point, data.series.yAxis, 'high', false, true);
            }
            const rawRecord: Object = this.resolveRawRecord(data.point, <Series>data.series);
            (point as Points & { data?: Object }).data = rawRecord != null ? extend({}, rawRecord) : null;
            return point;
        } else {
            return data.point;
        }
    }

    private renderGroupedTooltip(chart: Chart, isFirst: boolean, tooltipDiv: Element): void {
        let data: PointData;
        let dataCollection: PointData[] = [];
        let lastData: PointData;
        const pointData: PointData = chart.chartAreaType === 'PolarRadar' ? this.getData() : null;
        this.stopAnimation();
        this.removeHighlight();
        this.currentPoints = [];
        const extraPoints: PointData[] = [];
        let closestXValue: number = Number.MAX_VALUE;
        let closetYValue: number = Number.MAX_VALUE;
        let pointXValue: number;
        let pointYValue: number;
        let tempData: PointData;
        //let headerContent : string = '';
        if (isFirst) {
            if (!chart.stockChart) {
                if (tooltipDiv) {
                    document.getElementById(this.element.id + '_Secondary_Element').appendChild(tooltipDiv);
                }
            } else {
                if (tooltipDiv && !getElement(tooltipDiv.id)) {
                    document.getElementById(chart.stockChart.element.id + '_Secondary_Element').appendChild(tooltipDiv);
                }
            }
        }
        this.removeText();
        const argument: ISharedTooltipRenderEventArgs = {
            text: [], cancel: false, name: sharedTooltipRender, data: [], point: [], series: [], headerText: '', textStyle: this.textStyle, template: []
        };
        let i: number = 0;
        const commonXValues: number[] = chart.chartAreaType === 'Cartesian' ? this.commonXValue(this.chart.visibleSeries) : null;
        for (const series of chart.visibleSeries) {
            if (!series.enableTooltip || !series.visible) {
                continue;
            }
            if (chart.chartAreaType === 'Cartesian' && series.visible) {
                data = this.getClosestX(chart, series, commonXValues);
            } else if (chart.chartAreaType === 'PolarRadar' && series.visible && pointData.point !== null) {
                data = new PointData(series.points[pointData.point.index], series);
            }
            // if (data && this.header !== '' && this.currentPoints.length === 0) {
            //     headerContent = this.findHeader(data);
            // }
            if (chart.tooltip.showNearestPoint && !data && !this.chart.tooltip.split) {
                data = this.getClosestX(chart, series, this.commonXValue([series]));
            }
            for (const item of this.expandNullXData(data)) {
                data = item;
                argument.data.push({ pointX: data.point.x , pointY: data.point.y, seriesIndex: data.series.index,
                    seriesName: data.series.name, pointIndex: data.point.index, pointText: data.point.text,
                    rawData: this.getRawData(data) });
                argument.series.push(data.series);
                argument.point.push(data.point);
                argument.headerText = this.findHeader(data);
                (<PointData[]>this.currentPoints).push(data);
                if (this.template != null) {
                    argument.template.push(chart.enableHtmlSanitizer ? chart.sanitize(this.template.toString()) : this.template.toString());
                }
                argument.text.push(this.getTooltipText(data));
                pointXValue = (!chart.requireInvertedAxis) ? chart.mouseX - data.series.clipRect.x : chart.mouseY - data.series.clipRect.y;
                pointYValue = chart.mouseY - data.series.clipRect.y;
                if (data.point.symbolLocations && data.point.symbolLocations.length &&
                    Math.abs(pointXValue - data.point.symbolLocations[0].x) <= closestXValue &&
                    Math.abs(data.point.symbolLocations[0].y - pointYValue) < Math.abs(closetYValue - pointYValue)) {
                    closestXValue = Math.abs(pointXValue - data.point.symbolLocations[0].x);
                    closetYValue = data.point.symbolLocations[0].y;
                    tempData = data;
                }
                lastData = tempData || data;
                dataCollection.push(data);
            }
            // if (data && this.triggerEvent(data, isFirst, this.getTooltipText(data)), this.findHeader(data)) {
            //     this.findMouseValue(data, chart);
            //     (<PointData[]>this.currentPoints).push(data);
            //     data = null;
            // } else if (data) {
            //     extraPoints.push(data);
            // }
            i++;
        }
        if (!chart.tooltip.showNearestPoint) {
            const collection: PointData[] = [];
            if (lastData && dataCollection.length > 1) {
                // Use the x-value under the pointer as the reference, not a point that a series with no
                // valid point there has fallen back to.
                const hoveredX: number = this.getHoveredXValue(chart, commonXValues);
                if (hoveredX !== null && hoveredX !== lastData.point.xValue) {
                    const reference: PointData = dataCollection.filter((item: PointData): boolean => item.point.xValue === hoveredX
                        && item.point.symbolLocations && item.point.symbolLocations.length > 0)[0];
                    lastData = reference || lastData;
                }
            }
            this.currentPoints = []; argument.point = [];
            argument.series = []; argument.data = [];
            argument.text = [];
            for (const data of dataCollection) {
                if (data.point.symbolLocations[0].x === lastData.point.symbolLocations[0].x || ((
                    data.series.type.indexOf('Column') !== -1 ||
                    lastData.series.type.indexOf('Column') !== -1 ||
                    data.series.type.indexOf('Bar') !== -1 ||
                    lastData.series.type.indexOf('Bar') !== -1
                ) && (data.point.xValue === lastData.point.xValue))) {
                    argument.point.push(data.point);
                    argument.series.push(data.series);
                    argument.text.push(this.getTooltipText(data));
                    argument.headerText = this.findHeader(data);
                    collection.push(data);
                    argument.data.push({
                        pointX: data.point.x, pointY: data.point.y, seriesIndex: data.series.index,
                        seriesName: data.series.name, pointIndex: data.point.index, pointText: data.point.text,
                        rawData: this.getRawData(data)
                    });
                }
            }
            if (collection.length) {
                argument.headerText = this.findHeader(lastData);
            }
            dataCollection = collection;
            this.currentPoints = collection;
        } else if (dataCollection.length > 1) {
            // All nearest points stay listed; the header follows the x-value under the pointer, not the last series.
            const hoveredX: number = this.getHoveredXValue(chart, commonXValues);
            const headerData: PointData = hoveredX === null ? null : this.getHeaderData(dataCollection, hoveredX);
            if (headerData) {
                argument.headerText = this.findHeader(headerData);
            }
        }
        if (dataCollection.length > 0 && this.currentPoints.length > 0) { // To avoid console error when we have empty chart with shared tooltip.
            this.triggerSharedTooltip(argument, lastData, extraPoints, chart, isFirst, dataCollection);
        } else if (this.getElement(this.element.id + '_tooltip_path')) {
            this.getElement(this.element.id + '_tooltip_path').setAttribute('d', '');
        }
    }

    /**
     * Applies the tooltip distance offset to the resolved tooltip location.
     *
     * @param {ChartLocation} location - The resolved tooltip location to be adjusted.
     * @param {PointData} point - The point data for which the tooltip is rendered.
     * @param {Chart} chart - The chart instance used to determine orientation and RTL.
     * @returns {void}
     * @private
     */
    private applyTooltipDistance(
        location: ChartLocation,
        point: PointData,
        chart: Chart
    ): void {
        const distance: number = Math.max(0, chart.tooltip.distance);
        if (!location || distance === 0) {
            return;
        }
        const series: Series = point.series;
        if (!series.isRectSeries) {
            location.y -= distance;
            return;
        }
        const isNegative: boolean =
            point.point && typeof point.point.y === 'number' && point.point.y < 0;
        if (!chart.requireInvertedAxis) {
            location.y += isNegative ? distance : -distance;
        }
        else {
            const direction: number = chart.enableRtl ? -1 : 1;
            location.x += isNegative ? -distance * direction : distance * direction;
        }
    }

    /**
     * In shared mode, null-X points rendered in a single category are expanded so every one of them is listed.
     *
     * @param {PointData} data - The closest point data of a series.
     * @returns {PointData[]} - The point data to be listed in the tooltip.
     */
    private expandNullXData(data: PointData): PointData[] {
        if (!data || !data.point) {
            return [];
        }
        const series: Series = data.series;
        if (!isNullOrUndefined(data.point.x) || !isNullXShown(series)) {
            return [data];
        }
        const result: PointData[] = [];
        for (const point of series.points) {
            if (isNullOrUndefined(point.x) && point.xValue === data.point.xValue && point.visible &&
                point.symbolLocations && point.symbolLocations.length) {
                result.push(new PointData(point, series));
            }
        }
        return result.length ? result : [data];
    }

    private triggerSharedTooltip(
        argument: ISharedTooltipRenderEventArgs, point: PointData, extraPoints: PointData[], chart: Chart,
        isFirst: boolean, dataCollection: PointData[]
    ): void {
        const tooltipTemplate: string[] = argument.template;
        const argsData: ISharedTooltipRenderEventArgs = {
            cancel: false, name: sharedTooltipRender, text: argument.text, headerText: argument.headerText,
            textStyle: argument.textStyle, template: tooltipTemplate,
            point: argument.point, series: argument.series,
            data: argument.data
        };
        const borderWidth : number = this.chart.border.width;
        const padding : number = 3;
        let toolbarHeight: number;
        let titleHeight: number;
        const currentPoints: PointData[] = [];
        if (chart.stockChart) {
            toolbarHeight = chart.stockChart.enablePeriodSelector ? chart.stockChart.toolbarHeight : 0;
            titleHeight = measureText(this.chart.stockChart.title, this.chart.stockChart.titleStyle,
                                      this.chart.themeStyle.tooltipLabelFont).height + 10;
        }
        const sharedTooltip: Function = (argsData: ISharedTooltipRenderEventArgs) => {
            if (!argsData.cancel) {
                if (point.series.type === 'BoxAndWhisker') {
                    this.removeText();
                    isFirst = true;
                }
                for (let i: number = 0; i < argsData.text.length; i++) {
                    if (argsData.text[i as number]) { currentPoints.push(this.currentPoints[i as number] as PointData); }
                }
                this.currentPoints = currentPoints;
                this.formattedText = this.formattedText.concat(argsData.text);
                this.text = argsData.text;
                this.headerText = argsData.headerText;
                if (typeof(argsData.template) != 'object') {
                    argsData.template = (argsData.template as string).split(',');
                    if (argsData.template.length > currentPoints.length ) {
                        argsData.template = argsData.template.splice(argsData.template.length - 1);
                    }
                }
                else {
                    if (argsData.template.length > currentPoints.length ) {
                        argsData.template.splice(argsData.template.length - 1);
                    }
                }
                const tooltip: TooltipSettingsModel = this.chart.tooltip;
                const distance: number =
                    this.chart.getModuleName() === 'chart'
                        ? Math.max(0, (this.chart.tooltip as TooltipSettingsModel).distance || 0)
                        : 0;

                this.findMouseValues(point, this.chart, this);
                let location: ChartLocation = this.findSharedLocation();
                location = location ? location : new ChartLocation(null, null);
                let splitLocations: ChartLocation[];
                let splitClipBounds: Rect[];
                let seriesTypes: string[];
                if (tooltip.split) {
                    splitLocations = this.findSplitLocation();
                    [splitClipBounds, seriesTypes] = this.findSplitClipBounds();
                }
                // Apply distance  auto location
                if (distance > 0 &&
                    tooltip.location.x === null &&
                    tooltip.location.y === null) {
                    this.applyTooltipDistance(location, point, this.chart);
                }
                location.x = tooltip.location.x !== null ? tooltip.location.x : location.x;
                location.y = tooltip.location.y !== null ? tooltip.location.y : location.y;
                location = (location.x === null && location.y === null) ? null : location;
                // The location is relative to the series clip rect, so convert it to chart coordinates before checking the bounds.
                const seriesClipRect: Rect = chart.chartAxisLayoutPanel.seriesClipRect;
                if (point.series.type.indexOf('Range') === -1 ||
                    withInBounds(location.x + seriesClipRect.x, location.y + seriesClipRect.y, seriesClipRect)) {
                    this.createTooltip(
                        chart, isFirst, location,
                        this.currentPoints.length === 1 ? this.currentPoints[0].series.clipRect : null,
                        dataCollection.length === 1 ? dataCollection[0].point : null,
                        this.findShapes(), this.findMarkerHeight(<PointData>this.currentPoints[0]),
                        new Rect(borderWidth, (chart.stockChart ? (toolbarHeight + titleHeight + borderWidth) : borderWidth),
                                 this.chart.availableSize.width - padding - borderWidth * 2,
                                 this.chart.availableSize.height - padding - borderWidth * 2),
                        this.chart.crosshair.enable, extraPoints,
                        this.template ? this.getTemplateText(dataCollection) : null,
                        this.template ? argsData.template.join('') : '',
                        splitLocations,
                        splitClipBounds,
                        seriesTypes
                    );
                } else {
                    removeElement(this.element.id + '_tooltip');
                    extraPoints.push(point);
                }
                point = null;
            } else {
                removeElement(this.element.id + '_tooltip');
                extraPoints.push(point);
            }
        };
        sharedTooltip.bind(this, point, extraPoints);
        this.chart.trigger(sharedTooltipRender, argsData, sharedTooltip);
    }

    private findSharedLocation(): ChartLocation {
        const stockChart: StockChart = this.chart.stockChart;
        if (stockChart) {
            if (this.text.length === 1) {
                this.text.push('');
            }
            const toolbarHeight: number = stockChart.enablePeriodSelector ? stockChart.toolbarHeight : 0;
            const element: Element = document.getElementById(stockChart.element.id + '_ChartTitle');
            const titleHeight: number = stockChart.title !== '' ? element.getBoundingClientRect().height + 10 : 0;
            if (stockChart.tooltip.position === 'Nearest') {
                return new ChartLocation(this.valueX, this.valueY + toolbarHeight + titleHeight);
            }
            return new ChartLocation(this.chart.chartAxisLayoutPanel.seriesClipRect.x + 5,
                                     this.chart.chartAxisLayoutPanel.seriesClipRect.y + toolbarHeight + 5 + titleHeight);

        } else {
            if (this.currentPoints.length > 1) {
                return new ChartLocation(this.valueX, this.valueY);
            } else {
                return this.getSymbolLocation(<PointData>this.currentPoints[0]);
            }
        }
    }

    /**
     * Get symbol locations for the current points.
     * @returns {ChartLocation[]} Array of ChartLocation; invalid points are { x: null, y: null }.
     */
    private findSplitLocation(): ChartLocation[] {
        const locations: ChartLocation[] = [];

        for (let index: number = 0; index < this.currentPoints.length; index++) {
            const symbolLocation: ChartLocation = this.getSymbolLocation(<PointData>this.currentPoints[index as number]);

            if (symbolLocation && symbolLocation.x != null && symbolLocation.y != null) {
                locations.push(symbolLocation);
            } else {
                locations.push({ x: null, y: null });
            }
        }

        return locations;
    }

    /**
     * Get clip bounds for each current point's series.
     * @returns {[Rect[], string[]]} clipBounds and seriesTypes arrays.
     * Missing series produce { x: null, y: null, width: null, height: null } and ''.
     */
    private findSplitClipBounds(): [Rect[], string[]] {
        const clipBounds: Rect[] = [];
        const seriesTypes: string[] = [];

        for (let i: number = 0; i < this.currentPoints.length; i++) {
            const point: PointData = this.currentPoints[i as number] as PointData;

            if (point && point.series) {
                clipBounds.push(point.series.clipRect);
                seriesTypes.push(point.series.type as string);
            } else {
                clipBounds.push({ x: null, y: null, width: null, height: null });
                seriesTypes.push('');
            }
        }

        return [clipBounds, seriesTypes];
    }

    private getBoxLocation(data: PointData): ChartLocation {
        const location: ChartLocation = this.lierIndex > 3 ? (data.point.outliers.length > 0 ?
            data.point.symbolLocations[this.lierIndex - 4] : null) :
            {
                x: data.point.regions[0].x + (data.point.regions[0].width / 2),
                y: data.point.regions[0].y + (data.point.regions[0].height / 2)
            };
        return location;
    }

    /**
     * Parses the tooltip template string and resolves all supported point and series tokens.
     *
     * @param {Points} point - The chart point used to resolve point-based tooltip tokens.
     * @param {Series} series - The chart series used to resolve series-based tooltip tokens.
     * @param {string} format - The tooltip template format string.
     * @param {Axis} xAxis - The x-axis used to format x point values.
     * @param {Axis} yAxis - The y-axis used to format y point values.
     * @returns {string} - Returns the parsed tooltip text with resolved token values.
     * @private
     */
    private parseTemplate(
        point: Points, series: Series, format: string, xAxis: Axis, yAxis: Axis
    ): string {
        const pointKeys: string[] = Object.keys(point);
        const seriesKeys: string[] = Object.keys(Object.getPrototypeOf(series));

        if (format.indexOf('${') !== -1) {
            let previous: string;
            do {
                previous = format;
                format = this.resolveTooltipTokens(format, point, series, pointKeys, seriesKeys, xAxis, yAxis);
            } while (format !== previous && format.indexOf('${') !== -1);
        }

        return format;
    }

    /**
     * Resolves tooltip tokens in the specified template string.
     *
     * @param {string} input - The tooltip template string that contains tokens to resolve.
     * @param {Points} point - The chart point used to resolve point-based tokens.
     * @param {Series} series - The chart series used to resolve series-based tokens.
     * @param {string[]} pointKeys - The available point property keys.
     * @param {string[]} seriesKeys - The available series property keys.
     * @param {Axis} xAxis - The x-axis used to format x point values.
     * @param {Axis} yAxis - The y-axis used to format y point values.
     * @returns {string} - Returns the tooltip template string with supported tokens resolved.
     * @private
     */
    private resolveTooltipTokens(
        input: string,
        point: Points,
        series: Series,
        pointKeys: string[],
        seriesKeys: string[],
        xAxis: Axis,
        yAxis: Axis
    ): string {
        return input.replace(
            /\$\{([^{}]+)\}/g,
            this.replaceTooltipToken.bind(this, point, series, pointKeys, seriesKeys, xAxis, yAxis)
        );
    }

    /**
     * Replaces a single tooltip token with the corresponding point or series value.
     *
     * @param {Points} point - The chart point used to resolve point-based tokens.
     * @param {Series} series - The chart series used to resolve series-based tokens.
     * @param {string[]} pointKeys - The available point property keys.
     * @param {string[]} seriesKeys - The available series property keys.
     * @param {Axis} xAxis - The x-axis used to format x point values.
     * @param {Axis} yAxis - The y-axis used to format y point values.
     * @param {string} match - The complete matched tooltip token text.
     * @param {string} token - The token content inside the tooltip expression.
     * @returns {string} - Returns the resolved tooltip token value, or the original token text when it cannot be resolved.
     * @private
     */
    private replaceTooltipToken(
        point: Points,
        series: Series,
        pointKeys: string[],
        seriesKeys: string[],
        xAxis: Axis,
        yAxis: Axis,
        match: string,
        token: string
    ): string {
        const colonIndex: number = token.indexOf(':');
        let rawPath: string;
        let inlineFormat: string = '';

        if (colonIndex === -1) {
            rawPath = token;
        } else {
            rawPath = token.substring(0, colonIndex);
            inlineFormat = token.substring(colonIndex + 1).trim();
        }

        // Path should not contain leading, trailing, or internal whitespace.
        if (rawPath !== rawPath.trim() || /\s/.test(rawPath)) {
            return match;
        }

        const path: string = rawPath;
        let rawValue: any;
        let fallbackText: string = '';

        // ${point.data.<field>} — resolve against the point's underlying
        // datasource record (supports nested field paths and :format suffix).
        if (path.indexOf('point.data.') === 0 && path.length > 'point.data.'.length) {
            const fieldPath: string = path.slice('point.data.'.length);
            const rawRecord: Object = this.resolveRawRecord(point, series);
            if (rawRecord == null) {
                return match;
            }
            const fieldValue: any = getValue(fieldPath, rawRecord);
            if (isNullOrUndefined(fieldValue)) {
                return match;
            }
            if (typeof fieldValue === 'number' && (isNaN(fieldValue) || !isFinite(fieldValue))) {
                return isNaN(fieldValue) ? 'NaN' : fieldValue < 0 ? '-Infinity' : 'Infinity';
            }
            if (colonIndex === -1 || inlineFormat === '') {
                return String(fieldValue);
            }
            return this.getFormattedTooltipValue(
                fieldValue, inlineFormat, String(fieldValue), this.chart.intl, this.chart.useGroupingSeparator
            );
        }

        if (path.indexOf('point.') === 0) {
            const key: string = path.slice(6);

            if (pointKeys.indexOf(key) === -1) {
                return match;
            }

            rawValue = point[key as string] as any;

            if (key === 'outliers' && !isNullOrUndefined(point[key as string])) {
                rawValue = (point[key as string] as Object[])[this.lierIndex - 4] as Object;
            }

            if (key === 'x' && isNullOrUndefined(rawValue) && xAxis.valueType === 'Category' && series.category !== 'TrendLine'
                && !isNullOrUndefined(xAxis.labels[point.xValue as number])) {
                return this.getNullXLabel(point, xAxis);
            }

            if (isNullOrUndefined(rawValue)) {
                return key === 'size' ? this.getPointTooltipText(point, series, key, xAxis, yAxis) : String(rawValue);
            }

            if (typeof rawValue === 'number' && (isNaN(rawValue) || !isFinite(rawValue))) {
                return isNaN(rawValue) ? 'NaN' : rawValue < 0 ? '-Infinity' : 'Infinity';
            }

            fallbackText = this.getPointTooltipText(point, series, key, xAxis, yAxis);
        } else if (path.indexOf('series.') === 0) {
            const key: string = path.slice(7);

            if (seriesKeys.indexOf(key) === -1) {
                return match;
            }

            rawValue = series[key as string] as any;

            if (isNullOrUndefined(rawValue)) {
                return String(rawValue);
            }

            fallbackText = String(rawValue);
        } else {
            return match;
        }

        // No inline format, so return the normal template value directly.
        if (colonIndex === -1 || inlineFormat === '') {
            return fallbackText;
        }

        return this.getFormattedTooltipValue(
            rawValue,
            inlineFormat,
            fallbackText,
            this.chart.intl,
            this.chart.useGroupingSeparator
        );
    }

    /**
     * Gets the formatted tooltip text for the specified point value.
     *
     * @param {Points} point - The chart point that contains the value to format.
     * @param {Series} series - The chart series associated with the point.
     * @param {string} key - The point property key to format.
     * @param {Axis} xAxis - The x-axis used to format x point values.
     * @param {Axis} yAxis - The y-axis used to format y point values.
     * @returns {string} - Returns the formatted tooltip text for the specified point value.
     * @private
     */
    private getPointTooltipText(
        point: Points,
        series: Series,
        key: string,
        xAxis: Axis,
        yAxis: Axis
    ): string {
        const isXPoint: boolean = key === 'x' && series.category !== 'TrendLine';

        const isYPoint: boolean =
            key === 'high' || key === 'open' || key === 'close' ||
            key === 'low' || key === 'y' || key === 'minimum' ||
            key === 'maximum' || key === 'outliers' ||
            key === 'upperQuartile' || key === 'lowerQuartile' ||
            key === 'median';

        return this.formatPointValue(
            point,
            key === 'x' ? xAxis : yAxis,
            key,
            isXPoint,
            isYPoint
        );
    }

    private getNullXLabel(point: Points, axis: Axis): string {
        return axis.labels[point.xValue as number];
    }

    private formatPointValue(point: Points, axis: Axis, dataValue: string, isXPoint: boolean, isYPoint: boolean): string {
        let textValue: string;
        let customLabelFormat: boolean;
        let value: string;
        // Use a tooltip-specific formatter that does NOT apply the `allowDecimals`
        // restriction, so the actual data value (e.g. 0.005) is shown in the tooltip
        // even when the axis labels are rounded to integers.
        const tooltipFormat: Function = this.getTooltipFormat(axis);
        if (axis.valueType !== 'Category' && isXPoint) {
            customLabelFormat = axis.labelFormat && axis.labelFormat.match('{value}') !== null;
            let formattedValue: string | number | Object = axis.valueType === 'Double' ? +point[dataValue as string] : point[dataValue as string];
            // Numeric x values of a DateTime axis are kept as timestamps; the date formatter needs a Date.
            if (axis.valueType === 'DateTime' && typeof formattedValue === 'number') {
                formattedValue = new Date(formattedValue);
            }
            textValue = customLabelFormat ? axis.labelFormat.replace('{value}', tooltipFormat(formattedValue)) :
                tooltipFormat(formattedValue);
        } else if (isYPoint && !isNullOrUndefined(point[dataValue as string])) {
            customLabelFormat = axis.labelFormat && axis.labelFormat.match('{value}') !== null;
            value = dataValue === 'outliers' ? tooltipFormat(point[dataValue as string][this.lierIndex - 4])
                : axis.valueType === 'DateTime' ? tooltipFormat(new Date(+point[dataValue as string]))
                    : tooltipFormat(+point[dataValue as string]);
            textValue = customLabelFormat ? axis.labelFormat.replace('{value}', value) : value;

        } else if (dataValue === 'size') {
            const format: Function = this.chart.intl.getNumberFormat({ format: '', useGrouping: this.chart.useGroupingSeparator });
            textValue = typeof point[dataValue as string] === 'number' ? format(point[dataValue as string]) : point[dataValue as string];
            textValue = textValue ? textValue : '';
        } else if (isXPoint && isNullOrUndefined(point[dataValue as string]) && axis.valueType === 'Category' &&
            !isNullOrUndefined(axis.labels[point.xValue as number])) {
            textValue = this.getNullXLabel(point, axis);
        } else {
            textValue = point[dataValue as string];
        }
        return textValue;
    }

    /**
     * Returns a formatter that respects `labelFormat` and `useGroupingSeparator`
     * but does NOT apply the `allowDecimals` restriction. This ensures the tooltip
     * always shows the actual data value even when the axis labels are rounded to integers.
     *
     * @param {Axis} axis - The axis used to determine label format and grouping separator settings.
     * @returns {Function} A number formatter function for tooltip value formatting.
     * @private
     */
    private getTooltipFormat(axis: Axis): Function {
        // Same as before: the axis formatter is used. Only when `allowDecimals` is false does it round to
        // integers, so a formatter without that restriction is needed to show the actual data value.
        if (axis.allowDecimals !== false || axis.valueType !== 'Double') {
            return axis.format;
        }
        const isCustom: boolean = !!(axis.labelFormat && axis.labelFormat.match('{value}') !== null);
        const format: string = isCustom ? '' : (axis.labelFormat || '');
        return this.chart.intl.getNumberFormat({
            format: format,
            ...(!format ? { maximumFractionDigits: 20 } : {}),
            useGrouping: this.chart.useGroupingSeparator
        });
    }

    private getFormat(chart: Chart, series: Series): string {
        if (series.tooltipFormat) {
            if (series.seriesType === 'XY' && series.category === 'Indicator') {
                return this.getIndicatorTooltipFormat(series, chart, chart.tooltip.format);
            }
            return series.tooltipFormat;
        }
        if (!series.tooltipFormat && chart.tooltip.format) {
            if (series.seriesType === 'XY' && series.category === 'Indicator') {
                return this.getIndicatorTooltipFormat(series, chart, chart.tooltip.format);
            }
            return chart.tooltip.format;
        }
        const textX: string = (series.type === 'Histogram') ? '${point.minimum}' + '-' + '${point.maximum}' :  '${point.x}';
        const format: string = !chart.tooltip.shared && !chart.tooltip.split ? textX : '${series.name}';
        switch (series.seriesType) {
        case 'XY':
            if (series.category === 'Indicator') {
                this.getIndicatorTooltipFormat(series, chart, chart.tooltip.format);
            }
            return format + ' : ' + ((series.type === 'Bubble') ? chart.theme.indexOf('Tailwind3') > -1 ? '${point.y}  Size : ${point.size}' : '<b>${point.y}</b>  Size : <b>${point.size}</b>' : chart.theme.indexOf('Tailwind3') > -1 ? '${point.y}' :
                '<b>${point.y}</b>');
        case 'HighLow':
            return format + ('<br/>High : <b>${point.high}</b><br/>Low : <b>${point.low}</b>');
        case 'HighLowOpenClose':
            return format + ('<br/>High : <b>${point.high}</b><br/>Low : <b>${point.low}</b><br/>' +
                    'Open : <b>${point.open}</b><br/>Close : <b>${point.close}</b>');
        case 'BoxPlot': {
            return format + '<br/>' + (this.lierIndex > 3 ? 'Outliers : <b>${point.outliers}</b>' :
                'Maximum : <b>${point.maximum}</b><br/>Q3 : <b>${point.upperQuartile}</b><br/>' +
                    'Median : <b>${point.median}</b><br/>Q1 : <b>${point.lowerQuartile}</b><br/>Minimum : <b>${point.minimum}</b>');
        }
        //default: return '';
        }
    }

    private getIndicatorTooltipFormat(series: Series, chart: Chart, format: string): string {
        let toolTip: string;
        if (series.seriesType === 'XY') {
            toolTip = series.name + ' : <b>${point.y}</b>';
        } else {
            toolTip = format;
        }
        return toolTip;
    }

    /*
    * @hidden
    */
    public removeHighlightedMarker(data: PointData[], fadeOut: boolean): void {
        for (const item of data) {
            removeElement(this.element.id + '_Series_' + item.series.index +
            '_Point_' + item.point.index + '_Trackball');
            if (this.chart.markerRender) {
                this.chart.markerRender.removeHighlightedMarker(item.series, item.point, fadeOut);
            }
        }
        this.previousPoints = [];
    }
    /**
     * Get module name.
     *
     * @returns {string} - Returns the module name.
     */
    protected getModuleName(): string {
        /**
         * Returns the module name
         */
        return 'Tooltip';
    }
    /**
     * To destroy the tooltip.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        /**
         * Destroy method performed here
         */
    }
}
