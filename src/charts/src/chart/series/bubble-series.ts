import { withInRange, getPoint, drawSymbol, getElement } from '../../common/utils/helper';
import { Size, PathOption, Rect } from '@syncfusion/ej2-svg-base';
import { markerAnimate, appendChildElement, ChartLocation, animateRedrawElement } from '../../common/utils/helper';
import { Series, Points } from './chart-series';
import { MarkerSettingsModel } from '../series/chart-series-model';
import { IPointRenderEventArgs } from '../../chart/model/chart-interface';
import { pointRender } from '../../common/model/constants';
import { Axis } from '../../chart/axis/axis';
import { Chart } from '../chart';

interface BubbleTemplate {
    element: Element; fill: string; width: number; stroke: string; opacity: number; dash: string; parent: Element;
}

/**
 * The `BubbleSeries` module is used to render the bubble series.
 */

export class BubbleSeries {

    /**
     * Render the Bubble series.
     *
     * @param {Series} series - The series to be rendered.
     * @param {Axis} xAxis - The X-axis associated with the series.
     * @param {Axis} yAxis - The Y-axis associated with the series.
     * @param {boolean} isInverted - Indicates whether the chart is inverted or not.
     * @returns {void}
     * @private
     */
    public render(series: Series, xAxis: Axis, yAxis: Axis, isInverted: boolean): void {
        const visiblePoints: Points[] = series.points;
        let radius: number;
        const value: number = Math.max(series.chart.initialClipRect.height, series.chart.initialClipRect.width);
        const percentChange: number = value / 100;
        let maxRadius: number = series.maxRadius * percentChange;
        let minRadius: number = series.minRadius * percentChange;
        let maximumSize: number = null;
        let maxValue: number = null;
        if ((series.maxRadius === null || series.minRadius === null)) {
            for (const value of series.chart.visibleSeries) {
                if (value.type === 'Bubble' && value.visible === true && (value.maxRadius === null || value.minRadius === null)) {
                    maximumSize = value.sizeMax > maximumSize ? value.sizeMax : maximumSize;
                }
            }
            maxValue = (value / 5) / 2;
            minRadius = maxRadius = 1;
            radius = maxValue * maxRadius;
        } else {
            maximumSize = series.sizeMax;
            radius = maxRadius - minRadius;
        }

        if (this.canPack(series, visiblePoints)) {
            this.renderPacked(series, isInverted, radius, maximumSize, minRadius, visiblePoints);
            return;
        }
        for (const bubblePoint of visiblePoints) {
            this.renderPoint(series, bubblePoint, isInverted, radius, maximumSize, minRadius, visiblePoints);
        }
    }

    /**
     * Very large static bubble series (nothing can observe or restyle the individual points) are drawn as one path.
     *
     * @param {Series} series - The series to be rendered.
     * @param {Points[]} points - The points of the series.
     * @returns {boolean} - true when the series can be drawn as a single path.
     */
    private canPack(series: Series, points: Points[]): boolean {
        const chart: Chart = series.chart;
        if (points.length < 100000 || chart.redraw || chart.enableCanvas || series.opacity !== 1 ||
            chart.selectionModule || chart.highlightModule || chart.tooltipModule || chart.zoomModule ||
            chart.crosshairModule || chart.dataEditingModule ||
            (series.animation.enable && chart.animateSeries) || series.marker.dataLabel.visible ||
            series.pointColorMapping || series.segments.length || series.errorBar.visible || series.trendlines.length ||
            chart['modelObserver']['boundedEvents'][pointRender as string]) {
            return false;
        }
        for (let i: number = 0; i < points.length; i++) {
            if (points[i as number].isEmpty || points[i as number].interior) {
                return false;
            }
        }
        return true;
    }

    private renderPacked(series: Series, isInverted: boolean, radius: number, maximumSize: number, minRadius: number,
                         points: Points[]): void {
        const fill: string = series.interior;
        const useMin: boolean = !(series.maxRadius === null || series.minRadius === null);
        // without a border a bubble is a zero length line drawn with a round cap, which keeps the path text very small.
        // Bubbles are grouped by radius (0.1 px steps) because the cap size is the stroke width of a path.
        const dots: boolean = !(series.border.width > 0);
        const groups: { [key: string]: { r: number, parts: string[], x: number, y: number } } = {};
        const parts: string[] = [];
        const arcs: { [key: string]: string } = {};
        const markers: { [key: string]: object } = {};
        for (let i: number = 0; i < points.length; i++) {
            const point: Points = points[i as number];
            if (!point.visible || !withInRange(points[i - 1], point, points[i + 1], series)) {
                point.symbolLocations = [];
                point.regions = [];
                continue;
            }
            let r: number = (useMin ? minRadius : 0) + radius * Math.abs(+point.size / maximumSize);
            r = r || minRadius;
            const loc: ChartLocation = getPoint(point.xValue, point.yValue, series.xAxis, series.yAxis, isInverted);
            point.symbolLocations = [loc];
            point.color = fill;
            point.regions = [new Rect(loc.x - r, loc.y - r, 2 * r, 2 * r)];
            const key: string = '' + (Math.round(r * 10) / 10);
            let marker: object = markers[key as string];
            if (marker === undefined) {
                marker = { border: series.border, fill: fill, height: 2 * r, visible: true, shape: 'Circle', width: 2 * r };
                markers[key as string] = marker;
                if (!dots) {
                    const rr: number = Math.round(r * 100) / 100;
                    arcs[key as string] = 'a' + rr + ' ' + rr + ' 0 1 0 ' + (2 * rr) + ' 0a' + rr + ' ' + rr + ' 0 1 0 ' + (-2 * rr) +
                        ' 0z';
                }
            }
            point.marker = marker as any;
            if (dots) {
                let group: { r: number, parts: string[], x: number, y: number } = groups[key as string];
                if (!group) {
                    group = { r: +key, parts: [], x: 0, y: 0 };
                    groups[key as string] = group;
                }
                const px: number = Math.round(loc.x * 10);
                const py: number = Math.round(loc.y * 10);
                group.parts.push('m' + (px - group.x) / 10 + ' ' + (py - group.y) / 10 + 'h0');
                group.x = px;
                group.y = py;
            } else {
                parts.push('M' + (Math.round((loc.x - r) * 10) / 10) + ' ' + (Math.round(loc.y * 10) / 10) + arcs[key as string]);
            }
        }
        const id: string = series.chart.element.id + '_Series_' + series.index;
        if (dots) {
            const keys: string[] = Object.keys(groups);
            for (let k: number = 0; k < keys.length; k++) {
                const group: { r: number, parts: string[], x: number, y: number } = groups[keys[k as number]];
                series.seriesElement.appendChild(series.chart.svgRenderer.drawPath({
                    id: k === 0 ? id : id + '_Group_' + k, fill: 'none', 'stroke-width': 2 * group.r, stroke: fill,
                    'stroke-linecap': 'round', opacity: series.opacity, d: 'M0 0' + group.parts.join('')
                } as unknown as PathOption));
            }
            return;
        }
        series.seriesElement.appendChild(series.chart.svgRenderer.drawPath({
            id: id, fill: fill, 'stroke-width': series.border.width,
            stroke: series.border.color, opacity: series.opacity, 'stroke-dasharray': series.border.dashArray, d: parts.join('')
        } as PathOption));
    }

    private template: BubbleTemplate = null;

    public renderPoint(series: Series, bubblePoint: Points, isInverted: boolean, radius: number,
                       maximumSize: number, minRadius: number, visiblePoints: Points[], pointUpdate?: boolean): void {
        let startLocation: ChartLocation = series.chart.redraw && bubblePoint.symbolLocations ? bubblePoint.symbolLocations[0] : null;
        bubblePoint.symbolLocations = [];
        bubblePoint.regions = [];
        let segmentRadius: number;
        if (bubblePoint.visible &&
            withInRange(visiblePoints[bubblePoint.index - 1], bubblePoint, visiblePoints[bubblePoint.index + 1], series)) {
            if ((series.maxRadius === null || series.minRadius === null)) {
                segmentRadius = radius * Math.abs(+bubblePoint.size / maximumSize);
            } else {
                segmentRadius = minRadius + radius * Math.abs(+bubblePoint.size / maximumSize);
            }

            segmentRadius = segmentRadius || minRadius;

            const argsData: IPointRenderEventArgs = {
                cancel: false, name: pointRender, series: series, point: bubblePoint,
                fill: series.setPointColor(bubblePoint, series.interior),
                border: series.setBorderColor(bubblePoint, { width: series.border.width, color: series.border.color }),
                height: 2 * segmentRadius, width: 2 * segmentRadius
            };
            series.chart.trigger(pointRender, argsData);
            if (!argsData.cancel) {
                bubblePoint.symbolLocations.push(getPoint(bubblePoint.xValue, bubblePoint.yValue, series.xAxis, series.yAxis, isInverted));
                bubblePoint.color = argsData.fill;
                const cache: BubbleTemplate = this.template;
                const location: ChartLocation = bubblePoint.symbolLocations[0];
                let element: Element;
                if (!series.chart.redraw && !pointUpdate && !series.chart.enableCanvas && cache &&
                    cache.fill === argsData.fill && cache.width === argsData.border.width &&
                    cache.stroke === argsData.border.color && cache.opacity === series.opacity &&
                    cache.dash === series.border.dashArray && cache.parent === series.seriesElement) {
                    // same style as the previous bubble: clone it and set only the attributes that differ per bubble
                    element = cache.element.cloneNode(false) as Element;
                    element.setAttribute('id', series.chart.element.id + '_Series_' + series.index + '_Point_' + bubblePoint.index);
                    element.setAttribute('rx', (argsData.width / 2) as unknown as string);
                    element.setAttribute('ry', (argsData.height / 2) as unknown as string);
                    element.setAttribute('cx', location.x as unknown as string);
                    element.setAttribute('cy', location.y as unknown as string);
                    series.seriesElement.appendChild(element);
                } else {
                    const shapeOption: PathOption = new PathOption(
                        series.chart.element.id + '_Series_' + series.index + '_Point_' + bubblePoint.index,
                        argsData.fill, argsData.border.width, argsData.border.color, series.opacity, series.border.dashArray
                    );
                    if (pointUpdate && getElement(shapeOption.id)) {
                        const markerElement: Element = getElement(shapeOption.id);
                        startLocation = {
                            x: +markerElement.getAttribute('cx'), y: +markerElement.getAttribute('cy')
                        };
                    }
                    element = drawSymbol(
                        location, 'Circle', new Size(argsData.width, argsData.height),
                        series.marker.imageUrl, shapeOption, bubblePoint.x.toString() + ':' + bubblePoint.yValue.toString(),
                        series.chart.svgRenderer, series.clipRect
                    );
                    appendChildElement(series.chart.enableCanvas, series.seriesElement, element, series.chart.redraw, true,  'cx', 'cy', startLocation, null, false, false, null, series.chart.duration, true);
                    this.template = (!series.chart.redraw && !pointUpdate && !series.chart.enableCanvas && element) ? {
                        element: element.cloneNode(false) as Element, fill: argsData.fill, width: argsData.border.width,
                        stroke: argsData.border.color, opacity: series.opacity, dash: series.border.dashArray,
                        parent: series.seriesElement
                    } : null;
                }
                bubblePoint.regions.push(
                    new Rect(
                        bubblePoint.symbolLocations[0].x - segmentRadius,
                        bubblePoint.symbolLocations[0].y - segmentRadius,
                        2 * segmentRadius, 2 * segmentRadius
                    )
                );
                bubblePoint.marker = {
                    border: argsData.border, fill: argsData.fill,
                    height: argsData.height, visible: true,
                    shape: 'Circle', width: argsData.width
                };
                if (series.chart.enableCanvas) {
                    series.chart.markerRender.render(series);
                }
                startLocation = series.chart.redraw && !startLocation ? bubblePoint.symbolLocations[0] : startLocation;
                if (series.chart.redraw) {
                    animateRedrawElement(element, series.chart.duration ? series.chart.duration : 300, startLocation, bubblePoint.symbolLocations[0], 'cx', 'cy');
                }
            } else {
                bubblePoint.marker = { visible: false };
            }
        }
    }
    public updateDirection(series: Series, point: number[], isInverted: boolean): void {
        const visiblePoints: Points[] = series.points;
        let radius: number;
        const value: number = Math.max(series.chart.initialClipRect.height, series.chart.initialClipRect.width);
        const percentChange: number = value / 100;
        let maxRadius: number = series.maxRadius * percentChange;
        let minRadius: number = series.minRadius * percentChange;
        let maximumSize: number = null;
        let maxValue: number = null;
        if ((series.maxRadius === null || series.minRadius === null)) {
            for (const value of series.chart.visibleSeries) {
                if (value.type === 'Bubble' && value.visible === true && (value.maxRadius === null || value.minRadius === null)) {
                    maximumSize = value.sizeMax > maximumSize ? value.sizeMax : maximumSize;
                }
            }
            maxValue = (value / 5) / 2;
            minRadius = maxRadius = 1;
            radius = maxValue * maxRadius;
        } else {
            maximumSize = series.sizeMax;
            radius = maxRadius - minRadius;
        }
        for (let i: number = 0; i < point.length; i++) {
            this.renderPoint(series, series.points[point[i as number]], isInverted, radius, maximumSize, minRadius, visiblePoints, true);
            if (series.marker.dataLabel.visible && series.chart.dataLabelModule) {
                series.chart.dataLabelModule.commonId = series.chart.element.id + '_Series_' + series.index + '_Point_';
                series.chart.dataLabelModule.renderDataLabel(series, series.points[point[i as number]],
                                                             null, series.marker.dataLabel);
            }
        }
    }


    /**
     * To destroy the Bubble.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        /**
         * Destroy method calling here.
         */
    }

    /**
     * Get module name.
     *
     * @returns {string} - Returns the module name.
     */
    protected getModuleName(): string {
        /**
         * Returns the module name of the series.
         */
        return 'BubbleSeries';
    }

    /**
     * Animates the series.
     *
     * @param  {Series} series - Defines the series to animate.
     * @returns {void}
     * @private
     */
    public doAnimation(series: Series): void {
        const duration: number = series.animation.duration;
        const delay: number = series.animation.delay;
        const rectElements: NodeList = series.seriesElement.childNodes;
        let count: number = 1;
        for (const bubblePoint of series.points) {
            if (!bubblePoint.symbolLocations.length) {
                continue;
            }
            markerAnimate(
                <HTMLElement>rectElements[count as number], delay, duration,
                series, bubblePoint.index, bubblePoint.symbolLocations[0], false
            );
            count++;
        }
    }

}
