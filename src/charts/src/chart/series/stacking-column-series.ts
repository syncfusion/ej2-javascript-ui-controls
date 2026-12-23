import { StackValues, withInRange, getVisiblePoints } from '../../common/utils/helper';
import { Rect } from '@syncfusion/ej2-svg-base';
import { DoubleRange } from '../utils/double-range';
import { Series, Points } from './chart-series';
import { ColumnBase } from './column-base';
import { IPointRenderEventArgs } from '../../chart/model/chart-interface';
import { CylinderSeriesOption } from './column-series';
import { isNullOrUndefined } from '@syncfusion/ej2-base';

/**
 * The `StackingColumnSeries` module is used to render the stacking column series.
 */
export class StackingColumnSeries extends ColumnBase {
    public sideBySideInfo: DoubleRange[] = [];
    /**
     * Render the Stacking column series.
     *
     * @returns {void}
     * @private
     */
    public rect: Rect;
    private minPixelSize: boolean = false;
    public render(series: Series): void {
        series.isRectSeries = true;
        this.sideBySideInfo[series.index] = this.getSideBySideInfo(series);
        const stackedValue: StackValues = series.stackedValues;
        const visiblePoints: Points[] = getVisiblePoints(series, series.points.length > 50000);
        const len: number = visiblePoints.length;
        // PERF: 50k+ points with far more points than pixels - skip points sharing a pixel with the last drawn one
        // and draw the remaining columns at least 1px wide so they stay visible.
        const size: number = series.clipRect ? (series.chart.requireInvertedAxis ? series.clipRect.height : series.clipRect.width) : 0;
        if (len > 50000 && series.columnFacet !== 'Cylinder' && size > 0 && len > size * 2) {
            const xTolerance: number = Math.abs(series.xAxis.visibleRange.delta / size);
            this.minPixelSize = true;
            this.renderDensePoints(visiblePoints, xTolerance, (point: Points): number => stackedValue.endValues[point.index],
                                   (point: Points): void => this.renderPoint(series, point, this.sideBySideInfo[series.index],
                                                                             stackedValue, visiblePoints),
                                   series.xAxis.visibleRange.min);
            this.minPixelSize = false;
        } else {
            for (const point of visiblePoints) {
                this.renderPoint(series, point, this.sideBySideInfo[series.index], stackedValue, visiblePoints);
            }
        }
        if (series.visible) {
            this.renderMarker(series);
        }
    }

    public renderPoint(series: Series, point: Points, sideBySideInfo: DoubleRange,
                       stackedValue: StackValues, visiblePoints: Points[]): void {
        point.symbolLocations = [];
        point.regions = [];
        if (point.visible && withInRange(visiblePoints[point.index - 1], point, visiblePoints[point.index + 1], series)) {
            let index: number;
            let startvalue: number;
            if (!series.visible && series.isLegendClicked) {
                for (let i: number = series.index; i >= 0; i--) {
                    if (series.chart.visibleSeries[i as number].visible) {
                        index = series.chart.visibleSeries[i as number].index;
                        break;
                    }
                }
                const currentSeries: Series = series.chart.visibleSeries[index as number];
                const isStackSeries: boolean = currentSeries ?
                    currentSeries.type.toString().indexOf('StackingColumn') !== -1 ||
                    currentSeries.type.toString().indexOf('StackingBar') !== -1 : false;
                startvalue = series.index > 0 && index !== undefined && isStackSeries ?
                    currentSeries.stackedValues.endValues[point.index] :
                    series.stackedValues.startValues[point.index];
            }
            const pointInfo: DoubleRange = this.getPointSideBySideInfo(series, point, sideBySideInfo);
            const xBase: number = this.denseX === null ? point.xValue : this.denseX;
            this.rect = this.getRectangle(xBase + pointInfo.start, (!series.visible && series.isLegendClicked) ? startvalue :
                stackedValue.endValues[point.index], xBase + pointInfo.end, (!series.visible && series.isLegendClicked) ?
                startvalue : stackedValue.startValues[point.index], series);
            if (series.chart.isTransposed && series.columnWidthInPixel) {
                this.rect.height = series.columnWidthInPixel ? series.columnWidthInPixel : this.rect.width;
                this.rect.y -= series.columnWidthInPixel / 2;
            }
            else {
                this.rect.width = series.columnWidthInPixel ? series.columnWidthInPixel : this.rect.width;
            }
            this.rect.x = series.columnWidthInPixel ? series.chart.isTransposed ? this.rect.x : this.rect.x -
                (((series.columnWidthInPixel / 2) * (isNullOrUndefined(series.rectCount) ? 0 : series.rectCount)) -
                (series.columnWidthInPixel * (isNullOrUndefined(series.position) ? 0 : series.position))) -
                (series.chart.enableSideBySidePlacement ? 0 : (series.columnWidthInPixel / 2)) : this.rect.x;
            if (this.minPixelSize && this.rect.width < 1) {
                this.rect.x = Math.round(this.rect.x + this.rect.width / 2 - 0.5);
                this.rect.width = 1;
            }
            const argsData: IPointRenderEventArgs = this.triggerEvent(series, point, series.interior, { width: series.visible ?
                series.border.width : 0, color: series.visible ? series.border.color : '' });
            if (!argsData.cancel) {
                this.drawRectangle(series, point, this.rect, argsData);
                this.updateSymbolLocation(point, this.rect, series);
                if (series.columnFacet === 'Cylinder') {
                    const cylinderSeriesOption: CylinderSeriesOption = {
                        'isColumn': true,
                        'stacking': series.type === 'StackingColumn100',
                        'isLastSeries': true
                    };
                    this.drawCylinder(this.options, this.element, cylinderSeriesOption, this.rect, series);
                }
            }
        }
    }

    public updateDirection(series: Series, point: number[]): void {
        const seriesCollection: Series[] = [];
        for (let i: number = 0; i < series.xAxis.series.length; i++) {
            const stackSeries: Series = series.xAxis.series[i as number];
            if (stackSeries.stackingGroup === series.stackingGroup) {
                seriesCollection.push(stackSeries);
            }
        }
        for (let j: number = 0; j < seriesCollection.length; j++) {
            const visiblePoints: Points[] = getVisiblePoints(seriesCollection[j as number]);
            for (let i: number = 0; i < point.length; i++) {
                this.renderPoint(seriesCollection[j as number], seriesCollection[j as number].points[point[i as number]],
                                 this.sideBySideInfo[series.index], seriesCollection[j as number].stackedValues, visiblePoints);
                if (series.marker && series.marker.visible) {
                    seriesCollection[j as number].chart.markerRender.renderMarker(
                        seriesCollection[j as number], seriesCollection[j as number].points[point[i as number]],
                        seriesCollection[j as number].points[point[i as number]].symbolLocations[0], null, true);
                }
                if (seriesCollection[j as number].marker.dataLabel.visible && seriesCollection[j as number].chart.dataLabelModule) {
                    seriesCollection[j as number].chart.dataLabelModule.commonId = seriesCollection[j as number].chart.element.id + '_Series_' + seriesCollection[j as number].index + '_Point_';
                    seriesCollection[j as number].chart.dataLabelModule.renderDataLabel(
                        seriesCollection[j as number], seriesCollection[j as number].points[point[i as number]],
                        null, seriesCollection[j as number].marker.dataLabel);
                }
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
     * To destroy the stacking column.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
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
        return 'StackingColumnSeries';
    }
}
