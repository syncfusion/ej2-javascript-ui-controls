import { Property, ChildProperty, Complex, Collection, DateFormatOptions, getValue, animationMode } from '@syncfusion/ej2-base';
import { isNullOrUndefined, extend } from '@syncfusion/ej2-base';
import { DataLabelSettingsModel, MarkerSettingsModel, TrendlineModel, ChartSegmentModel, ParetoOptionsModel } from '../series/chart-series-model';
import { StackValues, RectOption, ControlPoints, PolarArc, appendChildElement, appendClipElement, getElement } from '../../common/utils/helper';
import { ErrorBarSettingsModel, ErrorBarCapSettingsModel, LastValueLabelSettingsModel, SeriesLabelSettingsModel } from '../series/chart-series-model';
import { firstToLowerCase, ChartLocation, CircleOption, IHistogramValues, getColorByValue} from '../../common/utils/helper';
import { Rect, SvgRenderer, CanvasRenderer, Size } from '@syncfusion/ej2-svg-base';
import { ChartSeriesType, ChartShape, SeriesValueType, SplineType, StepPosition } from '../utils/enum';
import { ChartDrawType, DataLabelIntersectAction } from '../utils/enum';
import { BorderModel, FontModel, MarginModel, AnimationModel, OffsetModel, DragSettingsModel, EmptyPointSettingsModel, ConnectorModel, CornerRadiusModel, AccessibilityModel, SeriesAccessibilityModel, LinearGradientModel, RadialGradientModel, SmartLabelSettingsModel } from '../../common/model/base-model';
import { ErrorBarType, ErrorBarDirection, ErrorBarMode, TrendlineTypes } from '../utils/enum';
import { Border, Font, Margin, Animation, DragSettings, EmptyPointSettings, Connector, CornerRadius, Accessibility, SeriesAccessibility, LinearGradient, RadialGradient, SmartLabelSettings } from '../../common/model/base';
import { DataManager, Query, DataUtil } from '@syncfusion/ej2-data';
import { Chart } from '../chart';
import { Axis, Column, Row } from '../axis/axis';
import { Data } from '../../common/model/data';
import { Offset } from '../../common/model/base';
import { ISeriesRenderEventArgs } from '../../chart/model/chart-interface';
import { seriesRender } from '../../common/model/constants';
import { Alignment, EmptyPointMode, LabelPosition, LegendShape, SeriesCategories, ShapeType } from '../../common/utils/enum';
import { BoxPlotMode, Segment } from '../utils/enum';
import { isNullXDropped, isNullXShown, getAccessibilityX, getVisiblePoints, setRange, findClipRect, applyGradientsToSeries, withInBounds } from '../../common/utils/helper';
import { Browser } from '@syncfusion/ej2-base';
import { StockSeries } from '../../stock-chart/index';
import { CartesianAxisLayoutPanel } from '../axis/cartesian-panel';
import { BoostSeriesData } from '../boost/boost-interface';
import { isColumnData, getDataLength, columnsToRows, appendColumnRow, removeColumnRow } from '../utils/column-data';


/**
 * This class is used to introduce a grid line indicator to highlight the last value of each series.
 */

export class LastValueLabelSettings extends ChildProperty<LastValueLabelSettings> {

    /**
     * Enables or disables the display of the last value labels.
     *
     * @default false
     */
    @Property(false)
    public enable: boolean;

    /**
     * The font proerties of the last value labels.
     */
    @Complex<FontModel>({ size: null, color: null, fontStyle: null, fontWeight: null, fontFamily: null }, Font)
    public font: FontModel;

    /**
     * The background color for the label.
     *
     * @default 'null'
     */
    @Property(null)
    public background: string;

    /**
     * The border properties for the label.
     */
    @Complex<BorderModel>({}, Border)
    public border: BorderModel;

    /**
     * The line color for grid lines behind the labels.
     *
     * @default ''
     */
    @Property('')
    public lineColor: string;

    /**
     * The width of the grid lines behind the labels.
     *
     * @default 1
     */
    @Property(1)
    public lineWidth: number;

    /**
     * The dash array of the grid lines behind the labels.
     *
     * @default ''
     */
    @Property('')
    public dashArray: string;

    /**
     * Specifies the X-axis rounded corner radius for the last value label.
     > Note that `border` values must not be null for this feature to work.
     *
     * @default 5
     */
    @Property(5)
    public rx: number;

    /**
     * Specifies the Y-axis rounded corner radius for the last value label.
     > Note that `border` values must not be null for this feature to work.
     *
     * @default 5
     */
    @Property(5)
    public ry: number;

}

/**
 * Configures options for displaying series names as inline labels in the chart. *
 * Code Example
 * const chart = new Chart({
 *   series: [{
 *     type: 'Line',
 *     name: 'Revenue',
 *     dataSource: data,
 *     xName: 'x',
 *     yName: 'y',
 *     labelSettings: {
 *       visible: true,
 *       text: 'Total Revenue',
 *       background: '#E8F5E9',
 *       border: { width: 1, color: '#2E7D32' },
 *       opacity: 0.9,
 *       font: { size: '12px', fontWeight: '600', color: '#2E7D32' },
 *       showOverlapText: false
 *     }
 *   }]
 * })
 */
export class SeriesLabelSettings extends ChildProperty<SeriesLabelSettings> {

    /**
     * Enables or disables the rendering of series names as inline labels.
     *
     * @default false
     */
    @Property(false)
    public visible: boolean;

    /**
     * Defines the custom text to display as the series label.
     * If not specified, the series name will be used.
     *
     * @default null
     */
    @Property(null)
    public text: string;

    /**
     * Specifies the background color of the inline series label.
     *
     * @default 'transparent'
     */
    @Property('transparent')
    public background: string;

    /**
     * Specifies the border properties for the inline label.
     * Includes color and width.
     *
     * @default { color: '', width: 0 }
     */
    @Complex<BorderModel>({ color: '', width: 0 }, Border)
    public border: BorderModel;

    /**
     * Sets the opacity of the series label.
     *
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * Specifies the font properties for the series name label.
     * This includes customization options such as font size, color, style, weight, and family.
     */
    @Complex<FontModel>({ size: null, color: null, fontStyle: null, fontWeight: null, fontFamily: null }, Font)
    public font: FontModel;

    /**
     * Determines whether to show the label text even when it overlaps with other labels.
     *
     * @default false
     */
    @Property(false)
    public showOverlapText: boolean;
}

/**
 * This class provides options to customize the appearance and behavior of data labels within a series.
 */

export class DataLabelSettings extends ChildProperty<DataLabelSettings> {

    /**
     * If set to true, data labels for the series are render. By default, it is set to false.
     *
     * @default false
     */

    @Property(false)
    public visible: boolean;

    /**
     * If set to true, data labels for zero values in the series are render.
     *
     * @default true
     */

    @Property(true)
    public showZero: boolean;

    /**
     * Specifies the data source field that contains the data label value.
     *
     * @default null
     */

    @Property(null)
    public name: string;

    /**
     * The background color of the data label accepts hex and rgba values as valid CSS color strings.
     *
     * @default 'transparent'
     */

    @Property('transparent')
    public fill: string;

    /**
     * Used to format the data label, accepting global string formats like `C`, `n1`, `P`, etc.
     * It also supports placeholders, such as `{value}°C`, where `{value}` represent the point data label (e.g., 20°C).
     *
     * @default null
     */

    @Property(null)
    public format: string;

    /**
     * Specifies the opacity level for the data label background, which controls its transparency.
     *
     * @default 1
     */

    @Property(1)
    public opacity: number;

    /**
     * Specifies the rotation angle of the data label.
     *
     * @default 0
     */

    @Property(0)
    public angle: number;

    /**
     * If set to true, the data label will be rotated according to the specified angle.
     *
     * @default false
     */

    @Property(false)
    public enableRotation: boolean;

    /**
     * Specifies the position of the data label relative to the data point.
     * The available options are:
     * * Outer: Positions the label outside the point.
     * * Top: Positions the label on top of the point.
     * * Bottom: Positions the label at the bottom of the point.
     * * Middle: Positions the label in the middle of the point.
     * * Auto: Automatically selects the best position for the label based on the series and data point.
     *
     * @default 'Auto'
     */

    @Property('Auto')
    public position: LabelPosition;

    /**
     * Specifies the X-axis rounded corner radius for the data label.
     > Note that `border` values must not be null for this feature to work.
     *
     * @default 5
     */
    @Property(5)
    public rx: number;

    /**
     * Specifies the Y-axis rounded corner radius for the data label.
     > Note that `border` values must not be null for this feature to work.
     *
     * @default 5
     */
    @Property(5)
    public ry: number;

    /**
     * Specifies the alignment of the data label relative to the data point.
     * The available options are:
     * * Near: Positions the label to the left of the data point.
     * * Center: Positions the label in the center of the data point.
     * * Far: Positions the label to the right of the data point.
     *
     * @default 'Center'
     */
    @Property('Center')
    public alignment: Alignment;

    /**
     * Configures the appearance of the border lines with options for width and color properties.
     */

    @Complex<BorderModel>({ width: null, color: null }, Border)
    public border: BorderModel;

    /**
     * Configures the margin for the data label.
     */

    @Complex<MarginModel>({ left: 5, right: 5, top: 5, bottom: 5 }, Margin)
    public margin: MarginModel;

    /**
     * Customizes the appearance of the data label text with options for font size, color, style, weight, and family.
     */

    @Complex<FontModel>({ size: null, color: null, fontStyle: null, fontWeight: null, fontFamily: null }, Font)
    public font: FontModel;

    /**
     * Custom template for the data label.
     * Use `${point.x}` and `${point.y}` as placeholders to display the corresponding data point values.
     *
     * @default null
     * @aspType string
     */

    @Property(null)
    public template: string | Function;

    /**
     * Specifies the action to handle overlapping data labels.
     * Available options include:
     * * None - All data labels are displayed, even if they overlap.
     * * Hide - Overlapping data labels are hidden to avoid clutter.
     * * Rotate90 - Data labels are rotated 90 degrees to avoid overlap and improve readability.
     * * RelocateVertically - Relocates overlapping data labels vertically with a connector line.
     * * RelocateHorizontally - Relocates overlapping data labels horizontally with a connector line.
     *
     * @default 'Hide'
     */

    @Property('Hide')
    public labelIntersectAction: DataLabelIntersectAction;

    /**
     * Configures the appearance of smart-relocated data labels.
     * Applicable when:
     * * `labelIntersectAction` is set to `RelocateVertically` or `RelocateHorizontally` and the data label overlaps.
     * * `enableSmartLabels` is set to `true` and the data label is repositioned during smart-label collision resolution.
     */
    @Complex<SmartLabelSettingsModel>({}, SmartLabelSettings)
    public smartLabelSettings: SmartLabelSettingsModel;

}


/**
 * This class is used to define the appearance and behavior of the series markers.
 */

export class MarkerSettings extends ChildProperty<MarkerSettings> {

    /**
     * If set to true, this enables the marker for the series.
     *
     * @default false
     */

    @Property(false)
    public visible: boolean;

    /**
     * Configures the shape of the marker used in the series.
     * Available options are:
     * * Circle - Circular shape for the marker.
     * * Rectangle - Rectangular shape for the marker.
     * * Triangle - Triangular shape for the marker.
     * * Diamond - Diamond shape for the marker.
     * * HorizontalLine - Marker as a horizontal line.
     * * VerticalLine - Marker as a vertical line.
     * * Pentagon - Pentagon shape for the marker.
     * * InvertedTriangle - Inverted triangle shape for the marker.
     * * Image - Custom image as the marker.
     * * Star - Star shape fot the marker.
     *
     * @default null
     */

    @Property(null)
    public shape: ChartShape;


    /**
     * The URL for the image to be displayed as a marker. It requires the marker's `shape` value to be `Image`.
     > Note that the marker's `shape` value must be `Image` for this feature to work.
     *
     * @default ''
     */

    @Property('')
    public imageUrl: string;

    /**
     * Specifies the height of the marker in pixels.
     *
     * @default 5
     */

    @Property(5)
    public height: number;

    /**
     * If set to true, the marker will be filled with the series color.
     *
     * @default false
     */

    @Property(false)
    public isFilled: boolean;

    /**
     * Specifies the width of the marker in pixels.
     *
     * @default 5
     */

    @Property(5)
    public width: number;

    /**
     * Options for customizing the border of a marker, including setting the border's width and color.
     */

    @Complex<BorderModel>({ width: 2, color: null }, Border)
    public border: BorderModel;

    /**
     * This property allows for the adjustment of the marker's position relative to its data point by specifying horizontal and vertical offsets.
     */

    @Complex<OffsetModel>({ x: 0, y: 0 }, Offset)
    public offset: OffsetModel;

    /**
     * The fill color of the marker, which accepts values in hex and rgba as valid CSS color strings. By default, it takes the series color.
     *
     * @default null
     */

    @Property(null)
    public fill: string;

    /**
     * The trackball is enabled by default when the mouse moves but disabling it can be achieved by setting the marker's `allowHighlight` property to 'false'.
     *
     * @default true
     */

    @Property(true)
    public allowHighlight: boolean;

    /**
     * Sets the opacity level for the marker, which controls its transparency.
     *
     * @default 1
     */

    @Property(1)
    public opacity: number;

    /**
     * The `dataLabel` property can be used to show the data label and customize its position and styling.
     */

    @Complex<DataLabelSettingsModel>({}, DataLabelSettings)
    public dataLabel: DataLabelSettingsModel;

}

/**
 * The `ParetoOptions` class provides a set of properties for configuring the Pareto series.
 */

export class ParetoOptions extends ChildProperty<ParetoOptions> {

    /**
     * The fill color of the Pareto line, which accepts values in hex or rgba as valid CSS color strings.
     * By default, a color based on the theme is used.
     *
     * @default null
     */

    @Property(null)
    public fill: string;

    /**
     * The `width` property controls the thickness of the line for the Pareto series, affecting its visual weight on the chart.
     *
     * @default 1
     */

    @Property(1)
    public width: number;

    /**
     * Sets the pattern of dashes and gaps for the stroke of the Pareto line series.
     *
     * @default '0'
     */

    @Property('0')
    public dashArray: string;

    /**
     * Options for displaying and customizing markers for individual points in a Pareto line.
     */

    @Complex<MarkerSettingsModel>(null, MarkerSettings)
    public marker: MarkerSettingsModel;

    /**
     * By default, the axis for the Pareto line is displayed, but this can be disabled using the `showAxis` property.
     *
     * @default true
     */

    @Property(true)
    public showAxis: boolean;
}

// PERF: shared default so every point does not allocate its own marker object (scatter/bubble assign their own).
const defaultPointMarker: MarkerSettingsModel = { visible: false };

/**
 * Loop based minimum / maximum. Math.min.apply / Math.max.apply throw a stack overflow for very large arrays.
 *
 * @param {number[]} values - Values to scan.
 * @returns {number} - Minimum value (Infinity for an empty array, NaN when a value is NaN, like Math.min).
 */
function arrayMin(values: number[]): number {
    let result: number = Infinity;
    for (let i: number = 0; i < values.length; i++) {
        const v: number = +values[i as number];
        if (v !== v) { return NaN; }
        if (v < result) { result = v; }
    }
    return result;
}
function arrayMax(values: number[]): number {
    let result: number = -Infinity;
    for (let i: number = 0; i < values.length; i++) {
        const v: number = +values[i as number];
        if (v !== v) { return NaN; }
        if (v > result) { result = v; }
    }
    return result;
}

/**
 * The model that represents how the points in a series are configured and displayed.
 *
 * @public
 */
/**
 * Slot information for an X value where at least one side-by-side slot is dropped.
 *
 * @private
 */
export interface DropSlotInfo {
    /** Number of active slots at this X. */
    activeCount: number;
    /** Index among the active slots for each slot position, or -1 when the slot is inactive. */
    activeIndexBySlot: number[];
    /** True when at least one series has visible data at this X value. */
    hasVisibleData?: boolean;
}

/**
 * Drop slot information keyed by X value.
 *
 * @private
 */
export interface DropSlotMap { [xKey: string]: DropSlotInfo; }

export class Points {
    /** Specifies the x-value of the point. */
    public x: Object;
    /** Specifies the y-value of the point. */
    public y: Object;
    /** Indicates whether the point is visible. */
    public visible: boolean;
    /** Specifies the text associated with the point. */
    public text: string;
    /** Specifies the tooltip content for the point. */
    public tooltip: string;
    /** Specifies the color of the point. */
    public color: string;
    /** Specifies the open value of the point. */
    public open: Object;
    /** Specifies the close value of the point. */
    public close: Object;
    /** Specifies the locations of symbols associated with the point. */
    public symbolLocations: ChartLocation[] = null;
    /** Specifies the x-value of the point. */
    public xValue: number;
    /** Specifies the y-value of the point. */
    public yValue: number;
    /** Specifies the color mapping column for the point. */
    public colorValue: number;
    /** Specifies the index of the point in the series. */
    public index: number;
    /** Specifies the regions associated with the point. */
    public regions: Rect[] = null;
    /** Specifies the percentage value of the point. */
    public percentage: number = null;
    /** Specifies the high value of the point. */
    public high: Object;
    /** Specifies the low value of the point. */
    public low: Object;
    /** Specifies the volume value of the point. */
    public volume: Object;
    /** Specifies the size value of the point. */
    public size: Object;
    /** Indicates whether the point is empty. */
    public isEmpty: boolean;
    /** Specifies the region data of the point. */
    public regionData: PolarArc = null;
    /**
     * Specifies the complete underlying datasource record for the point.
     * References the processed row the point was built from; read-oriented.
     *
     * @private
     */
    public rawdata: Object = null;
    /** Specifies the minimum value of the point. */
    public minimum: number;
    /** Specifies the maximum value of the point. */
    public maximum: number;
    /** Specifies the upper quartile value of the point. */
    public upperQuartile: number;
    /** Specifies the lower quartile value of the point. */
    public lowerQuartile: number;
    /** Specifies the median value of the point. */
    public median: number;
    /** Specifies the outliers value of the point. */
    public outliers: number[];
    /** Specifies the average value of the point. */
    public average: number;
    /** Specifies the error value of the point. */
    public error: number | string;
    /** Specifies the interior color of the point. */
    public interior: string;
    /** Indicates whether the point is selected. */
    public isSelect: boolean = false;
    /** Specifies the series to which the point belongs. */
    public series: Object;
    /** Specifies the marker settings for the point. */
    public marker: MarkerSettingsModel = defaultPointMarker;
    /**
     * Indicates whether the point is within the specified range.
     *
     * @private
     */
    public isPointInRange: boolean = true;

    /** Specifies the color of the error bar for the point. */
    public errorBarColor: string;
    /** Specifies the vertical error value for the point. */
    public verticalError: number = null;
    /** Specifies the vertical negative error value for the point. */
    public verticalNegativeError: number = null;
    /** Specifies the horizontal error value for the point. */
    public horizontalError: number = null;
    /** Specifies the horizontal negative error value for the point. */
    public horizontalNegativeError: number = null;
    /** Specifies the vertical positive error value for the point. */
    public verticalPositiveError: number = null;
    /** Specifies the horizontal positive error value for the point. */
    public horizontalPositiveError: number = null;
}

/**
 * Configures the behavior and appearance of trendlines in a chart series.
 * Trendlines indicate trends and the rate of price changes over a period.
 */
export class Trendline extends ChildProperty<Trendline> {
    /**
     * The `name` property is used to assign a descriptive name to the trendline, which will be displayed in the chart as a legend.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Configures the pattern of dashes and gaps in the trendline stroke using the `dashArray` property.
     *
     * @default ''
     */

    @Property('')
    public dashArray: string;

    /**
     * The `visible` property controls the display of the trendline. If set to true, the trendline will be rendered on the chart. If set to false, the trendline will be hidden.
     *
     * @default true
     */

    @Property(true)
    public visible: boolean;

    /**
     * Defines the type of trendline used in the series.
     * Available types are:
     * * Linear - A straight line that shows the general direction of data.
     * * Exponential - A curve that fits data with exponential growth or decay.
     * * Polynomial - A curve that fits data with a polynomial function.
     * * Power - A curve that represents data with a power function.
     * * Logarithmic - A curve that fits data with a logarithmic scale.
     * * MovingAverage - A trendline that smoothens data using a moving average calculation.
     *
     * @default 'Linear'
     */
    @Property('Linear')
    public type: TrendlineTypes;

    /**
     * Defines the period, the price changes over which will be considered to predict the moving average trendline.
     *
     * @default 2
     */
    @Property(2)
    public period: number;

    /**
     * Defines the polynomial order of the polynomial trendline.
     *
     * @default 2
     */
    @Property(2)
    public polynomialOrder: number;

    /**
     * Defines the period by which the trend is to be backward forecasted.
     *
     * @default 0
     */
    @Property(0)
    public backwardForecast: number;

    /**
     * Defines the period by which the trend must be forward forecasted.
     *
     * @default 0
     */
    @Property(0)
    public forwardForecast: number;


    /**
     * Options to customize the animation for trendlines.
     */
    @Complex<AnimationModel>({}, Animation)
    public animation: AnimationModel;

    /**
     * Options for customizing the markers for trendlines, including shape, size, color, and other visual aspects.
     *
     * @deprecated
     */
    @Complex<MarkerSettingsModel>({}, MarkerSettings)
    public marker: MarkerSettingsModel;

    /**
     * Enables or disables the tooltip for the trendline using the `enableTooltip` property. By default, it is set to true.
     *
     * @default true
     */
    @Property(true)
    public enableTooltip: boolean;


    /**
     * Specifies the intercept value of the trendline.
     *
     * @default null
     * @aspDefaultValueIgnore
     */
    @Property(null)
    public intercept: number;

    /**
     * The fill color for the trendline, which accepts values in hex or rgba as valid CSS color strings.
     *
     * @default ''
     */
    @Property('')
    public fill: string;

    /**
     * Defines the width of the trendline.
     *
     * @default 1
     */
    @Property(1)
    public width: number;

    /**
     * The `legendShape` property defines the shape used to represent the trendline in the chart legend.
     *
     * @default 'SeriesType'
     */
    @Property('SeriesType')
    public legendShape: LegendShape;

    /**
     * Options to improve accessibility for chart trendline elements.
     */
    @Complex<AccessibilityModel>({}, Accessibility)
    public accessibility: AccessibilityModel;

    /**
     * Applies a linear gradient fill to the trendline.
     *
     * @default null
     */
    @Complex<LinearGradientModel>(null, LinearGradient)
    public linearGradient: LinearGradientModel;
    /**
     * Applies a radial gradient fill to the trendline.
     *
     * @default null
     */
    @Complex<RadialGradientModel>(null, RadialGradient)
    public radialGradient: RadialGradientModel;
    /**
     * Internal property: stores the unique ID of the generated SVG gradient element for the trendline.
     *
     * @private
     */
    public gradientId: string;


    /** @private */
    public targetSeries: Series;

    /** @private */
    public trendLineElement: Element;

    /** @private */
    public points: Points[];

    /** @private */
    public clipRectElement: Element;

    /** @private */
    public clipRect: Rect = new Rect(0, 0, 0, 0);

    /** @private */
    public polynomialSlopes: number[];

    /** @private */
    public sourceIndex: number;

    /** @private */
    public index: number;

    /**
     * Sets the data source for the specified series in the provided chart.
     *
     * @private
     * @param {Series} series - The series for which the data source is set.
     * @param {Chart} chart - The chart in which the data source is set.
     * @returns {void}
     */
    public setDataSource(series: Series, chart: Chart): void {
        if (series) {
            this.points = series.isBoosted && series.boostData ? chart.boostModule.trendPoints(series) : (series as Series).points;
        }
        chart.trendLineModule.initDataSource(this);
        chart.visibleSeriesCount++;
    }
}

/**
 * The `ErrorBarCapSettings` class provides options to customize the appearance and behavior of error bars in a series.
 */

export class ErrorBarCapSettings extends ChildProperty<ErrorBarCapSettings> {

    /**
     * The width of the error bar cap in pixels.
     *
     * @default 1
     */

    @Property(1)
    public width: number;

    /**
     * The length of the caps on the error bars, measured in pixels.
     *
     * @default 10
     */

    @Property(10)
    public length: number;

    /**
     * The stroke color of the cap, which accepts values in hex or rgba as valid CSS color strings.
     *
     * @default null
     */

    @Property(null)
    public color: string;

    /**
     * The opacity of the error bar caps in the chart.
     *
     * @default 1
     */

    @Property(1)
    public opacity: number;

}

export class ChartSegment extends ChildProperty<ChartSegment> {

    /**
     * Defines the starting point of region.
     *
     * @default null
     */

    @Property(null)
    public value: Object;

    /**
     * Defines the fill color for the region using a color name, hex code, or rgba value.
     *
     * @default null
     */

    @Property(null)
    public color: string;

    /**
     * Specifies the dash pattern for the stroke of the series. The string format allows defining various dash and gap lengths.
     *
     * @default '0'
     */

    @Property('0')
    public dashArray: string;

    /** @private */
    public startValue: number;

    /** @private */
    public endValue: number;

}
/**
 * The `ErrorBarSettings` class provides options to customize the appearance and behavior of error bars in a series.
 *
 * @public
 */
export class ErrorBarSettings extends ChildProperty<ErrorBarSettings> {

    /**
     * If set to true, the error bar for the data will be rendered.
     *
     * @default false
     */

    @Property(false)
    public visible: boolean;

    /**
     * Specifies the type of error bar.
     * The available options are:
     * * Fixed - Renders a fixed type error bar.
     * * Percentage - Renders a percentage type error bar.
     * * StandardDeviation - Renders a standard deviation type error bar.
     * * StandardError - Renders a standard error type error bar.
     * * Custom - Renders a custom type error bar.
     *
     * @default 'Fixed'
     */

    @Property('Fixed')
    public type: ErrorBarType;

    /**
     * Specifies the direction of the error bar.
     * The available options are:
     * * Both - Renders error bars in both directions (positive and negative).
     * * Minus - Renders error bars in the negative direction.
     * * Plus - Renders error bars in the positive direction.
     *
     * @default 'Both'
     */

    @Property('Both')
    public direction: ErrorBarDirection;

    /**
     * Specifies the mode for the error bar.
     * The available options are:
     * * Vertical - Renders error bars in a vertical direction.
     * * Horizontal - Renders error bars in a horizontal direction.
     * * Both - Renders error bars in both vertical and horizontal directions.
     *
     * @default 'Vertical'
     */

    @Property('Vertical')
    public mode: ErrorBarMode;

    /**
     * The color of the error bar's stroke, which accepts values in hex, rgba, or as a valid CSS color string.
     *
     * @default null
     */

    @Property(null)
    public color: string;

    /**
     * The vertical error for the point can also be mapped from the data source.
     *
     * @default 1
     * @aspType Object
     */

    @Property(1)
    public verticalError: number | string;

    /**
     * The `width` property determines the thickness of the error bars rendered in the chart series.
     *
     * @default 1
     */

    @Property(1)
    public width: number;

    /**
     * The horizontal error of the point can also be mapped from the data source.
     *
     * @default 1
     * @aspType Object
     */

    @Property(1)
    public horizontalError: number | string;

    /**
     * The vertical positive error of the point can be mapped from the data source as well.
     *
     * @default 3
     * @aspType Object
     */

    @Property(3)
    public verticalPositiveError: number | string;

    /**
     * The vertical negative error of the point can be mapped from the data source as well.
     *
     * @default 3
     * @aspType Object
     */

    @Property(3)
    public verticalNegativeError: number | string;

    /**
     * The horizontal positive error of the point can be mapped from the data source as well.
     *
     * @default 1
     * @aspType Object
     */

    @Property(1)
    public horizontalPositiveError: number | string;

    /**
     * The horizontal negative error of the point can be mapped from the data source as well.
     *
     * @default 1
     * @aspType Object
     */

    @Property(1)
    public horizontalNegativeError: number | string;

    /**
     * The `errorBarCap` property allows customization of the appearance and behavior of the caps at the ends of error bars in a chart series.
     */
    @Complex<ErrorBarCapSettingsModel>(null, ErrorBarCapSettings)
    public errorBarCap: ErrorBarCapSettingsModel;

    /**
     * Defines the color for the error bar, which is mapped to the data source mapping name.
     *
     * @default ''
     */
    @Property('')
    public errorBarColorMapping: string;

}

/**
 * Defines the common behavior for series and technical indicators.
 */
export class SeriesBase extends ChildProperty<SeriesBase> {

    /**
     * The data source field that contains the x value.
     * It is applicable to both series and technical indicators.
     *
     * @default ''
     */

    @Property('')
    public xName: string;

    /**
     * The data source field that contains the color mapping value.
     * It is applicable for range color mapping.
     */
    @Property('')
    public colorName: string;

    /**
     * The data source field that contains the high value.
     * It is applicable for both financial series and technical indicators.
     *
     * @default ''
     */

    @Property('')
    public high: string;

    /**
     * The data source field that contains the low value.
     * It is applicable for both financial series and technical indicators.
     *
     * @default ''
     */

    @Property('')
    public low: string;

    /**
     * The data source field that contains the open value.
     * It is applicable for both financial series and technical indicators.
     *
     * @default ''
     */

    @Property('')
    public open: string;

    /**
     * The data source field that contains the close value.
     * It is applicable for both financial series and technical indicators.
     *
     * @default ''
     */

    @Property('')
    public close: string;

    /**
     * Defines the data source field that contains the volume value in candle charts.
     * It is applicable for both financial series and technical indicators.
     *
     * @default ''
     */

    @Property('')
    public volume: string;

    /**
     * The data source field that contains the color value of a point.
     * It is applicable for series.
     *
     * @default ''
     */

    @Property('')
    public pointColorMapping: string;

    /**
     * If set to `true`, the series will be visible. If set to `false`, the series will be hidden.
     *
     * @default true
     */

    @Property(true)
    public visible: boolean;

    /**
     * The name of the horizontal axis associated with the series. It requires `axes` of the chart.
     * It is applicable for series and technical indicators.
     * ```html
     * <div id='Chart'></div>
     * ```
     * ```typescript
     * let chart: Chart = new Chart({
     * ...
     *     columns: [{ width: '50%' },
     *               { width: '50%' }],
     *     axes: [{
     *                name: 'xAxis 1',
     *                columnIndex: 1
     *            }],
     *     series: [{
     *                dataSource: data,
     *                xName: 'x', yName: 'y',
     *                xAxisName: 'xAxis 1'
     *     }],
     * });
     * chart.appendTo('#Chart');
     * ```
     *
     * @default null
     */

    @Property(null)
    public xAxisName: string;

    /**
     * The name of the vertical axis associated with the series. It requires `axes` of the chart.
     * It is applicable for series and technical indicators.
     * ```html
     * <div id='Chart'></div>
     * ```
     * ```typescript
     * let chart: Chart = new Chart({
     * ...
     *     rows: [{ height: '50%' },
     *            { height: '50%' }],
     *     axes: [{
     *                name: 'yAxis 1',
     *                rowIndex: 1
     *            }],
     *     series: [{
     *                dataSource: data,
     *                xName: 'x', yName: 'y',
     *                yAxisName: 'yAxis 1'
     *     }],
     * });
     * chart.appendTo('#Chart');
     * ```
     *
     * @default null
     */

    @Property(null)
    public yAxisName: string;

    /**
     * Options for customizing the animation of the series.
     * By default, animation is enabled with a duration of 1000 milliseconds (about 1 second). It can be disabled by setting enable to `false`.
     * The following properties are supported in animation:
     * * enable: If set to true, the series is animated on initial loading.
     * * duration: The duration of the animation in milliseconds.
     * * delay: The delay before the animation starts, in milliseconds.
     */

    @Complex<AnimationModel>(null, Animation)
    public animation: AnimationModel;

    /**
     * The fill color for the series, which accepts values in hex or rgba as a valid CSS color string.
     * It also represents the color of the signal lines in technical indicators.
     * For technical indicators, the default value is 'blue', and for series, it is null.
     *
     * @default null
     */

    @Property(null)
    public fill: string;

    /**
     * The stroke width for the series, applicable only for `Line` type series.
     * It also represents the stroke width of the signal lines in technical indicators.
     *
     * @default 1
     */

    @Property(1)
    public width: number;

    /**
     * Defines the pattern of dashes and gaps used to stroke the lines in `Line` type series.
     *
     * @default ''
     */

    @Property('')
    public dashArray: string;

    /**
     * Specifies the data source for the series. It can be an array of JSON objects, an instance of DataManager,
     * or a column data source: an object whose properties are arrays of equal length, ideally typed arrays such as
     * `Float64Array`. Column data avoids one object per data point and is the fastest input for large data,
     * especially with the `Boost` module. The mapping names (`xName`, `yName`, `high`, `low`, `open`, `close`,
     * `volume`, `size`, `pointColorMapping`, `tooltipMappingName`) refer to the column names. NaN marks an empty point.
     * ```typescript
     * let chart: Chart = new Chart({
     *   series: [{
     *        type: 'Line',
     *        dataSource: { time: new Float64Array([1, 2, 3]), value: new Float64Array([10, 20, 15]) },
     *        xName: 'time',
     *        yName: 'value'
     *    }]
     * });
     * chart.appendTo('#Chart');
     * ```
     * ```html
     * <div id='Chart'></div>
     * ```
     * ```typescript
     * let dataManager: DataManager = new DataManager({
     *    url: 'https://services.syncfusion.com/js/production/api/orders'
     * });
     * let query: Query = new Query().take(5);
     * let chart: Chart = new Chart({
     * ...
     *   series: [{
     *        type: 'Column',
     *        dataSource: dataManager,
     *        xName: 'CustomerID',
     *        yName: 'Freight',
     *        query: query
     *    }],
     * ...
     * });
     * chart.appendTo('#Chart');
     * ```
     *
     * @default ''
     */

    @Property('')
    public dataSource: Object | DataManager;

    /**
     * Specifies a query to select data from the data source. This property is applicable only when the data source is an `ej.DataManager`.
     *
     * @default ''
     */
    @Property()
    public query: Query;

    /**
     * Specifies a collection of regions used to differentiate a line series.
     */
    @Collection<ChartSegmentModel>([], ChartSegment)
    public segments: ChartSegmentModel[];

    /**
     * Defines the axis along which the line series will be split.
     */
    @Property('X')
    public segmentAxis: Segment;

    /**
     * This property is used to improve chart performance through data mapping for the series data source.
     *
     * @default false
     */
    @Property(false)
    public enableComplexProperty: boolean;

    public rangeColorPoints: string[] = [];

    private isAdvancedColor: boolean = undefined;
    /**
     * Process data for the series.
     *
     * @hidden
     * @returns {void}
     */
    public processJsonData(): void {
        let i: number = 0;
        const point: Points = new Points();
        const xName: string = (this instanceof Series && this.type === 'Histogram') ? 'x' : this.xName;
        const textMappingName: string = this instanceof Series && this.marker.dataLabel.name ?
            this.marker.dataLabel.name : '';
        if (this.columnSource && !this.columnRowsReady && (this.currentViewData as Object[] || []).length) {
            // The rows were replaced after the column data source was read (for example by a live update).
            this.columnSource = null;
        }
        if (this.columnSource && this.needsColumnRows()) {
            this.materializeColumnRows();
        }
        if (this instanceof Series) {
            if ((this.type === 'Waterfall' || this.type === 'Histogram')) {
                this.currentViewData = this.chart[firstToLowerCase(this.type) + 'SeriesModule'].
                    processInternalData(extend([], this.currentViewData, null, true) as Object[], this);
            }
            if (this.category === 'Pareto') {
                this.currentViewData = extend([], this.currentViewData, null, true) as Object[];
                if (this.type === 'Line') {
                    this.currentViewData = this.chart.paretoSeriesModule.performCumulativeCalculation(
                        this.currentViewData, this);
                }
            }
            this.isRectTypeSeries = this.type.indexOf('Column') > -1 || this.type.indexOf('Bar') > -1
                                    || this.type.indexOf('Histogram') > -1;
        }
        let len: number = (this.currentViewData as object[] || []).length;
        this.invalidatePointCaches();
        this.points = [];
        this.xMin = Infinity; this.xMax = -Infinity;
        this.yMin = Infinity; this.yMax = -Infinity;
        this.sizeMax = -Infinity;
        this.getSeriesType();
        if (this instanceof Series) {
            this.isBoosted = false;
            this.boostData = null;
            if (this.chart.boostModule && this.chart.boostModule.canBoostData(this)) {
                // Columnar fast path: no Points objects are created for boosted series.
                this.xData = []; this.yData = [];
                this.xMin = this.boostData.xMin; this.xMax = this.boostData.xMax;
                this.yMin = this.boostData.yMin; this.yMax = this.boostData.yMax;
                if (this.boostData.sizeMax !== undefined) { this.sizeMax = this.boostData.sizeMax; }
                this.chart.boostModule.extendForErrorBars(this);
                return;
            }
        }
        if (this.columnSource && !this.columnRowsReady) {
            // Not drawn with WebGL: the SVG and Canvas paths read row objects.
            this.materializeColumnRows();
            len = (this.currentViewData as Object[]).length;
        }
        if (this.xAxis.valueType === 'Category') {
            while (i < len) {
                this.pushCategoryPoint(point, i, textMappingName, xName);
                i++;
            }

        } else if (this.xAxis.valueType.indexOf('DateTime') > -1) {
            const option: DateFormatOptions = {
                skeleton: 'full',
                type: 'dateTime'
            };
            const dateParser: Function = this.chart.intl.getDateParser(option);
            const dateFormatter: Function = this.chart.intl.getDateFormat(option);
            while (i < len) {
                this.pushDateTimePoint(point, i, textMappingName, xName, dateParser, dateFormatter);
                i++;
            }
        } else {
            while (i < len) {
                this.pushDoublePoint(point, i, textMappingName, xName);
                i++;
            }
        }
        this.updateSplineValue();
        this.updateYAxisForErrorBars();
        if (this instanceof Series && this.type === 'Waterfall' && isNullOrUndefined(this.yAxis.minimum)) {
            this.yMin = Math.min(...this.chart.waterfallSeriesModule.cumulativeSums);
        }
    }

    /**
     * Calculates the errorbar and adds a range to axis if errorbar exeeds to the actual range.
     *
     * @returns {void}
     * @private
     */
    private updateYAxisForErrorBars(): void {
        if (this instanceof Series) {
            if (this.chart.errorBarModule) {
                let maxVerticalError: number;
                let minVerticalError: number;
                if (this.errorBar.verticalError) {
                    for (let i: number = 0; i < this.points.length; i++) {
                        const verticalErrors: number[] = [];
                        const minVerticalErrorValue: number[] = [];
                        for (let i: number = 0; i < this.points.length; i++) {
                            const point: Points = this.points[i as number];
                            if (point.verticalError) {
                                verticalErrors.push(point.verticalError);
                                minVerticalErrorValue.push(point.yValue - point.verticalError);
                            }
                        }
                        maxVerticalError = verticalErrors && verticalErrors.length > 0 ? Math.max(...verticalErrors) : 0;
                        minVerticalError = verticalErrors && verticalErrors.length > 0 ? Math.min(...minVerticalErrorValue) : 0;
                    }
                }
                this.yMax += !isNaN(maxVerticalError) && isNullOrUndefined(this.yAxis.maximum) ? maxVerticalError : 0;
                this.yMin = !isNaN(minVerticalError) && minVerticalError < this.yMin && minVerticalError < 0 &&
                    isNullOrUndefined(this.yAxis.minimum) ? minVerticalError : this.yMin;
            }
        }
    }

    /**
     * Pushes a category point to the data collection.
     *
     * @param {Points} point -The point to be pushed.
     * @param {number} index -The index of the point.
     * @param {string} textMappingName -The name of the text mapping.
     * @param {string} xName -The name of the x-coordinate.
     * @returns {void}
     * @private
     */
    public pushCategoryPoint(point: Points, index: number, textMappingName: string, xName: string): void {
        point = this.dataPoint(index, textMappingName, xName);
        this.pushCategoryData(point, index, <string>point.x);
        this.pushData(point, index);
        this.setEmptyPoint(point, index);
        this.rangeColorsInterior(point);
    }

    /**
     * Pushes a double point to the data collection.
     *
     * @param {Points} point -The point to be pushed.
     * @param {number} index -The index of the point.
     * @param {string} textMappingName -The name of the text mapping.
     * @param {string} xName -The name of the x-coordinate.
     * @returns {void}
     * @private
     */
    public pushDoublePoint(point: Points, index: number, textMappingName: string, xName: string): void {
        point = this.dataPoint(index, textMappingName, xName);
        point.xValue = <number>point.x;
        this.pushData(point, index);
        this.setEmptyPoint(point, index);
    }

    /**
     * Pushes a DateTime point to the data collection.
     *
     * @param {Points} point -The point to be pushed.
     * @param {number} index -The index of the point.
     * @param {string} textMappingName -The name of the text mapping.
     * @param {string} xName -The name of the x-coordinate.
     * @param {Function} dateParser -The date parser function.
     * @param {Function} dateFormatter -The date formatter function.
     * @returns {void}
     * @private
     */
    public pushDateTimePoint(point: Points, index: number, textMappingName: string, xName: string,
                             dateParser: Function, dateFormatter: Function): void {
        point = this.dataPoint(index, textMappingName, xName);
        if (!isNullOrUndefined(point.x) && point.x !== '') {
            // PERF (REQ-STOCK-INITRENDER-005 / 007 / 009): the
            // original code did
            //   point.x = new Date(DataUtil.parse.parseJson({val:x}).val);
            //   point.xValue = Date.parse(point.x.toString());
            // which builds a Date and then re-serialises it to a
            // string and re-parses — 2 redundant Date allocations
            // and 2 redundant parses per row. At 525,600 points
            // that is 1M+ extra Date objects and parses per layer.
            // The new path:
            //   1. handles numeric and Date inputs inline (no
            //      Date allocation in the hot path);
            //   2. only wraps a string input in a `new Date(...)`
            //      so `point.x` is still a Date object (events,
            //      tooltip, getValue callers expect this shape);
            //   3. preserves the original `xValue` numeric form.
            if (this.xAxis.valueType === 'DateTime') {
                if (typeof point.x === 'number') {
                    point.xValue = point.x as number;
                } else if (point.x instanceof Date) {
                    point.xValue = (point.x as Date).getTime();
                } else {
                    // String / fallback path: build a Date for
                    // `point.x` and parse once for `xValue`.
                    const d: Date = new Date(
                        DataUtil.parse.parseJson({ val: point.x as string }).val
                    );
                    point.x = d;
                    point.xValue = d.getTime();
                }
            } else {
                point.x = new Date(
                    DataUtil.parse.parseJson({ val: point.x }).val
                );
                this.pushCategoryData(point, index, Date.parse(dateParser(dateFormatter(point.x))).toString());
            }
            this.pushData(point, index);
            this.setEmptyPoint(point, index);
        } else {
            point.visible = false;
        }
    }

    public updateSplineValue(): void {
        if (this instanceof Series && !(this.chart.stockChart && this.xAxis.valueType === 'DateTimeCategory')) {
            if (this.type.indexOf('Spline') > -1 || (this.drawType.indexOf('Spline') > -1 && this.chart.chartAreaType === 'PolarRadar')) {
                const isArea: boolean = (this.type.indexOf('Area') > -1 || this.drawType.indexOf('Area') > -1);
                const isRange: boolean = this.type.indexOf('Range') > -1;
                this.chart[
                    'spline' + (isArea ? isRange ? 'RangeArea' : 'Area' : '') + 'SeriesModule'
                ].findSplinePoint(this);
            } else if (this.type.indexOf('Histogram') > -1 && (this.xAxis.maximum || this.xAxis.minimum)) {
                this.chart['histogramSeriesModule'].calculateBinValues(this);
            }
            if (this.type.indexOf('Histogram') > -1 && this.points.length === 1) {
                this.xMin = this.xMin - this.histogramValues.binWidth;
                this.xMax = this.xMax + this.histogramValues.binWidth;
            }
        }
    }

    private rangeColorsInterior(point: Points): void {
        if (this.chart.rangeColorSettings && this.chart.rangeColorSettings.length > 0 && this.chart.visibleSeries.length === 1 &&
            (this.chart.series[0].type === 'Column' || this.chart.series[0].type === 'Bar' ||
                this.chart.series[0].type === 'Scatter' || this.chart.series[0].type === 'Bubble')) {
            if (!this.rangeColorPoints[point.interior]) {
                this.rangeColorPoints[point.interior] = [];
            }
            else if (this.rangeColorPoints[point.interior] !== undefined) {
                this.rangeColorPoints[point.interior].push(point);
            }
        }
    }

    /**
     * Drops the cached x-ordered view of the points and marks the x-values of this series as changed.
     *
     * @returns {void}
     * @private
     */
    public invalidatePointCaches(): void {
        this.sortedPointsCache = null;
        this.sortedPointsSource = null;
        this.sortedPointsLength = -1;
        this.dataVersion++;
    }
    /**
     * Sets the empty point values.
     *
     * @param {Points} point - The point to be set.
     * @param {number} i - The index of the point.
     * @private
     * @returns {void}
     */
    public pushData(point: Points, i: number): void {
        this.invalidatePointCaches();
        point.index = i;
        point.yValue = <number>point.y;
        point.series = this;
        if (isNullOrUndefined(point.xValue)) {
            return;
        }
        // To find the min, max for the axis range.
        this.xMin = Math.min(this.xMin, point.xValue);
        this.xMax = Math.max(this.xMax, point.xValue);
        this.xData.push(point.xValue);
    }
    /**
     * Retrieves the data point at the specified index with the given text mapping name and x-name.
     *
     * @param {number} i - The index of the data point to retrieve.
     * @param {string} textMappingName - The name used to map text data.
     * @param {string} xName - The name used for the x-axis.
     * @returns {Points} - The data point at the specified index.
     * @private
     */
    protected dataPoint(i: number, textMappingName: string, xName: string): Points {
        this.points[i as number] = new Points();
        const point: Points = <Points>this.points[i as number];
        const currentViewData: Object = this.currentViewData[i as number];
        point.rawdata = currentViewData != null ? currentViewData : null;
        const getObjectValueByMappingString: Function = this.enableComplexProperty ? getValue : this.getObjectValue;
        point.x = getObjectValueByMappingString(xName, currentViewData);
        const isDateTime: boolean = this.yAxis.valueType.indexOf('DateTime') > -1;
        point.high = isDateTime ? new Date(getObjectValueByMappingString(this.high, currentViewData)) :
            getObjectValueByMappingString(this.high, currentViewData);
        point.low = isDateTime ? new Date(getObjectValueByMappingString(this.low, currentViewData)) :
            getObjectValueByMappingString(this.low, currentViewData);
        point.open = isDateTime ? new Date(getObjectValueByMappingString(this.open, currentViewData)) :
            getObjectValueByMappingString(this.open, currentViewData);
        point.close = isDateTime ? new Date(getObjectValueByMappingString(this.close, currentViewData)) :
            getObjectValueByMappingString(this.close, currentViewData);
        point.volume = isDateTime ? new Date(getObjectValueByMappingString(this.volume, currentViewData)) :
            getObjectValueByMappingString(this.volume, currentViewData);
        point.interior = getObjectValueByMappingString(this.pointColorMapping, currentViewData) as string;
        if (this instanceof Series) {
            if (this.errorBar.visible) {
                point.errorBarColor = getObjectValueByMappingString(this.errorBar.errorBarColorMapping, currentViewData) as string;
                point.verticalError = typeof this.errorBar.verticalError == 'string' ? getObjectValueByMappingString(this.errorBar.verticalError, currentViewData) : this.errorBar.verticalError;
                point.horizontalError = typeof this.errorBar.horizontalError == 'string' ? getObjectValueByMappingString(this.errorBar.horizontalError, currentViewData) : this.errorBar.horizontalError;
                point.verticalNegativeError = typeof this.errorBar.verticalNegativeError == 'string' ? getObjectValueByMappingString(this.errorBar.verticalNegativeError, currentViewData) : this.errorBar.verticalNegativeError;
                point.verticalPositiveError = typeof this.errorBar.verticalPositiveError == 'string' ? getObjectValueByMappingString(this.errorBar.verticalPositiveError, currentViewData) : this.errorBar.verticalPositiveError;
                point.horizontalNegativeError = typeof this.errorBar.horizontalNegativeError == 'string' ? getObjectValueByMappingString(this.errorBar.horizontalNegativeError, currentViewData) : this.errorBar.horizontalNegativeError;
                point.horizontalPositiveError = typeof this.errorBar.horizontalPositiveError == 'string' ? getObjectValueByMappingString(this.errorBar.horizontalPositiveError, currentViewData) : this.errorBar.horizontalPositiveError;
            }
            point.y = isDateTime ? new Date(getObjectValueByMappingString(this.yName, currentViewData)) :
                getObjectValueByMappingString(this.yName, currentViewData);
            point.size = getObjectValueByMappingString(this.size, currentViewData);
            point.text = getObjectValueByMappingString(textMappingName, currentViewData) as string;
            point.tooltip = getObjectValueByMappingString(this.tooltipMappingName, currentViewData) as string;
            if (this.isAdvancedColorSupported()) {
                this.rangeColorName = this.colorName.length > 0 ? this.colorName : this.yName;
                point.colorValue = getObjectValueByMappingString(this.rangeColorName, currentViewData);
                point.interior = this.getPointFillColor(point.interior, point.colorValue);
            }
        }
        return point;
    }

    /**
     * PERF: the default rangeColorSettings holds one empty entry, which can never match a value
     * (the comparison with an undefined start / end is always false). Only entries with a real range need per-point colors.
     *
     * @returns {boolean} - true when a range color entry can actually change a point color.
     */
    private isRangeColorActive(): boolean {
        if (!this.isAdvancedColorSupported()) {
            return false;
        }
        for (const rangeMap of this.chart.rangeColorSettings) {
            if (!isNullOrUndefined(rangeMap.start) || !isNullOrUndefined(rangeMap.end)) {
                return true;
            }
        }
        return false;
    }

    private isAdvancedColorSupported(): boolean {
        if (isNullOrUndefined(this.isAdvancedColor)) {
            if (this.chart.rangeColorSettings && this.chart.rangeColorSettings.length > 0 &&
                (this.chart.series[0].type === 'Column' || this.chart.series[0].type === 'Bar' ||
                    this.chart.series[0].type === 'Scatter' || this.chart.series[0].type === 'Bubble')) {
                this.isAdvancedColor = true;
            } else {
                this.isAdvancedColor = false;
            }
        }
        return this.isAdvancedColor;
    }

    private getPointFillColor(pointFill: string, value: number): string {
        let color: string = pointFill;
        if (value && this.chart.rangeColorSettings && this.chart.rangeColorSettings.length > 0) {
            for (const rangeMap of this.chart.rangeColorSettings) {
                if (value >= rangeMap.start && value <= rangeMap.end) {
                    if (rangeMap.colors.length > 1) {
                        color = getColorByValue(rangeMap, value);
                    } else {
                        color = rangeMap.colors[0];
                    }
                }
            }
        }
        return color;
    }

    /**
     * Pushes a category point to the data collection.
     *
     * @param {string} mappingName - The name of the mapping.
     * @param {Object} data - The data to be pushed.
     * @returns {Object} - The data point at the specified index.
     * @private
     */
    public getObjectValue(mappingName: string, data: Object): Object {
        return data[mappingName as string];
    }
    /**
     * Sets the specified data point as an empty point at the given index.
     *
     * @private
     * @param {Points} point - The data point to set as empty.
     * @param {number} i - The index of the data point.
     * @returns {void}
     */
    public setEmptyPoint(point: Points, i: number): void {
        const xIsNull: boolean = isNullOrUndefined(point.x);
        // findVisibility also records y min/max, yData, box plot values and bubble size, so it must run for every point.
        const isEmptyByVisibility: boolean = this.findVisibility(point);
        const series: Series = this as unknown as Series;
        // The null X handling (xValueMode) is applicable only for a Category axis; other axes keep the default empty point behavior.
        const isCategoryAxis: boolean = !!this.xAxis && this.xAxis.valueType === 'Category';
        const outOfPolarRange: boolean = isEmptyByVisibility && point.isPointInRange === false;
        const yIsEmpty: boolean = isCategoryAxis ? (outOfPolarRange || this.isYValueEmpty(point)) : isEmptyByVisibility;

        /*
        * When X is null, Gap and Drop must not apply the Y empty-point mode.
        *
        * Gap:
        * Keep the category position, but do not render the point.
        *
        * Drop:
        * Remove the point and its category position.
        */
        if (isCategoryAxis && xIsNull && !isNullXShown(series)) {
            point.isEmpty = false;
            point.visible = false;
            if (this instanceof Series) {
                // keep yData indexed by the original point index, so later values are not shifted by the filtered point
                this.yData[i as number] = null;
            }
            return null;
        }

        /*
        * A valid Y value must remain unchanged.
        *
        * This includes:
        * x: null, y: 60, xValueMode: Show
        */
        if (!yIsEmpty) {
            point.isEmpty = false;
            point.visible = true;
            if (this instanceof Series && this.seriesType === 'XY' && this.yData[i as number] === undefined) {
                this.yData[i as number] = point.yValue;
            }
            return null;
        }

        /*
        * The Y empty-point mode is processed only when:
        *
        * 1. X is valid and Y is empty, or
        * 2. X is null, xValueMode is Show and Y is empty.
        */
        point.isEmpty = true;

        const mode: EmptyPointMode = this instanceof Series && point.isPointInRange ?
            (this as Series).emptyPointSettings.mode : 'Drop';

        switch (mode) {
        case 'Zero':
            point.visible = true;

            if (this instanceof Series && this.seriesType.indexOf('HighLow') > -1) {
                point.high = point.low = 0;

                if (this.seriesType.indexOf('HighLowOpenClose') > -1) {
                    point.open = point.close = 0;
                }
            } else {
                point.y = point.yValue = this.yData[i as number] = 0;
            }
            break;

        case 'Average':
            if (this instanceof Series) {
                if (this.seriesType.indexOf('HighLow') > -1) {
                    point.high = isNullOrUndefined(point.high) || isNaN(+point.high) ?
                        this.getAverage(this.high, i) : point.high;
                    point.low = isNullOrUndefined(point.low) || isNaN(+point.low) ?
                        this.getAverage(this.low, i) : point.low;

                    if (this.seriesType.indexOf('HighLowOpenClose') > -1) {
                        point.open = isNullOrUndefined(point.open) || isNaN(+point.open) ?
                            this.getAverage(this.open, i) : point.open;
                        point.close = isNullOrUndefined(point.close) || isNaN(+point.close) ?
                            this.getAverage(this.close, i) : point.close;
                    }
                } else {
                    point.y = point.yValue = this.yData[i as number] = this.getAverage(this.yName, i);
                }
            }

            point.visible = true;
            break;

        case 'Drop':
        case 'Gap':
            this.yData[i as number] = null;
            point.visible = false;
            break;
        }
    }

    private isYValueEmpty(point: Points): boolean {
        const type: SeriesValueType = this instanceof Series ? this.seriesType : 'HighLowOpenClose';

        switch (type) {
        case 'XY':
            return isNullOrUndefined(point.y) || isNaN(+point.y);
        case 'HighLow':
            return isNullOrUndefined(point.low) || isNaN(+point.low) ||
                isNullOrUndefined(point.high) || isNaN(+point.high);
        case 'HighLowOpenClose':
            return isNullOrUndefined(point.low) || isNaN(+point.low) ||
                isNullOrUndefined(point.open) || isNaN(+point.open) ||
                isNullOrUndefined(point.close) || isNaN(+point.close) ||
                isNullOrUndefined(point.high) || isNaN(+point.high);
        case 'BoxPlot':
            return !(point.y as number[] || []).some((value: number) => {
                return !isNullOrUndefined(value) && !isNaN(value);
            });
        }
    }

    private findVisibility(point: Points): boolean {
        const type: SeriesValueType = this instanceof Series ? this.seriesType : 'HighLowOpenClose';
        let yValues: number[];
        const yAxisMin: number = <number>this.yAxis.minimum;
        const yAxisMax: number = <number>this.yAxis.maximum;
        const nullXShown: boolean = isNullXShown(this as unknown as Series);
        switch (type) {
        case 'XY':
            if (this.chart.chartAreaType === 'PolarRadar' && ((!isNullOrUndefined(yAxisMin) && point.yValue < yAxisMin) ||
                    (!isNullOrUndefined(yAxisMax) && point.yValue > yAxisMax))) {
                point.isPointInRange = false;
                return true;
            }
            this.setXYMinMax(point.yValue);
            this.yData.push(point.yValue);
            if (this instanceof Series && this.type === 'Bubble') {
                this.sizeMax = Math.max(this.sizeMax, (isNullOrUndefined(<number>point.size) || isNaN(+point.size)) ? this.sizeMax
                    : <number>point.size);
            }
            return (isNullOrUndefined(point.x) && !nullXShown) || (isNullOrUndefined(point.y) || isNaN(+point.y));
        case 'HighLow':
            this.setHiloMinMax(<number>point.high, <number>point.low);
            return (isNullOrUndefined(point.x) && !nullXShown) || (isNullOrUndefined(point.low) || isNaN(+point.low)) ||
                    (isNullOrUndefined(point.high) || isNaN(+point.high));
        case 'HighLowOpenClose':
            this.setHiloMinMax(<number>point.high, <number>point.low);
            return (isNullOrUndefined(point.x) && !nullXShown) || (isNullOrUndefined(point.low) || isNaN(+point.low)) ||
                    (isNullOrUndefined(point.open) || isNaN(+point.open)) || (isNullOrUndefined(point.close) || isNaN(+point.close))
                    || (isNullOrUndefined(point.high) || isNaN(+point.high));
        case 'BoxPlot':
            yValues = (point.y as number[] || [null]).filter((value: number) => {
                return !isNullOrUndefined(value) && !isNaN(value);
            }).sort((a: number, b: number) => {
                return a - b;
            });
            point.y = yValues;
            this.yMin = Math.min(this.yMin, Math.min(...yValues));
            this.yMax = Math.max(this.yMax, Math.max(...yValues));
            return !yValues.length;
        }
    }
    /**
     * To get Y min max for the provided point seriesType XY.
     *
     * @param {number} yValue - The y value used to determine the minimum and maximum values for the x and y coordinates.
     * @returns {void}
     */
    private setXYMinMax(yValue: number): void {
        const isLogAxis: boolean = (this.yAxis.valueType === 'Logarithmic' || this.xAxis.valueType === 'Logarithmic');
        const isNegativeValue: boolean = yValue < 0 || this.yAxis.rangePadding === 'None';
        let seriesMinY: number;
        if (this.isRectTypeSeries && !setRange(this.yAxis)) {
            seriesMinY = ((isLogAxis ? (yValue) : isNegativeValue ? yValue : 0));
        } else {
            seriesMinY = yValue;
        }
        this.yMin = isLogAxis ?
            Math.min(this.yMin, (isNullOrUndefined(seriesMinY) || isNaN(seriesMinY) || (seriesMinY === 0) ||
                (seriesMinY.toString() === '0') || (seriesMinY.toString() === '')) ? this.yMin : seriesMinY) :
            Math.min(this.yMin, (isNullOrUndefined(seriesMinY) || isNaN(seriesMinY)) ? this.yMin : seriesMinY);
        this.yMax = Math.max(this.yMax, (isNullOrUndefined(yValue) || isNaN(yValue)) ? this.yMax : yValue);
    }
    /**
     * Sets the minimum and maximum values for the high and low values.
     *
     * @private
     * @param {number} high - The high value used to determine the maximum value.
     * @param {number} low - The low value used to determine the minimum value.
     * @returns {void}
     */
    private setHiloMinMax(high: number, low: number): void {
        this.yMin = Math.min(this.yMin, Math.min((isNullOrUndefined(low) || isNaN(low)) ? this.yMin : low,
                                                 (isNullOrUndefined(high) || isNaN(high)) ? this.yMin : high));
        this.yMax = Math.max(this.yMax, Math.max((isNullOrUndefined(low) || isNaN(low)) ? this.yMax : low,
                                                 (isNullOrUndefined(high) || isNaN(high)) ? this.yMax : high));
    }
    /**
     * Finds the type of the series.
     *
     * @private
     * @returns {void}
     */
    private getSeriesType(): void {
        let type: SeriesValueType;
        if (this instanceof Series) {
            const seriesType: string = this.chart.chartAreaType === 'PolarRadar' ? this.drawType : this.type;
            if (seriesType) {
                switch (seriesType) {
                case 'RangeColumn':
                case 'RangeArea':
                case 'RangeStepArea':
                case 'SplineRangeArea':
                case 'Hilo':
                    type = 'HighLow';
                    break;
                case 'HiloOpenClose':
                case 'Candle':
                    type = 'HighLowOpenClose';
                    break;
                case 'BoxAndWhisker':
                    type = 'BoxPlot';
                    break;
                default:
                    type = 'XY';
                }
            }
        }
        this.seriesType = type;
    }
    /**
     * Pushes category data into the series points.
     *
     * @param {Points} point - The point to which category data will be pushed.
     * @param {number} index - The index of the data point.
     * @param {string} pointX - The x-value of the point.
     * @returns {void}
     * @private
     */
    protected pushCategoryData(point: Points, index: number, pointX: string): void {
        if (!this.chart.tooltip.shared && !this.visible) {
            return null;
        }

        this.xAxis.isDropFinalized = false;

        let key: string = isNullOrUndefined(pointX) ? '\u0000' + pointX : pointX;

        // Null X handling is applicable only for a Category axis (not DateTimeCategory).
        if (isNullOrUndefined(point.x) && this.xAxis.valueType === 'Category') {
            if (isNullXDropped(this as unknown as Series)) {
                point.xValue = undefined;
                return null;
            }

            if (isNullXShown(this as unknown as Series)) {
                const xValueText: string = (this instanceof Series && this.emptyPointSettings.xValueText) || '';
                key = '\u0000' + xValueText;
                pointX = xValueText;
            } else {
                // xValueMode Gap keeps one shared empty category slot; setEmptyPoint keeps the point invisible.
                key = '\u0000Gap';
                pointX = null;
            }
        }

        if (!this.xAxis.isIndexed) {
            if (this.xAxis.indexLabels[key as string] === undefined) {
                this.xAxis.indexLabels[key as string] = this.xAxis.labels.length;
                this.xAxis.labels.push(pointX);
            }

            point.xValue = this.xAxis.indexLabels[key as string];
        } else {
            if (this.xAxis.labels[index as number]) {
                this.xAxis.labels[index as number] += ', ' + pointX;
            } else {
                this.xAxis.labels.push(pointX);
            }

            point.xValue = index;
        }
    }
    /**
     * Gets the average value of a member in the specified data array or current view data.
     *
     * @param {string} member - The member whose average is to be calculated.
     * @param {number} i - The index of the data point.
     * @param {Object} data - The data array from which to calculate the average. Defaults to the current view data.
     * @returns {number} - The average value of the specified member.
     */
    private getAverage(member: string, i: number, data: Object = this.currentViewData): number {
        const previous: number = data[i - 1] ? (data[i - 1][member as string] || 0) : 0;
        const next: number = data[i + 1] ? (data[i + 1][member as string] || 0) : 0;
        return (previous + next) / 2;
    }

    /**
     * Refreshes the data manager for the provided chart.
     *
     * @param {Chart} chart - The chart whose data manager is to be refreshed.
     * @returns {void}
     * @private
     */
    public refreshDataManager(chart: Chart): void {
        this.chart = chart;
        let dataSource: Object | DataManager;
        const isAngular: string = 'isAngular';
        if (chart[isAngular as string]) {
            dataSource = Object.keys(this.dataSource).length ? this.dataSource : chart.dataSource;
        } else {
            dataSource = this.dataSource || chart.dataSource;
        }
        if (isColumnData(dataSource)) {
            // A column data source is read locally; a query applies to DataManager sources only.
            this.dataManagerSuccess({ result: dataSource, count: getDataLength(dataSource) }, false);
            return;
        }
        if (!(dataSource instanceof DataManager) && isNullOrUndefined(this.query)) {
            this.dataManagerSuccess({ result: dataSource, count: (dataSource as Object[]).length }, false);
            return;
        }

        const dataManager: Promise<Object> = this.dataModule.getData(this.dataModule.generateQuery().requiresCount());
        dataManager.then((e: { result: Object, count: number }) => this.dataManagerSuccess(e));

    }

    private dataManagerSuccess(e: { result: Object, count: number }, isRemoteData: boolean = true): void {
        this.columnSource = null;
        this.columnRowsReady = false;
        this.currentViewData = e.count ? e.result : [];
        this.chart.allowServerDataBinding = false;
        if (this instanceof Series) {
            if (this.chart.stockChart) {
                if (isColumnData(this.currentViewData)) {
                    this.currentViewData = columnsToRows(this.currentViewData);
                }
                (this.chart.stockChart.series[this.index] as StockSeries).localData = this.currentViewData;
            }
            const argsData: ISeriesRenderEventArgs = {
                name: seriesRender, series: this, data: this.currentViewData, fill: this.interior
            };
            this.chart.trigger(seriesRender, argsData);
            this.interior = argsData.fill;
            this.currentViewData = argsData.data;
        }
        if (isColumnData(this.currentViewData)) {
            this.columnSource = this.currentViewData;
            this.currentViewData = [];
            if (this.needsColumnRows()) {
                this.materializeColumnRows();
            }
        }
        if (this.chart.stockChart && !(this instanceof Series)) {
            this.columnSource = null;
            const stockChart: Chart['stockChart'] = this.chart.stockChart;
            this.currentViewData = (stockChart.cartesianChart && stockChart.cartesianChart.groupedIndicatorSource()) ||
                stockChart.findCurrentData(
                    (stockChart.series[0] as StockSeries).localData,
                    (stockChart.series[0] as StockSeries).xName
                );
        }
        this.processJsonData();
        this.recordsCount = e.count;
        this.refreshChart(isRemoteData);
    }

    /**
     * Whether the series must read row objects instead of its column data source: without the Boost module, in
     * stock charts, and for types that bin or accumulate the rows (Histogram, Waterfall, Pareto).
     *
     * @returns {boolean} - True when row objects are required.
     */
    private needsColumnRows(): boolean {
        if (!(this instanceof Series) || !this.chart || !this.chart.boostModule || this.chart.stockChart) {
            return true;
        }
        return this.type === 'Histogram' || this.type === 'Waterfall' || this.category === 'Pareto';
    }

    /**
     * Creates the row objects of the column data source in `currentViewData`, for the rendering paths that read rows.
     *
     * @returns {void}
     * @private
     */
    public materializeColumnRows(): void {
        if (this.columnSource && !this.columnRowsReady) {
            this.currentViewData = columnsToRows(this.columnSource);
            this.columnRowsReady = true;
        }
    }

    private refreshChart(isRemoteData: boolean): void {
        const chart: Chart = this.chart;
        if (this instanceof Series) {
            chart.visibleSeriesCount += isRemoteData ? 1 : 0;
        }
        applyGradientsToSeries(chart.svgObject, chart.enableCanvas, chart.visibleSeries, chart.element);
        chart.refreshTechnicalIndicator(this);
        if (this instanceof Series && this.category !== 'TrendLine') {
            for (const trendline of this.trendlines) {
                (trendline as Trendline).setDataSource(this, chart);
            }
        }
        //if (chart.visibleSeries.length === (chart.visibleSeriesCount - chart.indicators.length)) {
        if (chart.visibleSeries.length === (chart.visibleSeriesCount)) {
            chart.refreshBound();
            chart.trigger('loaded', { chart: chart });
            if (this.chart.stockChart && this.chart.stockChart.initialRender) {
                this.chart.stockChart.initialRender = false;
                this.chart.stockChart.stockChartDataManagerSuccess();
            }
        }
        if (this instanceof Series) {
            chart.visibleSeriesCount += isRemoteData ? 0 : 1;
        }
    }

    /**
     * The column data source of the series when `dataSource` is column-oriented, otherwise null.
     *
     * @private
     */
    public columnSource: Object = null;
    /**
     * True when the row objects of the column data source were created in `currentViewData`.
     *
     * @private
     */
    public columnRowsReady: boolean = false;
    /** @private */
    public isBoosted: boolean = false;
    /** @private */
    public boostData: BoostSeriesData = null;
    /** @private */
    public xMin: number;
    /** @private */
    public xMax: number;
    /** @private */
    public yMin: number;
    /** @private */
    public yMax: number;
    /** @private */
    public xAxis: Axis;
    /** @private */
    public yAxis: Axis;
    /** @private */
    public chart: Chart;
    /** @private */
    public currentViewData: Object = [];
    /** @private */
    public clipRect: Rect = new Rect(0, 0, 0, 0);
    /** @private */
    public xData: number[];
    /** @private */
    public yData: number[];
    /** @private */
    public index: number;
    /** @private */
    public dataModule: Data;
    /** @private */
    public points: Points[];
    /** @private */
    public visiblePoints: Points[];
    /** @private */
    public _vpSource: Points[];
    /** @private */
    public _vpLength: number;
    /** @private */
    public _vpDataSource: Object | DataManager;
    /** @private */
    public sortedPointsCache: Points[] = null;
    /** @private */
    public sortedPointsSource: Points[] = null;
    /** @private */
    public sortedPointsLength: number = -1;
    /** @private */
    public dataVersion: number = 0;
    /** @private */
    public seriesType: SeriesValueType = 'XY';
    /** @private */
    public sizeMax: number;
    /** @private */
    private recordsCount: number;
    private isRectTypeSeries: boolean = false;
    public removedPointIndex: number = null;
    /** @private */
    public isLegendClicked: boolean = false;
}

/**
 * The `Series` class is used to configure individual series in a chart.
 *
 * @public
 */

export class Series extends SeriesBase {

    /**
     * The `name` property allows setting a name for the series, which will be displayed in the legend, identifying different series in the chart, especially when multiple series are present.
     *
     * @default ''
     */

    @Property('')
    public name: string;

    /**
     * The data source field that contains the y value.
     *
     * @default ''
     */

    @Property('')
    public yName: string;

    /**
     * Specifies the type of series to be drawn in radar or polar charts.
     * The available options are:
     * * 'Line' - Renders a line series.
     * * 'Column' - Renders a column series.
     * * 'Area' - Renders an area series.
     * * 'Scatter' - Renders a scatter series.
     * * 'Spline' - Renders a spline series.
     * * 'StackingColumn' - Renders a stacking column series.
     * * 'StackingArea' - Renders a stacking area series.
     * * 'RangeColumn' - Renders a range column series.
     * * 'SplineArea' - Renders a spline area series.
     *
     * @default 'Line'
     */
    @Property('Line')
    public drawType: ChartDrawType;

    /**
     * Specifies whether to join the start and end points of a line/area series used in a polar/radar chart to form a closed path.
     *
     * @default true
     */
    @Property(true)
    public isClosed: boolean;

    /**
     * This property is used in financial charts to visualize price movements in stocks.
     * It defines the color of the candle/point when the opening price is less than the closing price.
     *
     * @default null
     */

    @Property(null)
    public bearFillColor: string;

    /**
     * This property is used in financial charts to visualize price movements in stocks.
     * It defines the color of the candle/point when the opening price is higher than the closing price.
     *
     * @default null
     */

    @Property(null)
    public bullFillColor: string;

    /**
     * This property is applicable for the candle series.
     * It enables or disables the visual comparison of the current values with previous values in stock charts.
     *
     * @default false
     */
    @Property(false)
    public enableSolidCandles: boolean;

    /**
     * The data source field that contains the size value for the y-axis.
     *
     * @default ''
     */

    @Property('')
    public size: string;

    /**
     * The `binInterval` property controls the width of each bin and the interval between bins for histogram points.
     *
     * @default null
     * @aspDefaultValueIgnore
     */

    @Property(null)
    public binInterval: number;

    /**
     * Specifies whether to display the normal distribution curve for the histogram series.
     *
     * @default false
     */

    @Property(false)
    public showNormalDistribution: boolean;

    /**
     * This property allows the grouping of series in stacked column and stacked bar charts.
     * Any string value can be assigned to the `stackingGroup` property.
     * Series with the same `stackingGroup` value will be grouped together in the chart.
     *
     * @default ''
     */

    @Property('')
    public stackingGroup: string;

    /**
     * Options for customizing the border of the series.
     > Note that this property is applicable only for `Column` and `Bar` type series.
     */

    @Complex<BorderModel>({ color: null, width: 0 }, Border)
    public border: BorderModel;

    /**
     * Configures the options for displaying series names as inline labels in the chart.
     */
    @Complex<SeriesLabelSettingsModel>({}, SeriesLabelSettings)
    public labelSettings: SeriesLabelSettingsModel;

    /**
     * Options for customizing and displaying the last value in the series.
     */
    @Complex<LastValueLabelSettingsModel>({}, LastValueLabelSettings)
    public lastValueLabel: LastValueLabelSettingsModel;

    /**
     * Sets the opacity of the series, with a value between 0 and 1 where 0 is fully transparent and 1 is fully opaque.
     *
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * The z-order of the series, which controls the stack order of the series. Higher values are drawn on top of lower values.
     *
     * @default 0
     */
    @Property(0)
    public zOrder: number;

    /**
     * Defines the name that specifies the chart series are mutually exclusive and can be overlaid.
     * Series in the same group share the same baseline and location on the corresponding axis.
     *
     * @default ''
     */

    @Property('')
    public groupName: string;


    /**
     * The type of the series determines the visual representation of the data.
     * Available series types include:
     * * Line - Draws a line series.
     * * Column - Draws a column series.
     * * Area - Draws an area series.
     * * Bar - Draws a bar series.
     * * Histogram - Draws a histogram series.
     * * StackingColumn - Draws a stacking column series.
     * * StackingArea - Draws a stacking area series.
     * * StackingBar - Draws a stacking bar series.
     * * StepLine - Draws a step line series.
     * * StepArea - Draws a step area series.
     * * Scatter - Draws a scatter series.
     * * Spline - Draws a spline series.
     * * StackingColumn100 - Draws a 100% stacked column series.
     * * StackingBar100 - Draws a 100% stacked bar series.
     * * StackingArea100 - Draws a 100% stacked area series.
     * * RangeColumn - Draws a range column series.
     * * Hilo - Draws a Hilo series.
     * * HiloOpenClose - Draws a Hilo Open Close series.
     * * Waterfall - Draws a waterfall series.
     * * RangeArea - Draws a range area series.
     * * SplineRangeArea - Draws a spline range area series.
     * * Bubble - Draws a bubble series.
     * * Candle - Draws a candle series.
     * * Polar - Draws a polar series.
     * * Radar - Draws a radar series.
     * * BoxAndWhisker - Draws a box and whisker series.
     * * Pareto - Draws a Pareto series.
     *
     * @default 'Line'
     */

    @Property('Line')
    public type: ChartSeriesType;

    /**
     * Options for displaying and customizing error bars for individual points in a series.
     */
    @Complex<ErrorBarSettingsModel>(null, ErrorBarSettings)
    public errorBar: ErrorBarSettingsModel;

    /**
     * Options for displaying and customizing markers for individual points in a series.
     */
    @Complex<MarkerSettingsModel>(null, MarkerSettings)
    public marker: MarkerSettingsModel;

    /**
     * Options for customizing the Pareto line series, including its appearance and behavior in the chart.
     */
    @Complex<ParetoOptionsModel>(null, ParetoOptions)
    public paretoOptions: ParetoOptionsModel;

    /**
     * Applies a linear gradient fill to the series.
     * The gradient transitions colors along a straight line.
     * When both linearGradient and radialGradient are specified, linearGradient takes precedence.
     *
     * @default null
     */
    @Complex<LinearGradientModel>(null, LinearGradient)
    public linearGradient: LinearGradientModel;
    /**
     * Applies a radial gradient fill to the series.
     * The gradient transitions colors outward from a central point.
     *
     * @default null
     */
    @Complex<RadialGradientModel>(null, RadialGradient)
    public radialGradient: RadialGradientModel;

    /**
     * Customize the drag settings for the series with this property to configure drag behavior in the chart.
     */
    @Complex<DragSettingsModel>({}, DragSettings)
    public dragSettings: DragSettingsModel;

    /**
     * Defines the collection of trendlines used to predict the trend.
     */
    @Collection<TrendlineModel>([], Trendline)
    public trendlines: TrendlineModel[];

    /**
     * Controls whether the tooltip for the chart series is enabled or disabled. Set to true to display tooltips on hover, or false to hide them.
     *
     * @default true
     */
    @Property(true)
    public enableTooltip: boolean;

    /**
     * Number of points at which the series is rendered with WebGL when the Boost module is injected.
     * Set to 0 to disable boost for the series.
     *
     * @default 5000
     */
    @Property(5000)
    public boostThreshold: number;

    /**
     * Enables or disables the display of tooltips for the nearest data point to the cursor for series.
     *
     * @default true
     */
    @Property(true)
    public showNearestTooltip: boolean;

    /**
     * Use this property to define a custom format for how tooltips are displayed.
     * ```html
     * <div id='Chart'></div>
     * ```
     * ```typescript
     * let chart: Chart = new Chart({
     * ...
     *    series: [{
     *           dataSource: data,
     *           xName: 'x',
     *           yName: 'y',
     *           tooltipFormat: '${point.x} : ${point.y}'
     *     }],
     *    tooltip: {
     *       enable: true
     *    }
     * });
     * chart.appendTo('#Chart');
     * ```
     *
     * @default ''
     */
    @Property('')
    public tooltipFormat: string;

    /**
     * The data source field that contains the value to be displayed in the tooltip.
     *
     * @default ''
     */
    @Property('')
    public tooltipMappingName: string;

    /**
     * Specifies the shape of the legend icon for each series.
     * Available shapes for legend:
     * * Circle - Renders a circular icon.
     * * Rectangle - Renders a rectangular icon.
     * * Triangle - Renders a triangular icon.
     * * Diamond - Renders a diamond-shaped icon.
     * * Cross - Renders a cross-shaped icon.
     * * HorizontalLine - Renders a horizontal line icon.
     * * VerticalLine - Renders a vertical line icon.
     * * Pentagon - Renders a pentagon-shaped icon.
     * * InvertedTriangle - Renders an inverted triangle-shaped icon.
     * * SeriesType - Uses the default icon shape based on the series type.
     * * Image - Renders a custom image for the legend icon.
     *
     * @default 'SeriesType'
     */

    @Property('SeriesType')
    public legendShape: LegendShape;

    /**
     * The URL for the image to be displayed as a legend icon.
     > Note that `legendShape` must be set to `Image`.
     *
     * @default ''
     */

    @Property('')
    public legendImageUrl: string;

    /**
     * The `selectionStyle` property is used to specify custom CSS styles for the selected series or points.
     *
     * @default null
     */
    @Property(null)
    public selectionStyle: string;

    /**
     * The `unSelectedStyle` property is used to specify custom CSS styles for the deselected series or points.
     *
     * @default null
     */
    @Property(null)
    public unSelectedStyle: string;

    /**
     * The `nonHighlightStyle` property is used to specify custom CSS styles for the non-highlighted series or points.
     *
     * @default null
     */
    @Property(null)
    public nonHighlightStyle: string;

    /**
     * Specifies the minimum radius for the data points in the series.
     *
     * @default 1
     */
    @Property(1)
    public minRadius: number;

    /**
     * Specifies the maximum radius for the data points in the series.
     *
     * @default 3
     */
    @Property(3)
    public maxRadius: number;

    /**
     * Specifies the type of spline used for rendering.
     * Available options include:
     * * Natural - Renders a natural spline.
     * * Cardinal - Renders a cardinal spline.
     * * Clamped - Renders a clamped spline.
     * * Monotonic - Renders a monotonic spline.
     *
     * @default 'Natural'
     */
    @Property('Natural')
    public splineType: SplineType;
    /**
     * Specifies the tension parameter for cardinal splines. This affects the curvature of the spline.
     *
     * @default 0.5
     */
    @Property(0.5)
    public cardinalSplineTension: number;

    /**
     * Customization options for the appearance of empty points in the series.
     * `null` or `undefined` values are considered empty points.
     */
    @Complex<EmptyPointSettingsModel>(null, EmptyPointSettings)
    public emptyPointSettings: EmptyPointSettingsModel;

    /**
     * If set to true, the mean value for the box and whisker plot will be visible.
     *
     * @default true
     */
    @Property(true)
    public showMean: boolean;

    /**
     * Specifies the box plot mode for the box and whisker chart series.
     * The available modes are:
     * Exclusive - Renders the series based on the exclusive mode.
     * Inclusive - Renders the series based on the inclusive mode.
     * Normal - Renders the series based on the normal mode.
     *
     * @default 'Normal'
     */
    @Property('Normal')
    public boxPlotMode: BoxPlotMode;

    /**
     * Specifies whether to display outliers in the Box and Whisker chart.
     *
     * If set to `true`, outliers will be displayed as individual points beyond the whiskers, representing data points that significantly differ from the rest of the dataset.
     * If set to `false`, outliers will be hidden, and only the box, median, and whiskers will be rendered.
     *
     * Outliers are typically used to identify extreme values in statistical data representation.
     *
     * @default true
     */
    @Property(true)
    public showOutliers: boolean;

    /**
     * The `columnWidth` property can be used to customize the width of the columns in a column series.
     > Note that if the series type is histogram, the default value is 1; otherwise, it is 0.7.
     *
     * @default null
     * @aspDefaultValueIgnore
     * @blazorDefaultValue Double.NaN
     */
    @Property(null)
    public columnWidth: number;

    /**
     * To render the column series points with a specific column width in pixels.
     *
     * @default null
     * @aspDefaultValueIgnore
     * @blazorDefaultValue Double.NaN
     */
    @Property(null)
    public columnWidthInPixel: number;

    /**
     * Defines the shape of the data in a column and bar chart.
     * Available shapes are:
     * * Rectangle: Displays the data in a column and bar chart with a rectangular shape.
     * * Cylinder: Displays the data in a column and bar chart with a cylindrical shape.
     *
     * @default 'Rectangle'
     */
    @Property('Rectangle')
    public columnFacet: ShapeType;

    /**
     * This property determines the space between columns in a column or bar chart.
     > Note that it takes a value from 0 to 1.
     *
     * @default 0
     */
    @Property(0)
    public columnSpacing: number;


    /**
     * Defines the visual representation of negative changes in waterfall charts.
     *
     * @default '#C64E4A'
     */
    @Property('#C64E4A')
    public negativeFillColor: string;

    /**
     * Defines the visual representation of summaries in waterfall charts.
     *
     * @default '#4E81BC'
     */
    @Property('#4E81BC')
    public summaryFillColor: string;

    /**
     * Defines the collection of indexes for the intermediate summary columns in waterfall charts.
     *
     * @default []
     * @aspType int[]
     */
    @Property()
    public intermediateSumIndexes: number[];

    /**
     * Defines the collection of indexes for the overall summary columns in waterfall charts.
     *
     * @default []
     * @aspType int[]
     */
    @Property()
    public sumIndexes: number[];

    /**
     * The `step` property can be used to change the position of the steps in step line, step area, and step range area chart types.
     * * Left: Steps start from the left side of the 2nd point.
     * * Center: Steps start between the data points.
     * * Right: Steps start from the right side of the 1st point.
     *
     * @default 'Left'
     */
    @Property('Left')
    public step: StepPosition;

    /**
     * When set to true, the step series will be rendered without the vertical lines (risers) connecting the horizontal steps.
     > Note this property is only applicable to step series.
     *
     * @default false
     */
    @Property(false)
    public noRisers: boolean;

    /**
     * Options to improve accessibility for series elements.
     */
    @Complex<SeriesAccessibilityModel>({}, SeriesAccessibility)
    public accessibility: SeriesAccessibilityModel;

    /**
     * Specifies the appearance of the line connecting adjacent points in waterfall charts.
     */

    @Complex<ConnectorModel>({ color: 'black', width: 2 }, Connector)
    public connector: ConnectorModel;


    /**
     * The `cornerRadius` property specifies the radius for the corners of the column series points to create a rounded appearance in the chart.
     */
    @Complex<CornerRadiusModel>(null, CornerRadius)
    public cornerRadius: CornerRadiusModel;

    public visibleSeriesCount: number = 0;
    /** @private */
    public position: number;
    /** @private */
    public rectCount: number;
    /** @private */
    public dropSlots: DropSlotMap;
    /** @private */
    public sideBySideScale: number;
    /** @private */
    public seriesElement: Element;
    /** @private */
    public errorBarElement: Element;
    /** @private */
    public symbolElement: Element;
    /** @private */
    public shapeElement: Element;
    /** @private */
    public textElement: Element;
    /** @private */
    public lastValueLabelElement: Element;
    /** @private */
    public seriesLabelTextElement: Element;
    /** @private */
    public pathElement: Element;
    /** @private */
    public sourceIndex: number;
    /** @private */
    public category: SeriesCategories = 'Series';
    /** @private */
    public isRectSeries: boolean = false;
    /** @private */
    public clipRectElement: Element;
    /** @private */
    public stackedValues: StackValues;
    /** @private */
    public interior: string;
    /** @private */
    public histogramValues: IHistogramValues;
    /** @private */
    public drawPoints: ControlPoints[] = [];
    /** @private PERF: spline control points are computed on demand from these instead of for every data point. */
    public splineCache: { points: Points[], coefficients: number[], hasEmpty: boolean } = null;
    /** @private */
    public lowDrawPoints: ControlPoints[] = [];
    /** @private */
    public delayedAnimation: boolean = false;
    /** @private */
    public gradientId: string;
    /** @private */
    public rangeColorName: string = this.colorName.length > 0 ? this.colorName : this.yName;
    /** @private */
    public liveCompleteData: Object[];
    constructor(parent: any, propName: string, defaultValue: Object, isArray?: boolean) {
        super(parent, propName, defaultValue, isArray);
    }
    /** @private */
    public currentData: Array<number | string> = [];

    /**
     * Refresh the axis label.
     *
     * @returns {void}
     * @private
     */
    public refreshAxisLabel(): void {
        if (this.xAxis.valueType.indexOf('Category') === -1) {
            return null;
        }
        this.xAxis.labels = [];
        this.xAxis.indexLabels = {};
        const option: DateFormatOptions = {
            skeleton: 'full',
            type: 'dateTime'
        };
        const dateParser: Function = this.chart.intl.getDateParser(option);
        const dateFormatter: Function = this.chart.intl.getDateFormat(option);
        for (const item of this.xAxis.series) {
            if (item.visible && item.category !== 'TrendLine') {
                item.xMin = Infinity; item.xMax = -Infinity;
                for (const point of item.points) {
                    item.pushCategoryData(point, point.index, this.xAxis.valueType === 'DateTimeCategory' ? Date.parse(dateParser(dateFormatter(point.x))).toString() : <string>point.x);
                    item.xMin = Math.min(item.xMin, point.xValue);
                    item.xMax = Math.max(item.xMax, point.xValue);
                }
            }
        }
    }
    /**
     * To get the series collection.
     *
     * @returns {void}
     * @private
     */

    public findSeriesCollection(column: Column, row: Row, isStack: boolean): Series[] {
        const seriesCollection: Series[] = [];
        for (const rowAxis of row.axes) {
            for (const rowSeries of rowAxis.series) {
                for (const axis of column.axes) {
                    for (const series of axis.series) {
                        if (series === rowSeries && series.visible && this.rectSeriesInChart(series, isStack)) {
                            seriesCollection.push(series);
                        }
                    }
                }
            }
        }
        return seriesCollection;
    }
    /**
     * Checks if the series in the chart are rectangular.
     *
     * @param {Series} series - The series to be checked.
     * @param {boolean} isStack - Specifies whether the series are stacked.
     * @returns {boolean} - Returns true if the series in the chart are rectangular, otherwise false.
     */
    private rectSeriesInChart(series: Series, isStack: boolean): boolean {
        const type: string = (series.type).toLowerCase();
        return (
            type.indexOf('column') !== -1 || type.indexOf('bar') !== -1 || type.indexOf('histogram') !== -1 ||
            type.indexOf('hiloopenclose') !== -1 || type.indexOf('candle') !== -1 || type.indexOf('pareto') !== -1 ||
            type.indexOf('hilo') !== -1 || series.drawType.indexOf('Column') !== -1 ||
            type.indexOf('waterfall') !== -1 || type.indexOf('boxandwhisker') !== -1 || isStack
        );
    }
    /**
     * Calculates the stacked value for the chart.
     *
     * @param {boolean} isStacking100 - Specifies whether the stacking is 100%.
     * @param {Chart} chart - The chart for which the stacked value is calculated.
     * @returns {void}
     * @private
     */
    public calculateStackedValue(isStacking100: boolean, chart: Chart): void {
        for (const columnItem of chart.columns) {
            for (const item of chart.rows) {
                this.calculateStackingValues(this.findSeriesCollection(<Column>columnItem, <Row>item, true), isStacking100);
            }
        }
    }



    private calculateStackingValues(seriesCollection: Series[], isStacking100: boolean): void {
        let startValues: number[];
        let endValues: number[];
        let yValues: number[] = [];
        const lastPositive: number[] = [];
        const lastNegative: number[] = [];
        let stackingGroup: string;
        let lastValue: number;
        let value: number;
        let frequencies: number[] = [];

        if (isStacking100) {
            frequencies = <number[]>this.findFrequencies(seriesCollection);
        }

        const groupingValues: string[] = [];
        let visiblePoints: Points[] = [];

        for (let i: number = 0; i < seriesCollection.length; i++) {
            const series: Series = seriesCollection[i as number];

            if (!groupingValues[series.stackingGroup]) {
                groupingValues[series.stackingGroup] = [];
                groupingValues[series.stackingGroup].push(series);
            } else if (groupingValues[series.stackingGroup] !== undefined) {
                groupingValues[series.stackingGroup].push(series);
            }
        }

        const keys: string[] = Object.keys(groupingValues);

        for (let k: number = 0; k < keys.length; k++) {
            const stackingSeies: Series[] = [];
            const stackedValues: number[] = [];
            const groupedSeriesCollection: Series[] = groupingValues[keys[k as number]];

            for (const series of groupedSeriesCollection) {
                if (series.type.indexOf('Stacking') !== -1 ||
                    (series.drawType.indexOf('Stacking') !== -1 && series.chart.chartAreaType === 'PolarRadar')) {
                    stackingGroup = series.type.indexOf('StackingArea') !== -1 ? 'StackingArea100' :
                        series.type.indexOf('StackingLine') !== -1 ? 'StackingLine100' : series.stackingGroup;

                    if (series.type.indexOf('100') !== -1) {
                        isStacking100 = true;
                        frequencies = [];
                        frequencies = this.findFrequencies(groupedSeriesCollection);
                    } else {
                        isStacking100 = false;
                    }

                    if (!lastPositive[stackingGroup as string]) {
                        lastPositive[stackingGroup as string] = [];
                        lastNegative[stackingGroup as string] = [];
                    }
                    if (series.isBoosted && series.boostData) {
                        this.stackBoostedSeries(series, lastPositive[stackingGroup as string], lastNegative[stackingGroup as string],
                                                isStacking100 ? frequencies[stackingGroup as string] : null);
                        continue;
                    }
                    yValues = series.yData;
                    startValues = [];
                    endValues = [];
                    stackingSeies.push(series);
                    visiblePoints = this.getStackPoints(series);

                    for (let j: number = 0, pointsLength: number = visiblePoints.length; j < pointsLength; j++) {
                        const point: Points = visiblePoints[j as number];
                        // Renderers read stacked values by the renumbered (filtered) index, yData by the original index.
                        const pointIndex: number = j;

                        lastValue = 0;
                        value = +yValues[point.index];

                        if (lastPositive[stackingGroup as string][point.xValue] === undefined) {
                            lastPositive[stackingGroup as string][point.xValue] = 0;
                        }

                        if (lastNegative[stackingGroup as string][point.xValue] === undefined) {
                            lastNegative[stackingGroup as string][point.xValue] = 0;
                        }

                        if (isStacking100) {
                            value = value / frequencies[stackingGroup as string][point.xValue] * 100;
                            value = !isNaN(value) ? value : 0;
                            point.percentage = +(value.toFixed(2));
                        } else {
                            stackedValues[pointIndex as number] = stackedValues[pointIndex as number] ?
                                stackedValues[pointIndex as number] + Math.abs(value) : Math.abs(value);
                        }

                        if (value >= 0) {
                            lastValue = lastPositive[stackingGroup as string][point.xValue];
                            lastPositive[stackingGroup as string][point.xValue] += value;
                        } else {
                            lastValue = lastNegative[stackingGroup as string][point.xValue];
                            lastNegative[stackingGroup as string][point.xValue] += value;
                        }

                        startValues[pointIndex as number] = lastValue;
                        endValues[pointIndex as number] = value + lastValue;

                        if (isStacking100 && endValues[pointIndex as number] > 100) {
                            endValues[pointIndex as number] = 100;
                        }
                    }

                    series.stackedValues = new StackValues(startValues, endValues);

                    const isLogAxis: boolean = series.yAxis.valueType === 'Logarithmic';
                    const isColumnBarType: boolean =
                        series.type.indexOf('Column') !== -1 || series.type.indexOf('Bar') !== -1;

                    series.yMin = isLogAxis && isColumnBarType && series.yMin < 1 ? series.yMin :
                        series.yAxis.startFromZero && series.yAxis.rangePadding === 'Auto' && series.yMin >= 0 ?
                            0 : parseFloat(arrayMin(isStacking100 ? startValues : endValues).toFixed(10));

                    series.yMax = arrayMax(endValues);

                    if (series.yMin > arrayMin(endValues)) {
                        series.yMin = isStacking100 ? -100 :
                            isLogAxis && isColumnBarType && series.yMin < 1 ? series.yMin : arrayMin(endValues);
                    }

                    if (series.yMax < arrayMax(startValues)) {
                        series.yMax = 0;
                    }
                }
            }

            this.findPercentageOfStacking(stackingSeies, stackedValues, isStacking100);
        }
    }
    private stackBoostedSeries(series: Series, lastPositive: number[], lastNegative: number[], frequencies: number[]): void {
        const data: BoostSeriesData = series.boostData;
        const start: Float64Array = new Float64Array(data.length);
        const end: Float64Array = new Float64Array(data.length);
        let min: number = Infinity; let max: number = -Infinity;
        const isLine: boolean = series.type.indexOf('Line') !== -1;
        for (let i: number = 0; i < data.length; i++) {
            let value: number = data.y[i as number];
            if (value !== value) { start[i as number] = end[i as number] = NaN; continue; }
            const x: number = data.x[i as number];
            if (lastPositive[x as number] === undefined) { lastPositive[x as number] = 0; }
            if (lastNegative[x as number] === undefined) { lastNegative[x as number] = 0; }
            if (frequencies) {
                value = value / frequencies[x as number] * 100;
                value = !isNaN(value) ? value : 0;
            }
            let last: number;
            if (value >= 0) {
                last = lastPositive[x as number]; lastPositive[x as number] += value;
            } else {
                last = lastNegative[x as number]; lastNegative[x as number] += value;
            }
            start[i as number] = last;
            end[i as number] = frequencies && value + last > 100 ? 100 : value + last;
            if (end[i as number] < min) { min = end[i as number]; }
            if (end[i as number] > max) { max = end[i as number]; }
            if (!isLine) {
                if (last < min) { min = last; }
                if (last > max) { max = last; }
            }
        }
        data.stackStart = start; data.stackEnd = end;
        data.stackVersion = (data.stackVersion || 0) + 1;
        series.stackedValues = new StackValues(<number[]><unknown>start, <number[]><unknown>end);
        series.yMin = min === Infinity ? 0 : min;
        series.yMax = max === -Infinity ? 0 : max;
    }
    /**
     * Returns the points that take part in stacking, without renumbering them.
     *
     * @param {Series} series - The stacking series.
     * @returns {Points[]} - Points that are not filtered out by null-X handling.
     */
    private getStackPoints(series: Series): Points[] {
        return series.points.filter((point: Points) => !(isNullOrUndefined(point.x) && !isNullXShown(series)));
    }
    private findPercentageOfStacking(stackingSeies: Series[], values: number[], isStacking100: boolean): void {
        for (const item of stackingSeies) {
            if (isStacking100) {
                return null;
            }
            const itemPoints: Points[] = this.getStackPoints(item);
            for (let k: number = 0, count: number = itemPoints.length; k < count; k++) {
                const point: Points = itemPoints[k as number];
                point.percentage = Math.abs(+(<number>point.y / values[k as number] * 100).toFixed(2));
            }
        }
    }
    private findFrequencies(seriesCollection: Series[]): number[] {
        const frequencies: number[] = [];
        let stackingGroup: string;
        let visiblePoints: Points[] = [];
        for (const series of seriesCollection) {
            series.yAxis.isStack100 = series.type.indexOf('100') !== -1 ? true : false;
            visiblePoints = this.getStackPoints(series);
            if (series.type.indexOf('Stacking') !== -1) {
                stackingGroup = (series.type.indexOf('StackingArea') !== -1) ? 'StackingArea100' :
                    (series.type.indexOf('StackingLine') !== -1) ? 'StackingLine100' : series.stackingGroup;
                if (!frequencies[stackingGroup as string]) {
                    frequencies[stackingGroup as string] = [];
                }
                if (series.isBoosted && series.boostData) {
                    const boosted: BoostSeriesData = series.boostData;
                    for (let j: number = 0; j < boosted.length; j++) {
                        const yv: number = boosted.y[j as number];
                        if (yv !== yv) { continue; }
                        const key: number = boosted.x[j as number];
                        frequencies[stackingGroup as string][key as number] =
                            (frequencies[stackingGroup as string][key as number] || 0) + Math.abs(yv);
                    }
                    continue;
                }
                for (let j: number = 0, pointsLength: number = visiblePoints.length; j < pointsLength; j++) {
                    if (frequencies[stackingGroup as string][visiblePoints[j as number].xValue] === undefined) {
                        frequencies[stackingGroup as string][visiblePoints[j as number].xValue] = 0;
                    }
                    const point: Points = visiblePoints[j as number];
                    const yValue: number = series.yData[point.index];

                    if (yValue > 0) {
                        frequencies[stackingGroup as string][point.xValue] += yValue;
                    } else {
                        frequencies[stackingGroup as string][point.xValue] -= yValue;
                    }
                }
            }
        }
        return frequencies;
    }
    /* private dataManagerFailure(e: { result: Object[] }): void {
         this.currentViewData = [];
         this.refreshChart();
     }*/

    /**
     * Renders the series on the chart.
     *
     * @param {Chart} chart - The chart on which the series is rendered.
     * @returns {void}
     * @private
     */
    public renderSeries(chart: Chart): void {
        if (this.chart.stockChart && this.xAxis.valueType === 'DateTimeCategory') {
            this.invalidatePointCaches();
            for (let i: number = 0; i < this.points.length; i++) {
                const index: number = this.xAxis.labels.indexOf(Date.parse(this.points[i as number].x.toString()).toString());
                this.points[i as number].xValue = index;
                if (chart.series.length > 1) {
                    this.xData[i as number] = index;
                    this.xMin = (this.xMin > index) ? index : this.xMin;
                    this.xMax = (this.xMax < index) ? index : this.xMax;
                }
            }
            if (this instanceof Series && this.type.indexOf('Spline') > -1) {
                const isArea: boolean = this.type.indexOf('Area') > -1;
                const isRange: boolean = this.type.indexOf('Range') > -1;
                this.chart[
                    'spline' + (isArea ? isRange ? 'RangeArea' : 'Area' : '') + 'SeriesModule'
                ].findSplinePoint(this);
            }
        }
        let seriesType: string = firstToLowerCase(this.type);
        seriesType = seriesType.replace('100', '');
        if (chart[seriesType + 'SeriesModule']) {
            if (this.category !== 'Indicator' && this.category !== 'TrendLine') {
                this.createSeriesElements(chart);
            }
            // PERF: getVisiblePoints deep clones every point, which takes seconds for 5 lakh points. While zooming
            // the stock chart the points are unchanged, so the previously computed visible points are reused.
            const isZooming: boolean = !!(this.chart.stockChart && this.chart.zoomModule && this.chart.zoomModule.performedUI);
            if (isZooming && this.visiblePoints && this._vpSource === this.points && this._vpLength === this.points.length &&
                this._vpDataSource === this.dataSource) {
                // reuse cached visible points
            } else {
                // PERF: visiblePoints is only read afterwards (length / last point / yValue), so skip the deep clone.
                this.visiblePoints = getVisiblePoints(this, true);
                this._vpSource = this.points;
                this._vpLength = this.points.length;
                this._vpDataSource = this.dataSource;
            }
            if (this.chart.enableCanvas) {
                this.chart.canvasRender.ctx.save();
                this.chart.canvasRender.ctx.beginPath();
                if (chart.requireInvertedAxis) {
                    this.chart.canvasRender.ctx.rect(this.yAxis.rect.x, this.xAxis.rect.y, this.yAxis.rect.width,
                                                     this.xAxis.rect.height);
                }
                else {
                    this.chart.canvasRender.ctx.rect(this.xAxis.rect.x, this.yAxis.rect.y, this.xAxis.rect.width,
                                                     this.yAxis.rect.height);
                }
                this.chart.canvasRender.ctx.clip();
                chart[seriesType + 'SeriesModule'].render(this, this.xAxis, this.yAxis, chart.requireInvertedAxis);
                this.chart.canvasRender.ctx.restore();
            }
            else {
                chart[seriesType + 'SeriesModule'].render(this, this.xAxis, this.yAxis, chart.requireInvertedAxis);
            }
            if (this.category !== 'Indicator') {
                if (this.errorBar.visible) {
                    this.chart.errorBarModule.render(this);
                }
                if (this.marker.dataLabel.visible) {
                    if (this.chart.enableCanvas) {
                        this.chart.canvasRender.ctx.save();
                        this.chart.canvasRender.ctx.beginPath();
                        if (chart.requireInvertedAxis) {
                            this.chart.canvasRender.ctx.rect(this.yAxis.rect.x, this.xAxis.rect.y, this.yAxis.rect.width,
                                                             this.xAxis.rect.height);
                        }
                        else {
                            this.chart.canvasRender.ctx.rect(this.xAxis.rect.x, this.yAxis.rect.y, this.xAxis.rect.width,
                                                             this.yAxis.rect.height);
                        }
                        this.chart.canvasRender.ctx.clip();
                        chart.dataLabelModule.render(this, this.chart, this.marker.dataLabel);
                        this.chart.canvasRender.ctx.restore();
                    } else {
                        chart.dataLabelModule.render(this, this.chart, this.marker.dataLabel);
                    }
                }
                if (!this.chart.enableCanvas && this.lastValueLabel.enable) {
                    chart.lastValueLabelModule.render(this, this.chart, this.lastValueLabel);
                }
                this.appendSeriesElement(chart.seriesElements, chart);
            }
            if (!this.chart.enableCanvas) {
                this.performAnimation(chart, seriesType, this.errorBar, this.marker, this.marker.dataLabel);
            }
        }
    }

    /**
     * Creates elements for the series on the chart.
     *
     * @param {Chart} chart - The chart for which series elements are created.
     * @returns {void}
     * @private
     */
    public createSeriesElements(chart: Chart): void {
        if (this.category !== 'Indicator') {
            const elementId: string = chart.element.id;
            // 8 for extend border value 5 for extend size value
            const explodeValue: number = this.marker.border.width + 8 + 5;
            const render: SvgRenderer | CanvasRenderer = (this.type === 'Bubble' || this.type === 'Scatter') || (!this.marker.visible && chart.tooltip.shared && chart.enableCanvas) ?
                chart.svgRenderer : chart.renderer;
            const index: string | number = this.index === undefined ? this.category : this.index;
            let markerHeight: number;
            let markerWidth: number;
            let options: CircleOption | RectOption;
            if (this.type === 'Scatter' || this.drawType === 'Scatter') {
                markerHeight = (this.marker.height + explodeValue) / 2;
                markerWidth = (this.marker.width + explodeValue) / 2;
            } else {
                markerHeight = 0;
                markerWidth = 0;
            }
            // Extra half-stroke-width padding for line/area series so that a series rendered
            // exactly on the top/bottom edge of the clip rect (e.g. the uppermost series in a
            // StackingLine100 chart) is not clipped by half its stroke width.
            const lineType: boolean = (this.type.indexOf('Line') !== -1);
            const linePadding: number = lineType ? Math.ceil(this.width / 2) + 1 : 0;
            if (chart.chartAreaType === 'PolarRadar') {
                const markerMaxValue: number = (this.drawType === 'Scatter') ? Math.max(this.marker.width, this.marker.height) : 0;
                options = new CircleOption(
                    elementId + '_ChartSeriesClipRect_' + index, 'transparent', { width: 1, color: 'Gray' }, 1,
                    this.clipRect.width / 2 + this.clipRect.x, this.clipRect.height / 2 + this.clipRect.y, chart.radius + markerMaxValue
                );
                this.clipRectElement = appendClipElement(chart.redraw, options, render as SvgRenderer, 'drawCircularClipPath');
            } else {
                options = new RectOption(
                    elementId + '_ChartSeriesClipRect_' + index, 'transparent', { width: 1, color: 'Gray' }, 1,
                    {
                        x: (this.xAxis.columnIndex === 0) ? -markerWidth : 0, y:
                        ((this.yAxis.rowIndex === chart.rows.length - 1) ? -markerHeight : 0) - linePadding,
                        width: this.clipRect.width + (this.xAxis.columnIndex === chart.columns.length - 1 ? markerWidth * 2 : markerWidth),
                        height: this.clipRect.height + (this.yAxis.rowIndex === 0 ?  markerHeight * 2 : markerHeight) + (linePadding * 2)
                    });
                this.clipRectElement = appendClipElement(chart.redraw, options, render as SvgRenderer);
            }
            const transform: string = chart.chartAreaType === 'Cartesian' ? 'translate(' + this.clipRect.x + ',' + (this.clipRect.y) + ')' : '';
            this.symbolElement = null;
            this.seriesElement = render.createGroup({
                'id': elementId + 'SeriesGroup' + index,
                'transform': transform,
                'clip-path': 'url(#' + elementId + '_ChartSeriesClipRect_' + index + ')'
            });
            if (this.seriesElement) {
                this.seriesElement.setAttribute('role', this.accessibility.accessibilityRole ? this.accessibility.accessibilityRole : 'region');
                this.seriesElement.setAttribute('tabindex', this.accessibility.focusable ? String(this.accessibility.tabIndex) : '-1');
                (this.seriesElement as HTMLElement).style.outline = 'none';
                this.seriesElement.setAttribute('aria-label', this.accessibility.accessibilityDescription ? this.accessibility.accessibilityDescription : (this.name + ',' + this.type + ' series with ' + this.points.length + ' data points'));
                this.seriesElement.setAttribute('aria-hidden', 'false');
            }
            if (!this.chart.enableCanvas || this.type === 'Bubble') {
                this.seriesElement.setAttribute('tabindex', this.accessibility.focusable ? (index === 0 ? '0' : !this.checkTabindex(chart.visibleSeries, index as number) ? String(this.accessibility.tabIndex) : '') : '-1');
                (this.seriesElement as HTMLElement).style.outline = 'none';
                this.seriesElement.appendChild(this.clipRectElement);
            }
        }
    }

    private checkTabindex(visibleSeries: Series[], index: number): boolean {
        for (let i: number = 0; i < index; i++) {
            if (visibleSeries[i as number].visible) {
                return true;
            }
        }
        return false;
    }
    /**
     * Appends a series element to the chart.
     *
     * @param {Element} element - The series element to append.
     * @param {Chart} chart - The chart to which the series element will be appended.
     * @returns {void}
     * @private
     */
    public appendSeriesElement(element: Element, chart: Chart): void {
        const marker: MarkerSettingsModel = this.marker;
        const dataLabel: DataLabelSettingsModel = marker.dataLabel;
        const seriesLabel: SeriesLabelSettingsModel = this.labelSettings;
        const lastValueLabel: LastValueLabelSettingsModel = this.lastValueLabel;
        const redraw: boolean = chart.redraw;
        if (this.category !== 'TrendLine') {
            appendChildElement(chart.enableCanvas, chart.seriesElements, this.seriesElement, redraw);
            const errorBar: ErrorBarSettingsModel = this.errorBar;
            if (errorBar.visible) {
                if (chart.chartAreaType === 'PolarRadar') {
                    appendChildElement(chart.enableCanvas, chart.seriesElements, this.seriesElement, redraw);
                } else {
                    appendChildElement(chart.enableCanvas, chart.seriesElements, this.errorBarElement, redraw);
                }
            }
        }
        if (
            marker.visible && (chart.chartAreaType === 'Cartesian' ||
                ((this.drawType !== 'Scatter') && chart.chartAreaType === 'PolarRadar')) && this.type !== 'Scatter' &&
            this.type !== 'Bubble' && this.type !== 'Candle' && this.type !== 'Hilo' && this.type !== 'HiloOpenClose' && this.symbolElement
        ) {
            appendChildElement(chart.enableCanvas, chart.seriesElements, this.symbolElement, redraw);
        }
        if (dataLabel.visible && this.textElement) {
            appendChildElement(chart.enableCanvas, chart.dataLabelElements, this.shapeElement, redraw);
            appendChildElement(chart.enableCanvas, chart.dataLabelElements, this.textElement, redraw);
        }
        if (seriesLabel.visible && this.seriesLabelTextElement) {
            appendChildElement(chart.enableCanvas, chart.seriesLabelElements, this.seriesLabelTextElement, redraw);
        }
        if (!chart.enableCanvas && chart.dataLabelElements.hasChildNodes()) {
            chart.seriesElements.appendChild(chart.dataLabelElements);
        }
        if (!chart.enableCanvas && seriesLabel.visible) {
            chart.seriesElements.appendChild(chart.seriesLabelElements);
        }
        if (lastValueLabel.enable && this.lastValueLabelElement) {
            appendChildElement(chart.enableCanvas, chart.lastValueLabelElements, this.lastValueLabelElement, redraw);
        }
    }
    /**
     * Performs animation for the specified chart elements.
     *
     * @param {Chart} chart - The chart for which animation is performed.
     * @param {string} type - The type of animation to be performed.
     * @param {ErrorBarSettingsModel} errorBar - The error bar settings for the animation.
     * @param {MarkerSettingsModel} marker - The marker settings for the animation.
     * @param {DataLabelSettingsModel} dataLabel - The data label settings for the animation.
     * @returns {void}
     * @private
     */
    public performAnimation(
        chart: Chart, type: string, errorBar: ErrorBarSettingsModel,
        marker: MarkerSettingsModel, dataLabel: DataLabelSettingsModel
    ): void {
        if (((this.animation.enable && animationMode !== 'Disable') || animationMode === 'Enable') && chart.animateSeries && (!chart.stockChart || !chart.stockChart.isStockChartRendered)) {
            chart[type + 'SeriesModule'].doAnimation(this);
            if (errorBar.visible) {
                chart.errorBarModule.doErrorBarAnimation(this);
            }
            if (marker.visible && (this.isRectSeries || this.type === 'Line' || this.type === 'Polar' || this.type === 'Radar')) {
                chart.markerRender.doMarkerAnimation(this);
            }
            //to datalabel animation disabled for edge and IE
            if (dataLabel.visible && Browser.info.name !== 'edge' && !Browser.isIE) {
                chart.dataLabelModule.doDataLabelAnimation(this);
            }
        }
    }

    /**
     * Sets the color of a data point.
     *
     * @param {Points} point - The data point.
     * @param {string} color - The color to set.
     * @returns {string} - The updated color.
     * @private
     */
    public setPointColor(point: Points, color: string): string {
        color = point.interior || color;
        return point.isEmpty ? (this.emptyPointSettings.fill || color) : color;
    }
    /**
     * Sets the border color of a data point.
     *
     * @param {Points} point - The data point.
     * @param {BorderModel} border - The border color to set.
     * @returns {BorderModel} - The updated border color.
     * @private
     */
    public setBorderColor(point: Points, border: BorderModel): BorderModel {
        border.width = point.isEmpty ? (this.emptyPointSettings.border.width || border.width) : border.width;
        border.color = point.isEmpty ? (this.emptyPointSettings.border.color || border.color) : border.color;
        return border;
    }

    /**
     * Adds a data point to the data source.
     *
     * @function addPoint
     * @param {Object} dataPoint - The data point to be added.
     * @param {number} duration - The duration for the animation.
     * @returns {void}
     */
    public addPoint(dataPoint: Object, duration?: number ): void {
        if (isColumnData(this.dataSource)) {
            // Typed arrays cannot grow, so the columns are copied with one more row. Prefer setData for batches.
            this.refreshColumnData(appendColumnRow(this.dataSource, dataPoint));
            return;
        }
        const yMin: number = this.yMin;
        const yMax: number = this.yMax;
        this.removeTrackballElements();
        this.invalidatePointCaches();
        (this.dataSource as Object[]).push(dataPoint);
        if (this.type === 'Radar' || this.type === 'Polar') {
            return this.chart.refresh();
        }
        if (this.type === 'Histogram') {
            this.currentViewData = this.chart[firstToLowerCase(this.type) + 'SeriesModule'].
                processInternalData(extend([], this.dataSource, null, true) as Object[], this);
            for (let i: number = 0; i < (this.currentViewData as Object[]).length; i++) {
                this.updatePoint(i);
            }
        } else {
            this.currentViewData = this.dataSource;
            const pointIndex: number = this.points.length === 0 ? 0 : this.points[this.points.length - 1].index + 1;
            this.updatePoint(pointIndex);
        }
        if (this.category === 'Pareto') {
            const dataSource: Object[] = extend([], this.dataSource, null, true) as Object[];
            const series: Series = this.chart.visibleSeries[this.index + this.chart.series.length];
            series.currentViewData = this.chart.paretoSeriesModule.performCumulativeCalculation(dataSource, this);
            for (let i: number = 0; i < (series.currentViewData as Object[]).length; i++) {
                if (!series.points[i as number]) {
                    series.updatePoint(i);
                }
                series.points[i as number].y = series.points[i as number].yValue = series.currentViewData[i as number][series.yName];
            }
        }
        if (isNullXShown(this)) {
            this.refreshAxisLabel();
        }
        this.visiblePoints.push(this.points[this.points.length - 1]);
        this.updateSplineValue();
        this.chart.calculateStackValues();
        this.chart.redraw = this.chart.enableAnimation;
        const chartDuration: number = this.chart.duration;
        this.chart.duration = isNullOrUndefined(duration) ? 500 : duration;
        this.chart.animateSeries = false;
        this.chart.pointsAdded = true;
        if (this.chart.enableAnimation && (!(this.isRectSeries || this.type === 'Bubble' || this.type === 'Scatter')) && (this.type.indexOf('step') === -1)) {
            if (this.marker && this.marker.visible && this.visible) {
                for (let i: number = this.points.length - 2; i >= 0; i--) {
                    if (this.points[i as number] && !isNullOrUndefined(this.points[this.points.length - 2].y) &&
                        this.points[i as number].symbolLocations && this.points[i as number].symbolLocations[0] !== undefined) {
                        this.chart.markerRender.renderMarker(this, this.points[this.points.length - 2],
                                                             this.points[i as number].symbolLocations[0], null, true);
                        break;
                    }
                }
            }
        }
        if (this.yMin >= yMin && this.yMax <= yMax) {
            if (!setRange(this.xAxis)) {
                this.xAxis.baseModule.calculateRangeAndInterval(new Size(this.xAxis.rect.width, this.chart.availableSize.height),
                                                                this.xAxis);
                this.xAxis.updateAxis();
            }
            this.chart.pointsAdded = false;
            this.updateSeries(true , false);
        }
        if (this.yMin < yMin || this.yMax > yMax) {
            this.updateChartAxis();
            this.chart.pointsAdded = false;
            this.updateSeries(true , true);
        }
        this.chart.redraw = false;
        this.chart.duration = chartDuration;
        if (this.chart.chartAxisLayoutPanel && this.chart.chartAxisLayoutPanel.seriesClipRect &&
            withInBounds(this.chart.mouseX, this.chart.mouseY, this.chart.chartAxisLayoutPanel.seriesClipRect, 2, 2)) {
            if (this.chart.tooltipModule && this.chart.tooltip.enable) {
                this.chart.tooltipModule.tooltip();
            }
            this.chart.markerRender.markerMove(false);
        }
        this.refreshCrosshairIfNeeded();
    }

    /**
     * Removes a data point from the series data source at the specified index.
     *
     * @function removePoint
     * @param {number} index - The index of the data point to be removed.
     * @param {number} duration - The duration for the animation.
     * @returns {void}
     */
    public removePoint(index: number, duration?: number): void {
        if (isColumnData(this.dataSource)) {
            if (index >= 0 && index < getDataLength(this.dataSource)) {
                this.refreshColumnData(removeColumnRow(this.dataSource, index));
            }
            return;
        }
        const dataSource: Object[] = extend([], this.dataSource, null, true) as Object[];
        const chartDuration: number = this.chart.duration;
        if (dataSource.length > 0 && index >= 0 && index < dataSource.length) {
            dataSource.splice(index, 1);
            (this.dataSource as object[]).splice(index, 1);
            this.removeTrackballElements();
            if (this.type === 'Radar' || this.type === 'Polar') {
                return this.chart.refresh();
            }
            this.chart.redraw = this.chart.enableAnimation; this.chart.animateSeries = false;
            this.chart.pointsAdded = true;
            this.chart.duration = isNullOrUndefined(duration) ? 500 : duration;
            if (this.type === 'Histogram') {
                const length: number = this.points.length;
                this.invalidatePointCaches();
                this.points = []; this.visiblePoints = [];
                this.currentViewData = this.chart[firstToLowerCase(this.type) + 'SeriesModule'].
                    processInternalData(extend([], this.dataSource, null, true) as Object[], this);
                for (let i: number = 0; i < (this.currentViewData as Object[]).length; i++) {
                    this.updatePoint(i as number);
                }
                if (length > this.points.length) {
                    this.removedPointIndex = index;
                }
            } else {
                this.removedPointIndex = index;
                this.invalidatePointCaches();
                this.points.splice(index, 1);
                this.visiblePoints.splice(index, 1);
            }
            this.yData = []; this.xData = [];
            const yMin: number = this.yMin;
            const yMax: number = this.yMax;
            this.yMin = Infinity; this.xMin = Infinity;
            this.yMax = -Infinity; this.xMax = -Infinity;
            if (this.xAxis.valueType.indexOf('Category') > -1) {
                this.xAxis.labels = []; this.xAxis.indexLabels = {};
            }
            if (index === 0) { this.chart.pointsRemoved = this.chart.enableAnimation; }
            for (let i: number = 0; i < this.points.length; i++) {
                this.updatePointsAfterRemoval(i as number);
            }
            if (isNullXShown(this)) {
                this.refreshAxisLabel();
            }
            if (this.category === 'Pareto') {
                const series: Series = this.chart.visibleSeries[this.index + this.chart.series.length];
                series.yMin = Infinity; series.xMin = Infinity; series.yMax = -Infinity; series.xMax = -Infinity;
                series.points.splice(index, 1); series.visiblePoints.splice(index, 1);
                series.currentViewData = this.chart.paretoSeriesModule.performCumulativeCalculation(this.dataSource, this);
                for (let i: number = 0; i < (series.currentViewData as Object[]).length; i++) {
                    series.points[i as number].y = series.points[i as number].yValue = series.currentViewData[i as number][series.yName];
                    series.updatePointsAfterRemoval(i as number);
                }
            }
            this.updateSplineValue();
            this.chart.calculateStackValues();

            if (!setRange(this.xAxis) && yMax === this.yMax && yMin === this.yMin) {
                this.xAxis.baseModule.calculateRangeAndInterval(new Size(this.xAxis.rect.width, this.chart.availableSize.height),
                                                                this.xAxis);
                this.xAxis.updateAxis();
                this.createSeriesElements(this.chart);
                this.chart.pointsAdded = false;
                this.updateSeries(true, false);
            }
            else if (yMax < this.yMax || yMin > this.yMin || yMax > this.yMax || yMin < this.yMin) {
                this.updateChartAxis();
                this.createSeriesElements(this.chart);
                this.chart.pointsAdded = false;
                this.updateSeries(true, true);
            }
        }
        appendChildElement(this.chart.enableCanvas, this.chart.seriesElements, this.seriesElement, true);
        this.chart.redraw = false;
        this.chart.duration = chartDuration;
        this.chart.pointsRemoved = false;
        this.removedPointIndex = null;
        if (this.chart.chartAxisLayoutPanel && this.chart.chartAxisLayoutPanel.seriesClipRect &&
            withInBounds(this.chart.mouseX, this.chart.mouseY, this.chart.chartAxisLayoutPanel.seriesClipRect, 2, 2)) {
            if (this.chart.tooltipModule && this.chart.tooltip.enable) {
                this.chart.tooltipModule.tooltip();
            }
            this.chart.markerRender.markerMove(false);
        }
        // Tooltip for chart series.
        this.refreshCrosshairIfNeeded();
    }

    private updatePointsAfterRemoval(index: number): void {
        const point: Points = this.points[index as number];
        const option: DateFormatOptions = {
            skeleton: 'full',
            type: 'dateTime'
        };
        const dateParser: Function = this.chart.intl.getDateParser(option);
        const dateFormatter: Function = this.chart.intl.getDateFormat(option);
        if (this.xAxis.valueType === 'Category') {
            this.pushCategoryData(point, index, <string>point.x);
        } else if (this.xAxis.valueType === 'DateTimeCategory' && this.chart.series.length === 1) {
            this.pushCategoryData(point, index, Date.parse(dateParser(dateFormatter(point.x))).toString());
        }
        this.pushData(point, index);
        this.setEmptyPoint(this.points[index as number], index);
    }

    /**
     * Removes trackball elements for this series and clears the highlighted marker state
     * (including restoring any marker symbol that was hidden by the trackball highlight).
     *
     * @returns {void}
     */
    private removeTrackballElements(): void {
        const baseClassPattern: string = this.chart.element.id + '_EJ2-Trackball_Series_' + this.index + '_Point_';
        const elements: NodeListOf<Element> = document.querySelectorAll('[class*="' + baseClassPattern + '"]');
        for (let i: number = 0; i < elements.length; i++) {
            elements[i as number].remove();
        }
        // Restore the symbol element that the trackball highlight hid for this series.
        // Only query when markers are actually rendered, to avoid dead DOM lookups
        // (and any accessibility audits they might trigger) for series with markers off.
        if (this.marker.visible) {
            const symbol: Element = getElement(this.chart.element.id + '_Series_' + this.index + '_Symbol');
            if (symbol) {
                symbol.setAttribute('visibility', 'visible');
            }
        }
        this.chart.markerRender.previousPoints = [];
    }

    /**
     * Refreshes the crosshair after a dynamic data update (addPoint/removePoint),
     * but only when the cursor is inside the chart's series clip area.
     * No-ops when track tooltip is disabled, the crosshair module is not injected,
     * or the layout panel has not been built yet.
     *
     * @returns {void}
     */
    private refreshCrosshairIfNeeded(): void {
        if (this.chart.disableTrackTooltip || !this.chart.crosshairModule) {
            return;
        }
        if (!this.chart.chartAxisLayoutPanel || !this.chart.chartAxisLayoutPanel.seriesClipRect) {
            return;
        }
        const inBounds: boolean = withInBounds(
            this.chart.mouseX, this.chart.mouseY,
            this.chart.chartAxisLayoutPanel.seriesClipRect, 2, 2
        );
        if (this.chart.crosshair.enable && inBounds &&
            (this.chart.startMove || !this.chart.isTouch)) {
            this.chart.crosshairModule.crosshair();
        } else {
            this.chart.crosshairModule.removeCrosshair(0);
        }
    }

    /**
     * Replaces the data source of the series and re-renders the chart without animation. Used for column data
     * sources, which are compared by reference: passing the same object again re-reads its arrays.
     *
     * @param {Object} data - The new data source.
     * @returns {void}
     */
    private refreshColumnData(data: Object): void {
        this.removeTrackballElements();
        this.invalidatePointCaches();
        this.setProperties({ dataSource: data }, true);
        this.chart.animateSeries = false;
        this.chart.processData();
    }

    /**
     * Sets the data source with the provided data.
     *
     * @function setData
     * @param {Object[] | Object} newData - An array of objects representing the data points, or a column data source
     * such as `{ x: Float64Array, y: Float64Array }`. Column data replaces the data without animation.
     * @param {number} duration - The duration for the animation.
     * @returns {void}
     */
    public setData(newData: Object[] | Object, duration?: number): void {
        if (isColumnData(newData) || (newData && isColumnData(this.dataSource))) {
            this.refreshColumnData(newData);
            return;
        }
        const data: Object[] = newData as Object[];
        if (!data || data.length === 0) {
            return null;
        }
        this.currentViewData = null;
        this.invalidatePointCaches();
        const updatedData: Array<number | string> = [];
        if ((this.dataSource as Object[]).length === data.length) {
            for (let i: number = 0; i < data.length; i++) {
                if (data[i as number][this.xName] instanceof Date) {
                    updatedData.push((data[i as number][this.xName] as Date).getTime());
                } else {
                    updatedData.push(data[i as number][this.xName]);
                }
                if (this.currentData.length < (this.dataSource as Object[]).length) {
                    const dataSource: Object[] = extend([], this.dataSource, null, true) as Object[];
                    if (dataSource[i as number][this.xName] instanceof Date) {
                        this.currentData.push(dataSource[i as number][this.xName].getTime());
                    } else {
                        this.currentData.push(dataSource[i as number][this.xName]);
                    }
                }
            }
        }
        let isSameData: boolean = updatedData.every((element: number | string) => this.currentData.indexOf(element) !== -1);
        if (this.currentViewData) {
            isSameData = true;
        }
        if (isNullXShown(this) && !(this.dataSource as Object[]).every((item: Object, i: number) => {
            return data[i as number] && data[i as number][this.xName] === item[this.xName];
        })) {
            this.dataSource = data;
            this.chart.refresh();
            return null;
        }
        let isXAxisChanged: boolean = false;
        const yMin: number = this.yMin;
        const yMax: number = this.yMax;
        this.yMin = Infinity; this.yMax = -Infinity;
        const points: number[] = [];
        this.chart.dataLabelCollections = [];
        this.chart.rotatedDataLabelCollections = [];
        let samePoints: boolean = false;
        let index: number = null;

        if ((this.dataSource as Object[]).length === data.length && !(this.type === 'Radar' || this.type === 'Polar') && isSameData) {
            samePoints = true;
            this.yData = [];
            if (this.type === 'Histogram' && (this.dataSource as Object[]).length === data.length) {
                const newHistogramData: Object[] = this.chart[firstToLowerCase(this.type) + 'SeriesModule'].
                    processInternalData(extend([], data, null, true) as Object[], this);
                this.currentViewData = newHistogramData;
                for (let j: number = 0; j < newHistogramData.length; j++) {
                    this.updatePoint(j);
                }
            } else {
                for (let i: number = 0; i < data.length; i++) {
                    let newData: number | string = data[i as number][this.xName];
                    let existingData: number | string = this.dataSource[i as number][this.xName];
                    if (data[i as number][this.xName] instanceof Date) {
                        newData = data[i as number][this.xName].getTime();
                        existingData = this.dataSource[i as number][this.xName].getTime();
                    }
                    if (this.currentData[i as number] !== newData) {
                        isXAxisChanged = true;
                    }
                    const point: Points = this.points[i as number] || (this.points[i as number] = new Points());
                    if (!point) {
                        continue;
                    }
                    const getObjectValueByMappingString: Function = this.enableComplexProperty ? getValue : this.getObjectValue;
                    const existingPoint: Object = this.dataSource[i as number]; const newPoint: Object = data[i as number];
                    if ((this.seriesType === 'XY' || this.seriesType === 'BoxPlot')) {
                        point.y = getObjectValueByMappingString(this.yName, newPoint);
                        if (this.type === 'Bubble' && existingPoint[this.size] !== newPoint[this.size]) {
                            point.size = getObjectValueByMappingString(this.size, newPoint);
                        }
                        points.push(i);
                    } else if (isNullOrUndefined(point.high) || existingPoint[this.high] !== newPoint[this.high]
                        || existingPoint[this.low] !== newPoint[this.low] ||
                        existingPoint[this.open] !== newPoint[this.open] || existingPoint[this.close] !== newPoint[this.close] ||
                        existingPoint[this.volume] !== newPoint[this.volume]) {
                        point.high = getObjectValueByMappingString(this.high, newPoint);
                        point.low = getObjectValueByMappingString(this.low, newPoint);
                        point.open = getObjectValueByMappingString(this.open, newPoint);
                        point.close = getObjectValueByMappingString(this.close, newPoint);
                        point.volume = getObjectValueByMappingString(this.volume, newPoint);
                        points.push(i);
                    }
                    point.yValue = <number>point.y;
                    point.x = getObjectValueByMappingString(this.xName, newPoint);
                    if (!this.currentViewData) {
                        point.index = (this.xAxis.valueType === 'DateTime' && typeof (point.x) !== 'number') ? this.currentData.indexOf((point.x as Date).getTime()) : this.currentData.indexOf(<number>point.x);
                    }
                    if ((this.xAxis.valueType === 'Category' || this.xAxis.valueType === 'DateTimeCategory') && i < this.xAxis.visibleLabels.length) {
                        this.xAxis.visibleLabels[i as number].value = updatedData.indexOf(this.currentData[i *
                                                                                          this.xAxis.visibleRange.interval]);
                        this.xAxis.labels[i as number] = String(updatedData[i as number]);
                    }
                    this.setEmptyPoint(point, i);
                    this.dataSource[i as number] = data[i as number];
                }
            }
        }
        if (!samePoints) {
            this.dataSource = data;
        } else {
            this.chart.redraw = this.chart.enableAnimation; this.chart.animateSeries = false;
            this.chart.pointsAdded = true;
            const chartDuration: number = this.chart.duration;
            this.chart.duration = isNullOrUndefined(duration) ? 500 : duration;
            if (this.type.indexOf('Stacking') !== -1) {
                this.chart.calculateStackValues();
            }
            this.updateSplineValue();
            if (yMax === this.yMax && yMin === this.yMin && this.visible) {
                this.chart.pointsAdded = false;
                this.chart[firstToLowerCase((this.category === 'Pareto' ? 'Column' : this.type.replace('100', ''))) + 'SeriesModule'].updateDirection(this, points, this.chart.requireInvertedAxis);
                this.renderPendingSmartLabels();
                if (this.lastValueLabel.enable && this.chart.lastValueLabelModule) {
                    this.chart.lastValueLabelCollections = [];
                    this.chart.lastValueLabelModule.render(this, this.chart, this.lastValueLabel, true);
                    if (this.lastValueLabelElement) {
                        appendChildElement(this.chart.enableCanvas, this.chart.lastValueLabelElements, this.lastValueLabelElement, true);
                    }
                }
                if (this.chart.annotationModule) {
                    this.chart.annotationModule.renderAnnotations(getElement((this.chart.element.id) + '_Secondary_Element'));
                }
                if (!setRange(this.xAxis) && (isXAxisChanged)) {
                    this.xAxis.updateAxis();
                }
            }
            else if ((yMax < this.yMax || yMin > this.yMin || yMax > this.yMax || yMin < this.yMin) && this.visible) {
                const maximumLabelWidth: number = this.yAxis.maxLabelSize.width;
                this.yAxis.baseModule.calculateRangeAndInterval(
                    new Size(this.chart.availableSize.width, this.yAxis.rect.height),
                    this.yAxis);
                if (maximumLabelWidth < this.yAxis.maxLabelSize.width) {
                    this.chart.calculateBounds();
                    this.chart.axisCollections.forEach(function (axis: Axis): void {
                        if (!setRange(axis)) { axis.updateAxis(); }
                    });
                    (this.chart.chartAxisLayoutPanel as CartesianAxisLayoutPanel).drawPaneLines(this.chart);
                    this.chart.renderAreaBorder();
                }
                else {
                    if (!setRange(this.yAxis)) {
                        this.yAxis.updateAxis();
                    }
                    if (!setRange(this.xAxis) && (isXAxisChanged)) {
                        this.xAxis.updateAxis();
                    }
                    if (this.type === 'Histogram' && !setRange(this.xAxis)) {
                        this.xAxis.baseModule.calculateRangeAndInterval(new Size(this.xAxis.rect.width,
                                                                                 this.chart.availableSize.height), this.xAxis);
                        this.xAxis.updateAxis();
                    }
                }
                this.chart.pointsAdded = false;
                if (isXAxisChanged) {
                    this.chart[firstToLowerCase((this.category === 'Pareto' ? 'Column' : this.type.replace('100', ''))) + 'SeriesModule'].updateDirection(this, points, this.chart.requireInvertedAxis);
                    index = this.index;
                }
                this.updateSeries(false, true, index);
                if (this.chart.stripLineModule) {
                    this.chart.stripLineModule.renderStripLine(this.chart, 'Behind', this.chart.axisCollections);
                }
            }
            this.chart.redraw = false; this.chart.pointsRemoved = false;
            this.chart.duration = chartDuration;
        }
    }

    /**
     * Updates the chart axes based on current data and axis bounds.
     *
     * @returns {void}
     */
    private updateChartAxis(): void {
        const maximumLabelWidth: number = this.yAxis.maxLabelSize.width;
        this.yAxis.baseModule.calculateRangeAndInterval(new Size(this.chart.availableSize.width, this.yAxis.rect.height), this.yAxis);
        if (maximumLabelWidth < this.yAxis.maxLabelSize.width) {
            this.chart.calculateBounds();
            this.chart.axisCollections.forEach((axis: Axis) => {
                if (!setRange(axis)) { axis.updateAxis(); }
            });
            (this.chart.chartAxisLayoutPanel as CartesianAxisLayoutPanel).drawPaneLines(this.chart);
            this.chart.renderAreaBorder();
        }
        else {
            if (!setRange(this.xAxis)) {
                this.xAxis.baseModule.calculateRangeAndInterval(new Size(this.xAxis.rect.width,
                                                                         this.chart.availableSize.height), this.xAxis);
                this.xAxis.updateAxis();
            }
            if (!setRange(this.yAxis)) {
                this.yAxis.updateAxis();
            }
        }
        if (this.chart.stripLineModule) {
            this.chart.stripLineModule.renderStripLine(this.chart, 'Behind', this.chart.axisCollections);
        }
    }

    private updateSeries(xAxis: boolean, yAxis: boolean, index?: number): void {
        let seriesCollection: Series[] = [];
        if (xAxis && yAxis) {
            const set: Set<Series> = new Set(this.xAxis.series.concat(this.yAxis.series));
            set.forEach((series: Series) => {
                seriesCollection.push(series);
            });
        }
        else {
            seriesCollection = xAxis ? this.xAxis.series.slice() : this.yAxis.series.slice();
        }
        for (const series of seriesCollection) {
            if (series.visible && series.index !== index && !series.isBoosted) {
                findClipRect(series, this.chart.enableCanvas);
                const transform: string = 'translate(' + this.clipRect.x + ',' + (this.clipRect.y) + ')';
                series.seriesElement.setAttribute('transform', transform);
                series.chart[firstToLowerCase(series.type.replace('100', '')) + 'SeriesModule'].render(series, series.xAxis, series.yAxis, series.chart.requireInvertedAxis, series.chart.enableAnimation);
                if (series.marker.visible && (series.chart.chartAreaType === 'Cartesian') && series.type !== 'Scatter' && series.type !== 'Bubble'
                    && series.type !== 'Candle' && series.type !== 'Hilo' && series.type !== 'HiloOpenClose' && series.symbolElement) {
                    series.symbolElement.setAttribute('transform', transform);
                    appendChildElement(series.chart.enableCanvas, series.chart.seriesElements, series.symbolElement, true);
                }
                if (series.marker.dataLabel.visible && series.chart.dataLabelModule) {
                    series.chart.dataLabelCollections = [];
                    series.chart.dataLabelModule.render(series, series.chart, series.marker.dataLabel);
                    if (series.textElement) {
                        if (series.shapeElement) { series.shapeElement.setAttribute('transform', transform); }
                        appendChildElement(series.chart.enableCanvas, series.chart.dataLabelElements, series.shapeElement, true);
                        series.textElement.setAttribute('transform', transform);
                        appendChildElement(series.chart.enableCanvas, series.chart.dataLabelElements, series.textElement, true);
                    }
                }
                if (series.lastValueLabel.enable && series.chart.lastValueLabelModule) {
                    series.chart.lastValueLabelCollections = [];
                    series.chart.lastValueLabelModule.render(series, series.chart, series.lastValueLabel, true);
                    if (series.lastValueLabelElement) {
                        appendChildElement(series.chart.enableCanvas
                            , series.chart.lastValueLabelElements, series.lastValueLabelElement, true);
                    }
                }
                if (series.chart.annotationModule) {
                    series.chart.annotationModule.renderAnnotations(getElement((series.chart.element.id) + '_Secondary_Element'));
                }
            }
        }
        this.renderPendingSmartLabels();
    }

    /**
     * Smart Labels are only queued while a series redraws; place and draw them once the redraw has finished.
     *
     * @returns {void}
     */
    private renderPendingSmartLabels(): void {
        if (this.chart.dataLabelModule && this.chart.enableSmartLabels) {
            this.chart.dataLabelModule.renderSmartLabels();
            this.chart.dataLabelModule.hideLabelsOverlappingSeriesElements();
        }
    }
    /**
     * Updates the series data and renders the current live-data window.
     *
     * @param {Object[]} liveData - Specifies the live data points used to rebuild the series.
     * @param {boolean} preserveZoomRange - Specifies whether the existing zoomed visible range should be preserved.
     * @param {number} requestedVisibleMinimum - Specifies the minimum value of the visible X-axis range.
     * @param {number} requestedVisibleMaximum - Specifies the maximum value of the visible X-axis range.
     * @returns {boolean} Returns true when the live-data window is updated successfully; otherwise, returns false.
     *
     * @private
     */
    public updateLiveWindow(
        liveData: Object[],
        preserveZoomRange: boolean = false,
        requestedVisibleMinimum: number = NaN,
        requestedVisibleMaximum: number = NaN
    ): boolean {
        if (
            !Array.isArray(liveData) ||
            liveData.length === 0 ||
            !this.chart ||
            !this.xAxis ||
            !this.yAxis ||
            !this.seriesElement
        ) {
            return false;
        }

        const previousRedraw: boolean =
            this.chart.redraw;

        const previousDuration: number =
            this.chart.duration;

        const previousAnimateSeries: boolean =
            this.chart.animateSeries;

        const previousEnableAnimation: boolean =
            this.chart.enableAnimation;

        const previousPointsAdded: boolean =
            this.chart.pointsAdded;

        const previousPointsRemoved: boolean =
            this.chart.pointsRemoved;

        const previousClipPath: string =
            this.seriesElement.getAttribute(
                'clip-path'
            ) as string;
        const chartInstance: Chart =
            this.chart;
        const restoreChartState: () => void =
            (): void => {
                if (!chartInstance) {
                    return;
                }

                chartInstance.redraw =
                    previousRedraw;

                chartInstance.duration =
                    previousDuration;

                chartInstance.animateSeries =
                    previousAnimateSeries;

                chartInstance.enableAnimation =
                    previousEnableAnimation;

                chartInstance.pointsAdded =
                    previousPointsAdded;

                chartInstance.pointsRemoved =
                    previousPointsRemoved;
            };

        let preservedMinimum: number =
            Number(
                requestedVisibleMinimum
            );

        let preservedMaximum: number =
            Number(
                requestedVisibleMaximum
            );
        if (
            preserveZoomRange &&
            (
                isNaN(preservedMinimum) ||
                isNaN(preservedMaximum) ||
                preservedMaximum <=
                preservedMinimum
            ) &&
            this.xAxis.visibleRange
        ) {
            preservedMinimum =
                Number(
                    this.xAxis
                        .visibleRange.min
                );

            preservedMaximum =
                Number(
                    this.xAxis
                        .visibleRange.max
                );
        }

        const hasPreservedRange: boolean =
            preserveZoomRange &&
            !isNaN(preservedMinimum) &&
            !isNaN(preservedMaximum) &&
            preservedMaximum >
            preservedMinimum;
        this.chart.redraw = true;
        this.chart.duration = 0;
        this.chart.animateSeries = false;
        this.chart.enableAnimation = false;
        this.chart.pointsAdded = false;
        this.chart.pointsRemoved = false;

        this.removeTrackballElements();

        const currentLiveData: Object[] =
            liveData.slice();

        this.dataSource =
            currentLiveData;

        this.columnSource = null;
        this.columnRowsReady = false;
        this.currentViewData =
            currentLiveData;
        this.invalidatePointCaches();
        this.points = [];
        this.visiblePoints = [];
        this.xData = [];
        this.yData = [];

        this.xMin = Infinity;
        this.xMax = -Infinity;
        this.yMin = Infinity;
        this.yMax = -Infinity;
        this.sizeMax = -Infinity;

        if (
            this.xAxis.valueType ===
            'Category' ||
            this.xAxis.valueType ===
            'DateTimeCategory'
        ) {
            this.xAxis.labels = [];
            this.xAxis.indexLabels = {};
            this.xAxis.visibleLabels = [];
        }
        this.processJsonData();
        if (
            this.chart.stockChart &&
            this.xAxis.valueType ===
            'DateTimeCategory'
        ) {
            this.xAxis.labels = [];
            this.xAxis.indexLabels = {};
            this.xAxis.visibleLabels = [];

            for (
                let pointIndex: number = 0;
                pointIndex <
                this.points.length;
                pointIndex++
            ) {
                const currentPoint: Points =
                    this.points[
                        pointIndex as number
                    ];

                if (
                    !currentPoint ||
                    currentPoint.x === null ||
                    currentPoint.x ===
                    undefined
                ) {
                    continue;
                }

                let parsedTime: number;

                if (
                    currentPoint.x
                    instanceof Date
                ) {
                    parsedTime =
                        currentPoint.x
                            .getTime();
                }
                else if (
                    typeof currentPoint.x ===
                    'number'
                ) {
                    parsedTime =
                        Number(
                            currentPoint.x
                        );
                }
                else {
                    parsedTime =
                        Date.parse(
                            String(
                                currentPoint.x
                            )
                        );
                }

                if (isNaN(parsedTime)) {
                    continue;
                }

                const categoryValue: string =
                    parsedTime.toString();

                let localIndex: number =
                    this.xAxis.labels
                        .indexOf(
                            categoryValue
                        );

                if (localIndex === -1) {
                    this.xAxis.labels.push(
                        categoryValue
                    );

                    localIndex =
                        this.xAxis
                            .labels
                            .length - 1;
                }

                currentPoint.xValue =
                    localIndex;

                this.xData[
                    pointIndex as number
                ] = localIndex;
            }

            this.xMin =
                this.points.length > 0
                    ? 0
                    : Infinity;

            this.xMax =
                this.points.length > 0
                    ? this.points.length - 1
                    : -Infinity;
        }

        this.visiblePoints =
            getVisiblePoints(
                this
            );

        if (
            this.type &&
            this.type.indexOf(
                'Stacking'
            ) !== -1
        ) {
            this.chart
                .calculateStackValues();
        }
        if (
            this.xAxis.baseModule &&
            !setRange(
                this.xAxis
            )
        ) {
            const xAxisSize: Size =
                new Size(
                    this.xAxis.rect.width,
                    this.chart
                        .availableSize
                        .height
                );

            if (hasPreservedRange) {
                this.xAxis.zoomFactor = 1;
                this.xAxis.zoomPosition = 0;

                this.xAxis
                    .baseModule
                    .calculateRangeAndInterval(
                        xAxisSize,
                        this.xAxis
                    );

                const actualMinimum: number =
                    this.xAxis.actualRange
                        ? Number(
                            this.xAxis
                                .actualRange.min
                        )
                        : Number(
                            this.xMin
                        );

                const actualMaximum: number =
                    this.xAxis.actualRange
                        ? Number(
                            this.xAxis
                                .actualRange.max
                        )
                        : Number(
                            this.xMax
                        );

                const actualDelta: number =
                    actualMaximum -
                    actualMinimum;

                const preservedDelta: number =
                    preservedMaximum -
                    preservedMinimum;

                if (
                    !isNaN(actualMinimum) &&
                    !isNaN(actualMaximum) &&
                    actualDelta > 0 &&
                    preservedDelta > 0
                ) {
                    let restoredZoomFactor:
                    number =
                        preservedDelta /
                        actualDelta;

                    restoredZoomFactor =
                        Math.max(
                            0.000001,
                            Math.min(
                                1,
                                restoredZoomFactor
                            )
                        );

                    const maximumZoomPosition:
                    number =
                        Math.max(
                            0,
                            1 -
                            restoredZoomFactor
                        );

                    let restoredZoomPosition:
                    number =
                        (
                            preservedMinimum -
                            actualMinimum
                        ) /
                        actualDelta;

                    restoredZoomPosition =
                        Math.max(
                            0,
                            Math.min(
                                maximumZoomPosition,
                                restoredZoomPosition
                            )
                        );

                    this.xAxis.zoomFactor =
                        restoredZoomFactor;

                    this.xAxis.zoomPosition =
                        restoredZoomPosition;

                    this.xAxis
                        .baseModule
                        .calculateRangeAndInterval(
                            xAxisSize,
                            this.xAxis
                        );
                    if (
                        this.xAxis
                            .visibleRange
                    ) {
                        this.xAxis
                            .visibleRange.min =
                            preservedMinimum;

                        this.xAxis
                            .visibleRange.max =
                            preservedMaximum;

                        this.xAxis
                            .visibleRange.delta =
                            preservedDelta;
                    }
                }
            }
            else {
                this.xAxis
                    .baseModule
                    .calculateRangeAndInterval(
                        xAxisSize,
                        this.xAxis
                    );
            }

            this.xAxis.updateAxis();
        }
        findClipRect(
            this,
            this.chart.enableCanvas
        );

        const runtimeSeriesType: string =
            firstToLowerCase(
                this.type.replace(
                    '100',
                    ''
                )
            );

        const runtimeModuleName: string =
            runtimeSeriesType +
            'SeriesModule';

        const chartWithModules: {
            [key: string]: { render?: (series: Series, xAxis: Axis, yAxis: Axis, isInverted: boolean,
                pointAnimate?: boolean, pointUpdate?: boolean) => void }
        } = this.chart as unknown as {
            [key: string]: { render?: (series: Series, xAxis: Axis, yAxis: Axis, isInverted: boolean,
                pointAnimate?: boolean, pointUpdate?: boolean) => void }
        };
        if (
            !this.chart.enableCanvas &&
            this.seriesElement
        ) {
            const existingPointElements:
            NodeListOf<Element> =
                this.seriesElement
                    .querySelectorAll(
                        '[id*="_Point_"]'
                    );

            const elementsToRemove:
            Element[] =
                Array.prototype.slice.call(
                    existingPointElements
                ) as Element[];

            for (
                let pointElementIndex:
                number = 0;
                pointElementIndex <
                elementsToRemove.length;
                pointElementIndex++
            ) {
                const pointElement: Element =
                    elementsToRemove[
                        pointElementIndex as number
                    ];

                if (
                    pointElement &&
                    pointElement.parentNode
                ) {
                    pointElement.parentNode
                        .removeChild(
                            pointElement
                        );
                }
            }
        }
        /*
         * Apply the current clip rectangle translation.
         */
        this.seriesElement
            .setAttribute(
                'transform',
                'translate(' +
                this.clipRect.x +
                ',' +
                this.clipRect.y +
                ')'
            );

        /*
         * Preserve the original series clipping reference.
         */
        if (previousClipPath) {
            this.seriesElement
                .setAttribute(
                    'clip-path',
                    previousClipPath
                );
        }

        /*
         * Render the rebuilt point collection.
         */
        this.chart[firstToLowerCase(this.type.replace('100', '')) + 'SeriesModule'].render(
            this,
            this.xAxis,
            this.yAxis,
            this.chart
                .requireInvertedAxis,
            false
        );

        this.visiblePoints =
            getVisiblePoints(
                this
            );
        restoreChartState();

        return true;
    }
    private updatePoint(index: number): void {
        const point: Points = new Points();
        const textMappingName: string = this instanceof Series && this.marker.dataLabel.name ?
            this.marker.dataLabel.name : '';
        const xName: string = (this instanceof Series && this.type === 'Histogram') ? 'x' : this.xName;

        if (this.xAxis.valueType === 'Category') {
            this.pushCategoryPoint(point, index, textMappingName, xName);
        }
        else if (this.xAxis.valueType.indexOf('DateTime') > -1) {
            const point: Points = this.points[index as number];
            const option: DateFormatOptions = {
                skeleton: 'full',
                type: 'dateTime'
            };
            const dateParser: Function = this.chart.intl.getDateParser(option);
            const dateFormatter: Function = this.chart.intl.getDateFormat(option);
            this.pushDateTimePoint(point, index, textMappingName, xName, dateParser, dateFormatter);
        }
        else {
            this.pushDoublePoint(point, index, textMappingName, xName);
        }
    }

    /**
     * Formats the accessibility description for a chart series.
     *
     * @param {Points} point - Data point containing the values to be formatted.
     * @param {Series} series - Series containing the values to be formatted.
     * @param {string} format - String format with placeholders to be replaced with actual values.
     * @returns {string} The formatted accessibility description string.
     */
    public formatAccessibilityDescription(point: Points, series: Series): string {
        const format: string = series.accessibility.accessibilityDescriptionFormat;
        return format
            .replace('${series.name}', series && series.name ? series.name : '')
            .replace('${point.x}', point && isNullOrUndefined(point.x) && isNullXShown(series) ?
                String(getAccessibilityX(point, series)) : point && point.x ? point.x.toString() : '')
            .replace('${point.y}', point && point.y ? point.y.toString() : '')
            .replace('${point.high}', point && point.high ? point.high.toString() : '')
            .replace('${point.low}', point && point.low ? point.low.toString() : '')
            .replace('${point.close}', point && point.close ? point.close.toString() : '')
            .replace('${point.open}', point && point.open ? point.open.toString() : '')
            .replace('${point.maximum}', point && point.maximum ? point.maximum.toString() : '')
            .replace('${point.minimum}', point && point.minimum ? point.minimum.toString() : '')
            .replace('${point.median}', point && point.median ? point.median.toString() : '')
            .replace('${point.lowerQuartile}', point && point.lowerQuartile ? point.lowerQuartile.toString() : '')
            .replace('${point.upperQuartile}', point && point.upperQuartile ? point.upperQuartile.toString() : '');
    }
}
