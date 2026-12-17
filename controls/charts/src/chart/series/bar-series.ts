import { withInRange } from '../../common/utils/helper';
import { Rect } from '@syncfusion/ej2-svg-base';
import { DoubleRange } from '../utils/double-range';
import { isNullOrUndefined, initializeTelemetryFeature } from '@syncfusion/ej2-base';
import { Points, Series } from './chart-series';
import { ColumnBase } from './column-base';
import { IPointRenderEventArgs } from '../../chart/model/chart-interface';
import { CylinderSeriesOption } from './column-series';

/**
 * The `BarSeries` module is used to render the bar series.
 */
export class BarSeries extends ColumnBase {

    public rect: Rect;
    private minPixelSize: boolean = false;
    public sideBySideInfo: DoubleRange[] = [];

    /**
     * Render Bar series.
     *
     * @param {Series} series - Defines the series.
     * @returns {void}
     * @private
     */
    public render(series: Series): void {
        initializeTelemetryFeature('BarSeries', 'Charts');
        const origin: number = Math.max(series.yAxis.visibleRange.min, 0);
        this.sideBySideInfo[series.index] = this.getSideBySideInfo(series);
        const allPoints: Points[] = series.points as Points[];
        const len: number = allPoints.length;
        // PERF: 50k+ points with far more points than pixels along the category axis - skip points sharing a pixel
        // with the last drawn one, and draw the remaining bars at least 1px thick so they stay visible.
        const inverted: boolean = series.chart.requireInvertedAxis;
        const size: number = series.clipRect ? (inverted ? series.clipRect.height : series.clipRect.width) : 0;
        if (len > 50000 && series.columnFacet !== 'Cylinder' && size > 0 && len > size * 2) {
            const xTolerance: number = Math.abs(series.xAxis.visibleRange.delta / size);
            this.minPixelSize = true;
            this.renderDensePoints(allPoints, xTolerance, (point: Points): number => point.yValue,
                                   (point: Points): void => this.renderPoint(series, point, this.sideBySideInfo[series.index], origin),
                                   series.xAxis.visibleRange.min);
            this.minPixelSize = false;
        } else {
            for (const pointBar of allPoints) {
                this.renderPoint(series, pointBar, this.sideBySideInfo[series.index], origin);
            }
        }
        this.renderMarker(series);
    }

    public renderPoint(series: Series, pointBar: Points, sideBySideInfo: DoubleRange, origin: number): void {
        pointBar.symbolLocations = [];
        pointBar.regions = [];
        if (pointBar.visible && withInRange(series.points[pointBar.index - 1], pointBar, series.points[pointBar.index + 1], series)) {
            const pointInfo: DoubleRange = this.getPointSideBySideInfo(series, pointBar, sideBySideInfo);
            this.rect = this.getRectangle((this.denseX === null ? pointBar.xValue : this.denseX) + pointInfo.start, pointBar.yValue,
                                          (this.denseX === null ? pointBar.xValue : this.denseX) + pointInfo.end, origin, series);
            if (series.columnWidthInPixel) {
                const widthInPixel: number = series.columnWidthInPixel;
                const halfWidth: number = widthInPixel ? (widthInPixel / 2) : 0;
                const rectCount: number = isNullOrUndefined(series.rectCount) ? 0 : series.rectCount;
                const position: number = isNullOrUndefined(series.position) ? 0 : series.position;
                const sideBySideEnabled: number = series.chart.enableSideBySidePlacement ? 0 : halfWidth;
                this.rect.height = widthInPixel;
                this.rect.y = this.rect.y - ((halfWidth * rectCount) - (widthInPixel * (rectCount - position - 1))) + (sideBySideEnabled) -
                    this.getPointSlotOffset(series, pointBar);
            }
            if (this.minPixelSize) {
                if (series.chart.requireInvertedAxis && this.rect.height < 1) {
                    this.rect.y = Math.round(this.rect.y + this.rect.height / 2 - 0.5);
                    this.rect.height = 1;
                } else if (!series.chart.requireInvertedAxis && this.rect.width < 1) {
                    this.rect.x = Math.round(this.rect.x + this.rect.width / 2 - 0.5);
                    this.rect.width = 1;
                }
            }
            const argsData: IPointRenderEventArgs = this.triggerEvent(series, pointBar, series.interior,
                                                                      { width: series.border.width, color: series.border.color });
            if (!argsData.cancel) {
                this.updateSymbolLocation(pointBar, this.rect, series);
                this.drawRectangle(series, pointBar, this.rect, argsData);
                if (series.columnFacet === 'Cylinder') {
                    const cylinderSeriesOption: CylinderSeriesOption = {
                        'isColumn': false,
                        'stacking': false,
                        'isLastSeries': true
                    };
                    this.drawCylinder(this.options, this.element, cylinderSeriesOption, this.rect, series);
                }
            }
        }
    }

    public updateDirection(series: Series, point: number[]): void {
        const origin: number = Math.max(series.yAxis.visibleRange.min, 0);
        for (let i: number = 0; i < point.length; i++) {
            this.renderPoint(series, series.points[point[i as number]], this.sideBySideInfo[series.index], origin);
            if (series.marker && series.marker.visible) {
                series.chart.markerRender.renderMarker(series, series.points[point[i as number]],
                                                       series.points[point[i as number]].symbolLocations[0], null, true);
            }
            if (series.marker.dataLabel.visible && series.chart.dataLabelModule) {
                series.chart.dataLabelModule.commonId = series.chart.element.id + '_Series_' + series.index + '_Point_';
                series.chart.dataLabelModule.renderDataLabel(series, series.points[point[i as number]],
                                                             null, series.marker.dataLabel);
            }
        }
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
     * To destroy the bar series.
     *
     * @returns {void}
     * @private
     */
    protected destroy(): void {
        /**
         * Destroy method performed here.
         */
    }

    /**
     * Get module name.
     *
     * @returns {string} - Returns the module name.
     */
    protected getModuleName(): string {
        return 'BarSeries';
    }
}
