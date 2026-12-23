import { Chart } from '../chart';
import { withInBounds, isNullXShown, PointData, getValueXByPoint, getValueYByPoint, AccPointData, sort, Point3D, valueToCoefficient, valueToPolarCoefficient, isPointInBreak } from '../../common/utils/helper';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { Rect } from '@syncfusion/ej2-svg-base';
import { Series, Points } from '../series/chart-series';
import { Tooltip } from '../user-interaction/tooltip';
import { Crosshair  } from '../user-interaction/crosshair';
import { VisibleRangeModel } from '../../common/model/interface';

/**
 * The `ChartData` class is used to retrieve data on mouse move events in a chart.
 *
 * @private
 */
export class ChartData {
    /** @private */
    public chart: Chart;
    public lierIndex: number;
    /** @private */
    public currentPoints: PointData[] | AccPointData[] | Point3D[] = [];
    /** @private */
    public previousPoints: PointData[] | AccPointData[] | Point3D[] = [];
    public insideRegion: boolean = false;
    public commonXvalues: number[] = [];
    private mergeSeries: Series[] = [];
    private mergeStamp: number[] = [];
    private mergeXData: number[][] = [];

    /**
     * Constructor for the data.
     *
     * @private
     */

    constructor(chart: Chart) {
        this.chart = chart;
        this.lierIndex = 0;
    }
    /**
     * Method to get the Data.
     *
     * @private
     */

    public getData(): PointData {
        const chart: Chart = this.chart;
        let point: Points = null;
        let series: Series = null;
        let width: number; let height: number;
        let mouseX: number; let mouseY: number;
        for (let len: number = chart.visibleSeries.length, i: number = len - 1; i >= 0; i--) {
            series = chart.visibleSeries[i as number];
            width = (series.type === 'Scatter' || series.drawType === 'Scatter' || (series.marker.visible))
                ? (series.marker.height + 5) / 2 : 0;
            height = (series.type === 'Scatter' || series.drawType === 'Scatter' || (series.marker.visible))
                ? (series.marker.width + 5) / 2 : 0;
            mouseX = chart.mouseX; mouseY = chart.mouseY;
            if (series.dragSettings.enable && series.isRectSeries) {
                if (!(series.type === 'Bar' && chart.isTransposed) && (chart.isTransposed || series.type === 'Bar')) {
                    const markerWidth: number = series.marker.width / 2;
                    mouseX = series.yAxis.isAxisInverse ? mouseX + markerWidth : mouseX - markerWidth;
                } else {
                    const markerHeight: number = series.marker.height / 2;
                    mouseY = series.yAxis.isAxisInverse ? mouseY - markerHeight : mouseY + markerHeight;
                }
            }
            if (series.visible && series.isBoosted && chart.boostModule) {
                if (withInBounds(mouseX, mouseY, series.clipRect, width, height)) {
                    const boosted: PointData = chart.boostModule.hitTest(series, mouseX, mouseY);
                    if (boosted) {
                        return boosted;
                    }
                }
                continue;
            }
            if (series.visible && withInBounds(mouseX, mouseY, series.clipRect, width, height)) {
                point = this.getRectPoint(series, series.clipRect, mouseX, mouseY);
            }
            if (point && isPointInBreak(point, series, !series.isRectSeries)) {
                point = null;
            }
            if (point) {
                if (series.isRectSeries && isNullXShown(series)) {
                    const markerHit: PointData = this.getNonRectHit(i);
                    if (markerHit) {
                        return markerHit;
                    }
                }
                return new PointData(point, series);
            }
        }
        return new PointData(point, series);
    }

    /**
     * Null-X columns share one category and can cover the line markers drawn behind them,
     * so a marker under the mouse takes priority over the column.
     *
     * @param {number} columnIndex - The index of the column series that was hit.
     * @returns {PointData} - The hit point of a non-rect series, or null.
     */
    private getNonRectHit(columnIndex: number): PointData {
        const chart: Chart = this.chart;
        for (let j: number = columnIndex - 1; j >= 0; j--) {
            const other: Series = chart.visibleSeries[j as number];
            if (other.visible && !other.isRectSeries && other.marker.visible &&
                withInBounds(chart.mouseX, chart.mouseY, other.clipRect, (other.marker.width + 5) / 2, (other.marker.height + 5) / 2)) {
                const hit: Points = this.getRectPoint(other, other.clipRect, chart.mouseX, chart.mouseY);
                if (hit) {
                    return new PointData(hit, other);
                }
            }
        }
        return null;
    }

    public isSelected(chart : Chart) : boolean {
        return ((chart.selectionMode.indexOf('Drag') > -1 || chart.selectionMode.indexOf('Lasso') > -1 ) && chart.selectionModule &&
                chart.selectionModule.rectPoints !== null);
    }

    private getRectPoint(series: Series, rect: Rect, x: number, y: number): Points {
        const chart: Chart = this.chart;
        let fromCenterX: number; let fromCenterY: number;
        let clickAngle: number; let arcAngle: number = 0;
        let startAngle: number; let endAngle: number;
        let distanceFromCenter: number;
        if (chart.isScrolling) {
            return null;
        }
        for (const point of series.points) {
            if (!point.regionData) {
                if (!point.regions || !point.regions.length) {
                    continue;
                }
            }
            if (point.regionData && this.chart.chartAreaType === 'PolarRadar' && series.drawType.indexOf('Column') > -1) {
                fromCenterX = x - (series.clipRect.width / 2 + series.clipRect.x);
                fromCenterY = y - (series.clipRect.height / 2 + series.clipRect.y);
                arcAngle = 2 * Math.PI * (point.regionData.currentXPosition < 0 ? 1 + point.regionData.currentXPosition
                    : point.regionData.currentXPosition);
                clickAngle = (Math.atan2(fromCenterY, fromCenterX) + 0.5 * Math.PI - arcAngle) % (2 * Math.PI);
                clickAngle = clickAngle < 0 ? 2 * Math.PI + clickAngle : clickAngle;
                clickAngle = clickAngle + 2 * Math.PI * series.chart.primaryXAxis.startAngle;
                startAngle = point.regionData.startAngle;
                startAngle -= arcAngle;
                startAngle = startAngle < 0 ? 2 * Math.PI + startAngle : startAngle;
                endAngle = point.regionData.endAngle;
                endAngle -= arcAngle;
                endAngle = endAngle < 0 ? 2 * Math.PI + endAngle : endAngle;
                distanceFromCenter = Math.sqrt(Math.pow(Math.abs(fromCenterX), 2) + Math.pow(Math.abs(fromCenterY), 2));
                if (clickAngle >= startAngle && clickAngle <= endAngle &&
                    (((distanceFromCenter >= point.regionData.innerRadius && distanceFromCenter <= point.regionData.radius) ||
                        (distanceFromCenter <= point.regionData.innerRadius && distanceFromCenter >= point.regionData.radius))
                        && distanceFromCenter <= series.chart.radius)) {
                    return point;
                }
            }
            if ((series.dragSettings.enable && series.isRectSeries) || (series.isRectSeries && (series.marker.visible || this.chart.tooltip.enable) && this.chart.chartAreaType !== 'PolarRadar')) {
                if (this.isPointInThresholdRegion(x, y, point, rect, series)) {
                    this.insideRegion = true;
                    return point;
                }
            }
            if (!this.insideRegion && this.checkRegionContainsPoint(point.regions, rect, x, y)) {
                return point;
            } else if (this.insideRegion && this.checkRegionContainsPoint(point.regions, rect, x, y)) {
                return point;
            }
        }
        return null;
    }

    /**
     * Checks if the given point is contained within any of the regions defined by the array of rectangles.
     *
     * @param {Rect[]} regionRect - The array of rectangles defining the regions.
     * @param {Rect} rect - The rectangle to check against the regions.
     * @param {number} x - The x-coordinate of the point.
     * @param {number} y - The y-coordinate of the point.
     * @returns {boolean} - True if the point is contained within any of the regions, otherwise false.
     */
    private checkRegionContainsPoint(regionRect: Rect[], rect: Rect, x: number, y: number): boolean {
        const offsetX: number = this.chart.chartAreaType === 'Cartesian' ? rect.x : 0;
        const offsetY: number = this.chart.chartAreaType === 'Cartesian' ? rect.y : 0;
        let left: number; let top: number; let region: Rect;
        for (let index: number = 0; index < regionRect.length; index++) {
            region = regionRect[index as number];
            this.lierIndex = index;
            left = offsetX + region.x;
            top = offsetY + region.y;
            if (x >= left && x <= left + region.width && y >= top && y <= top + region.height) {
                return true;
            }
        }
        return false;
    }
    /**
     * Checks if the given point is within the threshold region of a data point.
     *
     * @param {number} x - The x-coordinate of the point to check.
     * @param {number} y - The y-coordinate of the point to check.
     * @param {Points} point - The data point.
     * @param {Rect} rect - The rectangle representing the threshold region.
     * @param {Series} series - The series to which the data point belongs.
     * @returns {boolean} - True if the point is within the threshold region, otherwise false.
     */
    private isPointInThresholdRegion(x: number, y: number, point: Points, rect: Rect, series: Series): boolean {
        const isBar: boolean = series.type === 'Bar';
        const isInversed: boolean = series.yAxis.isAxisInverse;
        const isTransposed: boolean = series.chart.isTransposed;
        const heightValue: number = 10; let yValue: number = 0;
        let xValue: number = 0;
        let width: number;
        let height: number = width = 2 * heightValue;
        if (isInversed && isTransposed) {
            if (isBar) {
                yValue = point.regions[0].height - heightValue;
                width = point.regions[0].width;
            } else {
                xValue = -heightValue;
                height = point.regions[0].height;
            }
        } else if (isInversed || point.yValue < 0) {
            if (isBar) {
                xValue = -heightValue;
                height = point.regions[0].height;
            } else {
                yValue = point.regions[0].height - heightValue;
                width = point.regions[0].width;
            }
        } else if (isTransposed) {
            if (isBar) {
                yValue = -heightValue;
                width = point.regions[0].width;
            } else {
                xValue = point.regions[0].width - heightValue;
                height = point.regions[0].height;
            }
        } else {
            if (isBar) {
                xValue = point.regions[0].width - heightValue;
                height = point.regions[0].height;
            } else {
                yValue = -heightValue;
                width = point.regions[0].width;
            }
        }
        const offsetX: number = this.chart.chartAreaType === 'Cartesian' ? rect.x : 0;
        const offsetY: number = this.chart.chartAreaType === 'Cartesian' ? rect.y : 0;
        let left: number; let top: number;
        for (let index: number = 0; index < point.regions.length; index++) {
            left = offsetX + point.regions[index as number].x + xValue;
            top = offsetY + point.regions[index as number].y + yValue;
            if (x >= left && x <= left + width && y >= top && y <= top + height) {
                return true;
            }
        }
        return false;
    }
    /**
     * Gets the index of the closest data point to the given value in the series.
     *
     * @param {Series} series - The series.
     * @param {number} value - The value to which the closest data point is sought.
     * @param {number[]} [xvalues] - The x-values of the data points.
     * @returns {number} - The index of the closest data point.
     * @private
     */
    public getClosest(series: Series, value: number, xvalues?: number[]): number {
        let closest: number; let data: number;
        const xData: number[] = xvalues ? xvalues : series.xData;
        const xLength: number = xData.length;
        let leftSideNearest: number = 0.5;
        let rightSideNearest: number = 0.5;
        if (series.xAxis.valueType === 'DateTime' && series.points.length === 1) {
            leftSideNearest = series.xAxis.visibleRange.min;
            rightSideNearest = series.xAxis.visibleRange.max;
            for (let index: number = 0; index < series.chart.visibleSeries.length; index++) {
                const visibleSeries: Series = series.chart.visibleSeries[index as number];
                if (visibleSeries.xMin >= leftSideNearest && visibleSeries.xMin < series.xMin) {
                    leftSideNearest = visibleSeries.xMin + 0.1;
                }
                if (visibleSeries.xMax <= rightSideNearest && visibleSeries.xMax > series.xMax) {
                    rightSideNearest = visibleSeries.xMax - 0.1;
                }
                if (visibleSeries.visible && visibleSeries.points.length > 1) {
                    if (visibleSeries.xMax >= leftSideNearest && visibleSeries.xMax < series.xMin) {
                        leftSideNearest = visibleSeries.xMax + 0.1;
                    }
                    if (visibleSeries.xMin <= rightSideNearest && visibleSeries.xMin > series.xMax) {
                        rightSideNearest = visibleSeries.xMin - 0.1;
                    }
                }
            }
            if (leftSideNearest !== series.xAxis.visibleRange.min) {
                leftSideNearest = Math.abs(series.xMin - leftSideNearest) / 2;
            }
            if (rightSideNearest !== series.xAxis.visibleRange.max) {
                rightSideNearest = Math.abs(series.xMax - rightSideNearest) / 2;
            }
        }
        if (value >= <number>series.xMin - leftSideNearest && value <= <number>series.xMax + rightSideNearest) {
            let closestDistance: number;
            let distance: number;
            for (let i: number = 0; i < xLength; i++) {
                data = xData[i as number];
                distance = Math.abs(data - value);
                if (closest == null || distance < closestDistance) {
                    closest = data;
                    closestDistance = distance;
                }
            }
        }
        const isClosestFromXData: boolean = xData === series.xData && closest != null && closest === closest;
        const isDataExist: boolean = isClosestFromXData || series.xData.indexOf(closest) !== -1;
        if (isDataExist) {
            return closest;
        } else {
            return null;
        }
    }

    private binarySearch(target: number, list: Points[]): Points {
        let first: number = 0;
        let last: number = list.length - 1;
        while (first <= last) {
            const middle: number = Math.floor((first + last) / 2);
            const point: Points = list[middle as number];
            if (point.xValue === target) {
                return point;
            }
            if (point.xValue > target) {
                last = middle - 1;
            } else {
                first = middle + 1;
            }
        }
        return null;
    }

    /**
     * Null-X points rendered in one category share an x position, so the closest one is chosen by its y location.
     *
     * @param {Series} series - The series containing the points.
     * @param {Points} point - The first point of the category.
     * @param {Rect} rect - The series clip rect.
     * @returns {Points} - The null-X point closest to the mouse position.
     */
    private getClosestNullXPoint(series: Series, point: Points, rect: Rect): Points {
        const chart: Chart = this.chart;
        const mouse: number = chart.requireInvertedAxis ? chart.mouseX - rect.x : chart.mouseY - rect.y;
        let result: Points = point;
        let min: number = Infinity;
        for (const item of series.points) {
            if (isNullOrUndefined(item.x) && item.xValue === point.xValue && item.visible &&
                item.symbolLocations && item.symbolLocations.length) {
                const location: number = chart.requireInvertedAxis ? item.symbolLocations[0].x : item.symbolLocations[0].y;
                if (Math.abs(location - mouse) < min) {
                    min = Math.abs(location - mouse);
                    result = item;
                }
            }
        }
        return result;
    }

    /**
     * Returns the points of a series ordered by x-value. The ordered view is kept on the series and reused until
     * the points of the series are rebuilt, replaced or their count changes. A stable sort leaves points that are
     * already in ascending order unchanged, so those are returned as is, without copying or sorting.
     *
     * @param {Series} series - The series whose points are needed.
     * @returns {Points[]} - The points ordered by x-value.
     */
    private getOrderedPoints(series: Series): Points[] {
        const points: Points[] = series.points;
        if (series.sortedPointsCache && series.sortedPointsSource === points && series.sortedPointsLength === points.length) {
            return series.sortedPointsCache;
        }
        let ordered: Points[] = points;
        for (let i: number = 0; i < points.length; i++) {
            if (!points[i as number] || typeof points[i as number].xValue !== 'number' ||
                (i > 0 && !(points[i - 1].xValue <= points[i as number].xValue))) {
                ordered = points.filter((point: Points): boolean => !!point && typeof point.xValue === 'number');
                ordered.sort((first: Points, second: Points): number => first.xValue - second.xValue);
                break;
            }
        }
        series.sortedPointsCache = ordered;
        series.sortedPointsSource = points;
        series.sortedPointsLength = points.length;
        return ordered;
    }

    public getClosestX(chart: Chart, series: Series, xvalues?: number[]): PointData {
        let value: number;
        const rect: Rect = series.clipRect;
        if (chart.mouseX <= rect.x + rect.width && chart.mouseX >= rect.x) {
            if (!chart.requireInvertedAxis) {
                value = getValueXByPoint(chart.mouseX - rect.x, rect.width, series.xAxis);
            } else {
                value = getValueYByPoint(chart.mouseY - rect.y, rect.height, series.xAxis);
            }
        }
        if (series.isBoosted && chart.boostModule) {
            return chart.boostModule.closestX(series);
        }
        const closest: number = this.getClosest(series, value, xvalues);
        const orderedPoints: Points[] = this.getOrderedPoints(series);
        let point: Points = ((closest || closest === 0) && series.points.length > 0) ?
            this.binarySearch(closest, orderedPoints) : null;
        const renderedPoints: Points[] = orderedPoints.filter((currentPoint: Points): boolean => currentPoint.xValue === closest &&
            currentPoint.visible && ((currentPoint.symbolLocations && currentPoint.symbolLocations.length > 0) ||
            (currentPoint.regions && currentPoint.regions.length > 0)));
        if (renderedPoints.length) {
            const mouse: number = chart.requireInvertedAxis ? chart.mouseX - rect.x : chart.mouseY - rect.y;
            let minimum: number = Infinity;
            for (const currentPoint of renderedPoints) {
                const location: number = currentPoint.symbolLocations && currentPoint.symbolLocations.length ?
                    (chart.requireInvertedAxis ? currentPoint.symbolLocations[0].x : currentPoint.symbolLocations[0].y) :
                    (chart.requireInvertedAxis ? currentPoint.regions[0].x + currentPoint.regions[0].width / 2 :
                        currentPoint.regions[0].y + currentPoint.regions[0].height / 2);
                if (Math.abs(location - mouse) < minimum) {
                    minimum = Math.abs(location - mouse);
                    point = currentPoint;
                }
            }
        }
        if (point && isNullXShown(series) && isNullOrUndefined(point.x)) {
            point = this.getClosestNullXPoint(series, point, rect);
        }
        if (point && point.visible) {
            const hasSymbol: boolean = point.symbolLocations && point.symbolLocations.length > 0 &&
                point.symbolLocations[0].x >= 0 && point.symbolLocations[0].x <= rect.width;
            const hasRegion: boolean = point.regions && point.regions.length > 0;
            if (!(this.chart.chartAreaType === 'Cartesian' && ((series.category === 'Indicator' && series.name === 'Histogram') ||
                hasSymbol || (series.isRectSeries && hasRegion)))) {
                return null;
            }
            return new PointData(point, series);
        }
        return null;
    }

    /**
     * Merges the x-values of the data points from multiple series into a single array.
     *
     * @param {Series[]} visibleSeries - The array of visible series.
     * @returns {number[]} - The merged array of x-values.
     * @private
     */
    public mergeXvalues(visibleSeries: Series[]): number[] {
        if (visibleSeries && visibleSeries.length
            && visibleSeries[0] && visibleSeries[0].xData
            && (!this.commonXvalues || this.commonXvalues.length !== visibleSeries[0].xData.length)) {
            this.commonXvalues = visibleSeries[0].xData;
            for (let index: number = 1; index < visibleSeries.length; index++) {
                this.commonXvalues = this.getDistinctValues(this.commonXvalues, visibleSeries[index as number].xData);
            }
        }
        return this.commonXvalues;
    }

    public commonXValue(visibleSeries: Series[]): number[] {
        const commonXValues: number[] = [];
        for (let j: number = 0; j < visibleSeries.length; j++) {
            for (let i: number = 0; (visibleSeries[j as number].points && i < visibleSeries[j as number].points.length); i++) {
                const point: Points = visibleSeries[j as number].points[i as number];
                if (point && (point.index === 0 || point.index === visibleSeries[j as number].points.length - 1 ||
                    (point.symbolLocations && point.symbolLocations.length > 0))) {
                    commonXValues.push(point.xValue);
                }
            }
        }
        return commonXValues;
    }


    private getDistinctValues(first: number[] = [], second: number[] = []): number[] {
        const intial: object = {};
        const result: number[] = [];
        let index: number;

        for (index = 0; index < first.length; index++) {
            const temp: number = first[index as number];
            if (!intial[temp as number]) {
                intial[temp as number] = true;
                result.push(temp);
            }
        }
        for (index = 0; index < second.length; index++) {
            const temp: number = second[index as number];
            if (!intial[temp as number]) {
                intial[temp as number] = true;
                result.push(temp);
            }
        }
        return result;
    }
    /**
     * Calculates and sets the X and Y values for mouse interactions based on the data point and chart configuration.
     *
     * @param {PointData} data - The data point information containing the x and y values.
     * @param {Chart} chart - The chart instance for which the mouse values are being calculated.
     * @param {Tooltip | Crosshair} interactionElement - The interaction element instance to set the calculated mouse values.
     * @returns {void}
     * @private
     */
    public findMouseValues(data: PointData, chart: Chart, interactionElement: Tooltip | Crosshair): void {
        if (!chart.requireInvertedAxis) {
            if (chart.chartAreaType === 'PolarRadar') {
                interactionElement.valueX = valueToPolarCoefficient(data.point.xValue, data.series.xAxis) * data.series.xAxis.rect.width
                    + data.series.xAxis.rect.x;
            } else {
                interactionElement.valueX = (data.series.category === 'TrendLine' && chart.tooltip.shared) ? interactionElement.valueX :
                    valueToCoefficient(data.point.xValue, data.series.xAxis) * data.series.xAxis.rect.width
                    + data.series.xAxis.rect.x;
            }
            interactionElement.valueY = chart.mouseY;
            if (chart.crosshair.snapToData) {
                if (data.series.type === 'BoxAndWhisker' && data.point.regions.length) {
                    interactionElement.valueY = data.point.regions[0].y + data.series.clipRect.y;
                } else {
                    interactionElement.valueY = data.point.symbolLocations[0].y + data.series.clipRect.y;
                }
            }
        } else {
            interactionElement.valueY = (1 - valueToCoefficient(data.point.xValue, data.series.xAxis)) * data.series.xAxis.rect.height
                + data.series.xAxis.rect.y;
            interactionElement.valueX = chart.mouseX;
            if (chart.crosshair.snapToData) {
                if (data.series.type === 'BoxAndWhisker' && data.point.regions.length) {
                    interactionElement.valueX = data.point.regions[0].x + data.series.clipRect.x;
                } else {
                    if (!chart.tooltip.shared) {
                        interactionElement.valueX = data.point.symbolLocations[0].x + data.series.clipRect.x;
                    } else {
                        chart.crosshairModule.valueX = data.point.symbolLocations[0].x + data.series.clipRect.x;
                    }
                }
            }
        }
    }
}

