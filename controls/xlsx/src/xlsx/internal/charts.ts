/**
 * Host-only chart APIs for DocIO, PPTX, and other Syncfusion products that
 * depend on `@syncfusion/ej2-xlsx` and need chart-part handoff +
 * `c:externalData` binding.
 *
 * **Not** part of the end-user public surface. Import from:
 *
 * ```ts
 * import {
 *   CHART_CONTENT_TYPE,
 *   CHART_REL_TYPE_STRICT,
 *   CHART_REL_TYPE_TRANSITIONAL,
 *   ChartType,
 *   InvalidChartError,
 *   type Chart,
 *   type ChartData,
 *   type ChartDataSource,
 *   type ChartHost,
 *   type ChartPartExport,
 *   type ChartSeries,
 *   type HostChartRelationship,
 *   type OfficeChartCreateOptions,
 *   type ParseOfficeChartOptions,
 *   asChartHost,
 *   createOfficeChart,
 *   exportChartPart,
 *   getChartDataSource,
 *   parseOfficeChart,
 *   setChartDataSource,
 * } from '@syncfusion/ej2-xlsx/internal/charts';
 * ```
 *
 * Public worksheet chart authoring (`addChart`, series, formatting) stays on
 * the package root. This subpath exposes the host contract that
 * `stripInternal` removes from `dist/index.d.ts`, plus {@link exportChartPart},
 * {@link createOfficeChart}, and {@link parseOfficeChart} for DOCX/PPTX
 * package writers.
 *
 * Hosts bind `c:externalData` **after** create via {@link setChartDataSource}
 * (or the {@link ChartHost.dataSource} setter). There is no create-time options
 * bag for host data sources.
 *
 * Office factories are additive and do **not** change existing XLSX worksheet
 * chart lifecycle (`addChart`, load, materialize).
 *
 * @packageDocumentation
 */

import {
    Chart,
    ChartDataSource,
    ChartSeries,
    ChartDataPoint,
    ChartDataPoints,
    ChartTrendline
} from '../worksheet/charts';
import {
    createOfficeChart,
    exportChartPart,
    parseOfficeChart
} from '../worksheet/charts';

export {
    Chart,
    ChartData,
    ChartDataSource,
    ChartPartExport,
    ChartSeries,
    ChartType,
    HostChartRelationship,
    OfficeChartCreateOptions,
    ParseOfficeChartOptions,
    parseChartSpace,
    serializeChartSpace
} from '../worksheet/charts';

export { InvalidChartError } from '../core/errors';

export {
    CHART_CONTENT_TYPE,
    CHART_REL_TYPE_STRICT,
    CHART_REL_TYPE_TRANSITIONAL
} from '../core/package/constants';

export { createOfficeChart, exportChartPart, parseOfficeChart };

/**
 * Chart handle with the host-only `dataSource` property restored.
 *
 * Use after `sheet.addChart(...)`, {@link createOfficeChart}, or
 * {@link parseOfficeChart} when the host must read or write
 * `c:externalData` relationship state. The public {@link Chart} interface
 * does not declare `dataSource`; this host interface is the typed surface.
 *
 * @private
 */
export interface ChartHost extends Chart {
    /**
     * Package relationship for `c:externalData`.
     * Default `{ kind: 'none' }`.
     *
     * @private
     */
    dataSource: ChartDataSource;
    /** True when the first series takes categories from a cell reference. @private */
    readonly isStringRef: boolean;
    /** Target of an external data source, if any. @private */
    readonly externalDataPath: string | undefined;
    /** One entry per series: category formula or literal categories. @private */
    readonly categories: ReadonlyArray<string | ReadonlyArray<string | number> | undefined>;
    /** Theme colour slot 0-11 from the Office default scheme. @private */
    getThemeColor(index: number): string | undefined;
}

/**
 * Series handle with host-only members restored.
 *
 * @private
 */
export interface ChartSeriesHost extends ChartSeries {
    readonly parentChart: Chart | undefined;
    /** Zero-based position in the chart; setting moves the series. */
    number: number;
    readonly enteredDirectlyValues: ReadonlyArray<number> | undefined;
    readonly enteredDirectlyCategoryLabels: ReadonlyArray<string | number> | undefined;
    readonly enteredDirectlyBubbles: ReadonlyArray<number> | undefined;
}

/** Data point with the host-only owning series. @private */
export interface ChartDataPointHost extends ChartDataPoint {
    readonly parentSeries: ChartSeries | undefined;
}

/** Trendline with the host-only owning series. @private */
export interface ChartTrendlineHost extends ChartTrendline {
    readonly parentSeries: ChartSeries | undefined;
}

/** Data-point collection with host-only `parentSeries` and `defaultDataPoint` (index `-1`, the series-wide format). @private */
export interface ChartDataPointsHost extends ChartDataPoints {
    readonly parentSeries: ChartSeries | undefined;
    readonly defaultDataPoint: ChartDataPoint | undefined;
}

/**
 * Narrow a public {@link ChartSeries} to {@link ChartSeriesHost}.
 *
 * @param {ChartSeries} series - Public series handle.
 * @returns {ChartSeriesHost} Same handle with host members typed.
 *
 * @private
 */
export function asChartSeriesHost(series: ChartSeries): ChartSeriesHost {
    return series as ChartSeriesHost;
}

/**
 * Read chart `c:externalData` relationship state.
 *
 * @param {Chart} chart - Chart handle from `sheet.addChart` / `sheet.charts`, or from
 *   {@link createOfficeChart} / {@link parseOfficeChart}.
 * @returns {ChartDataSource} Current data-source kind and relationship id when present.
 *
 * @private
 */
export function getChartDataSource(chart: Chart): ChartDataSource {
    return (chart as ChartHost).dataSource;
}

/**
 * Set chart `c:externalData` relationship state.
 *
 * Hosts own the related package part / external target; this library only
 * records the relationship id on the chart model and emits
 * `<c:externalData r:id="…"/>` on serialize / {@link exportChartPart}.
 * Invalid shapes throw `InvalidChartError`.
 *
 * @param {Chart} chart - Chart handle from `sheet.addChart` / `sheet.charts`, or from
 *   {@link createOfficeChart} / {@link parseOfficeChart}.
 * @param {ChartDataSource} dataSource - `none` | `embedded` | `external` binding.
 * @returns {void} Nothing.
 *
 * @private
 */
export function setChartDataSource(chart: Chart, dataSource: ChartDataSource): void {
    (chart as ChartHost).dataSource = dataSource;
}

/**
 * Narrow a public {@link Chart} to {@link ChartHost} for typed `dataSource`
 * access without repeating a cast at every call site.
 *
 * @param {Chart} chart - Public chart handle.
 * @returns {ChartHost} Same handle typed with host `dataSource`.
 *
 * @private
 */
export function asChartHost(chart: Chart): ChartHost {
    return chart as ChartHost;
}


/** Narrow a data-point collection to its host view. @private */
export function asChartDataPointsHost(points: ChartDataPoints): ChartDataPointsHost {
    return points as ChartDataPointsHost;
}

/** Narrow a data point to its host view. @private */
export function asChartDataPointHost(point: ChartDataPoint): ChartDataPointHost {
    return point as ChartDataPointHost;
}

/** Narrow a trendline to its host view. @private */
export function asChartTrendlineHost(trendline: ChartTrendline): ChartTrendlineHost {
    return trendline as ChartTrendlineHost;
}
