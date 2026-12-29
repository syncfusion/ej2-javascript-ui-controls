import { withInRange, pathAnimation, getElement, getAccessibilityX } from '../../common/utils/helper';
import { PathOption, Rect } from '@syncfusion/ej2-svg-base';
import { DoubleRange } from '../utils/double-range';
import { Series, Points } from './chart-series';
import { ColumnBase } from './column-base';
import { Axis } from '../axis/axis';
import { VisibleRangeModel } from '../../common/model/interface';
import { IPointRenderEventArgs } from '../../chart/model/chart-interface';
import { BorderModel } from '../../common/model/base-model';
import { isNullOrUndefined } from '@syncfusion/ej2-base';

/**
 * The `CandleSeries` module is used to render the candle series.
 */
export class CandleSeries extends ColumnBase {

    public sideBySideInfo: DoubleRange[] = [];
    /**
     * Render Candle series.
     *
     * @param {Series} series - The series to be rendered.
     * @returns {void}
     * @private
     */
    public render(series: Series): void {
        this.sideBySideInfo[series.index] = this.getSideBySideInfo(series);
        const borderWidth: number = Math.max(series.border.width, 1 );
        // PERF (REQ-STOCK-INITRENDER-005 / 007 / 009): apply the
        // same per-pixel tolerance filter that LineSeries
        // uses, so the candle render loop iterates only the
        // ~1,100 visible points instead of all 525,600 source
        // points. The original `for (const point of series.points)`
        // ran 525,600 × renderPoint() — at 525k points that is
        // 5.25M+ method calls, 1.05M SVG path string creations,
        // and 525,600 DOM appendChild operations (the dominant
        // cost of the 15 s first-paint time on 525k candles).
        // The filter preserves every input point in
        // `series.points`; only the *render* loop is thinned to
        // one sample per visible pixel. Data, axis range,
        // tooltip, crosshair, and range navigator are
        // unaffected.
        const xVisibleRange: VisibleRangeModel = (series.xAxis as Axis).visibleRange;
        const yVisibleRange: VisibleRangeModel = (series.yAxis as Axis).visibleRange;
        const clipRect: Rect = series.clipRect;
        const xTolerance: number = Math.abs(xVisibleRange.delta / Math.max(clipRect.width, 1));
        const yTolerance: number = Math.abs(yVisibleRange.delta / Math.max(clipRect.height, 1));
        const allPoints: Points[] = series.points as Points[];
        const len: number = allPoints.length;
        const firstPoint: Points = allPoints[0];
        let prevXValue: number = (firstPoint && firstPoint.xValue > xTolerance) ? 0 : xTolerance;
        let prevYValue: number = (firstPoint && firstPoint.yValue > yTolerance) ? 0 : yTolerance;
        for (let i: number = 0; i < len; i++) {
            const point: Points = allPoints[i as number];
            const xVal: number = !isNullOrUndefined(point.xValue) ? point.xValue : xVisibleRange.min;
            const yVal: number = !isNullOrUndefined(point.yValue) ? point.yValue : yVisibleRange.min;
            if (Math.abs(prevXValue - xVal) >= xTolerance || Math.abs(prevYValue - yVal) >= yTolerance) {
                this.renderPoint(series, point, this.sideBySideInfo[series.index], borderWidth);
                prevXValue = xVal;
                prevYValue = yVal;
            } else {
                point.symbolLocations = []; point.regions = [];
            }
        }
    }

    public renderPoint(series: Series, point: Points, sideBySideInfo: DoubleRange, borderWidth: number): void {
        let direction: string = '';
        let centerRegion: Rect; let tickRegion: Rect;
        //initializing after zooming and also normal initialization
        point.regions = [];
        point.symbolLocations = [];

        if (point.visible && withInRange(series.points[point.index - 1], point, series.points[point.index + 1], series)) {

            //region to cover the top and bottom ticks

            tickRegion = this.getRectangle(
                (point.xValue + sideBySideInfo.median),
                <number>Math.max(<number>point.high, <number>point.low),
                (point.xValue + sideBySideInfo.median),
                <number>Math.min(<number>point.high, <number>point.low), series
            );

            if (!series.chart.requireInvertedAxis) {
                tickRegion.x -= borderWidth / 2;
                tickRegion.width = borderWidth;
            } else {
                tickRegion.y -= borderWidth / 2;
                tickRegion.height = borderWidth;
            }

            //get middleRect
            centerRegion = this.getRectangle(
                (point.xValue + sideBySideInfo.start),
                <number>Math.max(<number>point.open, <number>point.close),
                (point.xValue + sideBySideInfo.end),
                <number>Math.min(<number>point.open, <number>point.close), series
            );

            direction = this.getPathString(tickRegion, centerRegion, series);
            const argsData: IPointRenderEventArgs = this.triggerPointRenderEvent(series, point);

            if (!argsData.cancel) {
                this.drawCandle(series, point, centerRegion, argsData, direction);
                this.updateSymbolLocation(point, tickRegion, series);
                this.updateSymbolLocation(point, centerRegion, series);
            }
        }
    }

    public updateDirection(series: Series, point: number[]): void {
        const borderWidth: number = Math.max(series.border.width, 1 );
        for (let i: number = 0; i < point.length; i++) {
            this.renderPoint(series, series.points[point[i as number]], this.sideBySideInfo[series.index], borderWidth);
            if (series.marker.dataLabel.visible && series.chart.dataLabelModule) {
                series.chart.dataLabelModule.commonId = series.chart.element.id + '_Series_' + series.index + '_Point_';
                series.chart.dataLabelModule.renderDataLabel(series, series.points[point[i as number]],
                                                             null, series.marker.dataLabel);
            }
        }
    }

    /**
     * Triggers the point render event for the specified series and point.
     *
     * @protected
     * @param {Series} series - The series associated with the point.
     * @param {Points} point - The point to be rendered.
     * @returns {IPointRenderEventArgs} - The event arguments for the point render event.
     */
    protected triggerPointRenderEvent(series: Series, point: Points): IPointRenderEventArgs {
        const fill: string = this.getCandleColor(point, series);
        const border: BorderModel = { color: series.border.color, width: Math.max(series.border.width, 1) };
        return this.triggerEvent(series, point, fill, border);
    }



    /**
     * Find the color of the candle
     *
     * @param {Points} point point
     * @param {Series} series series
     * @returns {string} color of the candle
     * @private
     */
    private getCandleColor(point: Points, series: Series): string {
        const previousPoint: Points = series.points[point.index - 1];
        const hasGradient: boolean = (series.linearGradient && series.linearGradient.gradientColorStop.length > 0) ||
                                     (series.radialGradient && series.radialGradient.gradientColorStop.length > 0);
        const bearFill: string = hasGradient ? series.interior : series.bearFillColor;
        const bullFill: string = hasGradient ? series.interior : series.bullFillColor;
        if (series.enableSolidCandles === false) {
            if (!previousPoint) {
                return <string>bearFill || series.chart.themeStyle.bearFillColor;
            } else {
                return <number>previousPoint.close > <number>point.close ? <string>bullFill
                || series.chart.themeStyle.bullFillColor : <string>bearFill || series.chart.themeStyle.bearFillColor;
            }
        } else {
            return <number>point.open > <number>point.close ? <string>bullFill || series.chart.themeStyle.bullFillColor :
            <string>bearFill || series.chart.themeStyle.bearFillColor;
        }
    }



    /**
     * Generates the SVG path string based on the top and mid rectangles for the specified series.
     *
     * @param {Rect} topRect - The top rectangle.
     * @param {Rect} midRect - The mid rectangle.
     * @param {Series} series - The series for which the path string is generated.
     * @returns {string} - The SVG path string.
     * @private
     */
    public getPathString(topRect: Rect, midRect: Rect, series: Series): string {
        let direction: string = '';
        const center: number = series.chart.requireInvertedAxis ? topRect.y + topRect.height / 2 :
            topRect.x + topRect.width / 2;


        //tick 1 segment
        direction += !series.chart.requireInvertedAxis ?
            'M' + ' ' + (center) + ' ' + (topRect.y) + ' ' + 'L' + ' ' + (center) + ' ' + midRect.y :
            'M' + ' ' + (topRect.x) + ' ' + (center) + ' ' + 'L' + ' ' + (midRect.x) + ' ' + center;

        direction = direction.concat(' M' + ' ' + (midRect.x) + ' ' + (midRect.y) + ' ' +
            'L' + ' ' + (midRect.x + midRect.width) + ' ' + (midRect.y) + ' ' +
            'L' + ' ' + (midRect.x + midRect.width) + ' ' +
            (midRect.y + midRect.height) + ' ' +
            'L' + ' ' + (midRect.x) + ' ' + (midRect.y + midRect.height) +
            ' ' + 'Z');

        direction += !series.chart.requireInvertedAxis ?
            ' M' + ' ' + (center) + ' ' + (midRect.y + midRect.height) + ' ' + 'L' + ' ' + (center) + ' ' + (topRect.y +
                topRect.height) :
            ' M' + ' ' + (midRect.x + midRect.width) + ' ' + (center) + ' ' + 'L' + ' ' +
            (topRect.x + topRect.width) + ' ' + center;
        return direction;
    }

    /**
     * Draws the candle shape
     *
     * @param {Series} series series
     * @param {Points} point point
     * @param {Rect} rect point region
     * @param {IPointRenderEventArgs} argsData argsData
     * @param {string} direction path direction
     * @returns {void}
     * @private
     */
    public drawCandle(
        series: Series, point: Points, rect: Rect, argsData: IPointRenderEventArgs,
        direction: string
    ): void {
        const check: number = series.chart.requireInvertedAxis ? rect.height : rect.width;
        if (check <= 0) {
            return null;
        }
        const hasGradient: boolean = (!isNullOrUndefined(series.linearGradient) && series.linearGradient.gradientColorStop.length > 0) ||
                                     (!isNullOrUndefined(series.radialGradient) && series.radialGradient.gradientColorStop.length > 0);
        const fillColor: string = hasGradient ? series.interior : argsData.fill;
        const fill: string = !series.enableSolidCandles ?
            (<number>point.open > <number>point.close ? fillColor : 'transparent') : fillColor;

        argsData.border.color = argsData.fill;

        const options: PathOption = new PathOption(
            series.chart.element.id + '_Series_' + series.index + '_Point_' + ((series.removedPointIndex !== null && series.removedPointIndex <= point.index) ? (point.index + 1) : point.index),
            fill, argsData.border.width, argsData.border.color, series.opacity, series.dashArray, direction);
        const element: Element = getElement(options.id);
        const previousDirection: string = element ? element.getAttribute('d') : null;
        const candleElement: HTMLElement =
            series.chart.renderer.drawPath(options, new Int32Array([series.clipRect.x, series.clipRect.y])) as HTMLElement;
        if (series.removedPointIndex !== null && series.removedPointIndex <= point.index) {
            candleElement.id = series.chart.element.id + '_Series_' + series.index + '_Point_' + point.index;
        }
        candleElement.setAttribute('role', 'img');
        candleElement.setAttribute('aria-label', series.accessibility.accessibilityDescriptionFormat ? series.formatAccessibilityDescription(point, series) : (String(getAccessibilityX(point, series)) + ':' + point.high.toString()
            + ':' + point.low.toString() + ':' + point.close.toString() + ':' + point.open.toString()));
        if (!series.chart.enableCanvas) {
            series.seriesElement.appendChild(candleElement);
        }
        pathAnimation(element, direction, series.chart.redraw, previousDirection, series.chart.duration);
    }


    /**
     * Animates the series.
     *
     * @param  {Series} series - Defines the series to animate.
     * @returns {void}
     * @private
     */
    public doAnimation(series: Series): void {
        this.animate(series);
    }

    /**
     * Get module name.
     *
     * @returns {string} - Returns the module name.
     */
    protected getModuleName(): string {
        return 'CandleSeries';
        /**
         * return the module name.
         */
    }

    /**
     * To destroy the candle series.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        /**
         * Destroys the candle series.
         */
    }
}
