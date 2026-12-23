import { extend, getValue } from '@syncfusion/ej2-base';
import { MarkerSettingsModel, ErrorBarSettingsModel } from '../series/chart-series-model';
import { Chart } from '../chart';
import { Series, Points } from '../series/chart-series';
import { Rect } from '@syncfusion/ej2-svg-base';
import { Index } from '../../common/model/base';
import { CornerRadiusModel, LinearGradientModel, RadialGradientModel, GradientColorStopModel } from '../../common/model/base-model';
import { ChartLocation, PointData, appendChildElement, getValueXByPoint, getValueYByPoint } from '../../common/utils/helper';
import { BoostSeriesData, BoostDrawCommand, BoostGradient, BoostPrimitive, BoostReason, IHoverIndex } from './boost-interface';
import { buildLod, selectLod, lodVertices, LOD_MIN_ROWS } from './lod';
import { buildSeriesData, getRowCount, seriesKey, isOhlcType, isRangeType, getSeriesColumns, visibleSlice } from './data-processor';
import { SeriesColumns, getColumnRow, getColumnValue } from '../utils/column-data';
import { SortedXIndex, KdTreeIndex } from './kd-tree';
import { WebGLRenderer } from './webgl-renderer';
import { parseDash, applyDash, readGradient, boxUvs, rectUvs, pushRoundedRect } from './boost-style';
import { normalizeGradientStops } from '../../common/utils/helper';

const DEFAULT_NEGATIVE: string = '#C64E4A';

const BOOSTABLE: { [type: string]: BoostPrimitive } = {
    'Line': 'Line', 'StepLine': 'Line', 'Spline': 'Line', 'Scatter': 'Point', 'Column': 'Column', 'Bar': 'Column',
    'Area': 'Area', 'StepArea': 'Area', 'SplineArea': 'Area', 'RangeColumn': 'Column', 'Hilo': 'Column',
    'RangeArea': 'Area', 'RangeStepArea': 'Area', 'SplineRangeArea': 'Area', 'Bubble': 'Bubble',
    'Candle': 'Candle', 'HiloOpenClose': 'HiloOpenClose', 'Histogram': 'Column', 'Waterfall': 'Column', 'Pareto': 'Column',
    'StackingColumn': 'Column', 'StackingColumn100': 'Column', 'StackingBar': 'Column', 'StackingBar100': 'Column',
    'StackingArea': 'Area', 'StackingArea100': 'Area', 'StackingStepArea': 'Area', 'StackingLine': 'Line', 'StackingLine100': 'Line',
    'MultiColoredLine': 'Line', 'MultiColoredArea': 'Area'
};

interface SeriesState {
    data: BoostSeriesData;
    index: IHoverIndex;
    indexVersion: number;
    commands: BoostDrawCommand[];
    key: string;
    reason: BoostReason;
    boosted: boolean;
    markerCommands?: BoostDrawCommand[];
    errorCommands?: BoostDrawCommand[];
    sourcePoints?: Points[];
    sourceCount?: number;
}

let indicatorVersion: number = 1e9;

interface AxisRange { min: number; max: number; delta: number; }

let colorContext: CanvasRenderingContext2D;

/**
 * Converts a CSS colour into RGBA floats.
 *
 * @param {string} color - CSS colour.
 * @param {number} opacity - Opacity multiplier.
 * @returns {number[]} - r, g, b, a in 0..1.
 * @private
 */
export function parseColor(color: string, opacity: number): number[] {
    if (!colorContext) { colorContext = document.createElement('canvas').getContext('2d'); }
    colorContext.fillStyle = '#000000';
    colorContext.fillStyle = color || '#000000';
    const value: string = colorContext.fillStyle as string;
    let r: number = 0; let g: number = 0; let b: number = 0; let a: number = 1;
    if (value.charAt(0) === '#') {
        r = parseInt(value.substr(1, 2), 16); g = parseInt(value.substr(3, 2), 16); b = parseInt(value.substr(5, 2), 16);
    } else {
        const parts: string[] = value.replace(/rgba?\(|\)/g, '').split(',');
        r = +parts[0]; g = +parts[1]; b = +parts[2]; a = parts.length > 3 ? +parts[3] : 1;
    }
    return [r / 255, g / 255, b / 255, a * (opacity === undefined || opacity === null ? 1 : opacity)];
}

type PushRect = (x0: number, y0: number, x1: number, y1: number) => void;

/**
 * The `Boost` module renders high volume series with WebGL.
 */
export class Boost {
    private chart: Chart;
    private renderer: WebGLRenderer;
    private states: { [index: number]: SeriesState } = {};
    private queue: BoostDrawCommand[] = [];
    private lastQueue: BoostDrawCommand[] = [];
    private rendererFailed: boolean = false;
    /** Selected boosted points (series mode: point is NaN). @private */
    public selected: Index[] = [];
    /** Highlighted boosted points (series mode: point is NaN). @private */
    public highlighted: Index[] = [];

    /**
     * Constructor for the Boost module.
     *
     * @param {Chart} chart - Chart instance.
     * @private
     */
    constructor(chart: Chart) {
        this.chart = chart;
    }

    /**
     * Gets the module name.
     *
     * @returns {string} - Module name.
     */
    protected getModuleName(): string {
        return 'Boost';
    }

    private get pixelRatio(): number {
        const ratio: number = this.chart.boostSettings.pixelRatio;
        return ratio > 0 ? ratio : (window.devicePixelRatio || 1);
    }

    // Solid stand-in for a gradient fill: the first stop.
    private solid(series: Series): string {
        if (series.interior && series.interior.indexOf('url(') === 0) {
            const g: { gradientColorStop?: Object[] } = series.linearGradient && series.linearGradient.gradientColorStop &&
                series.linearGradient.gradientColorStop.length ? series.linearGradient : series.radialGradient;
            const stops: { color?: string }[] = g ? normalizeGradientStops(g.gradientColorStop as []) : [];
            return stops.length ? stops[0].color : '#000000';
        }
        return series.interior;
    }

    private styleKey(series: Series): string {
        const cr: CornerRadiusModel = series.cornerRadius;
        const lin: LinearGradientModel = series.linearGradient; const rad: RadialGradientModel = series.radialGradient;
        const stops: Function = (list: GradientColorStopModel[]): string => {
            return (list || []).map((t: GradientColorStopModel) => [t.offset, t.color, t.opacity, t.lighten, t.brighten].join(':')).join(';');
        };
        return [series.dashArray, series.border.dashArray,
            lin ? [lin.x1, lin.y1, lin.x2, lin.y2, stops(lin.gradientColorStop)].join(',') : '',
            rad ? [rad.cx, rad.cy, rad.r, stops(rad.gradientColorStop)].join(',') : '',
            cr ? [cr.topLeft, cr.topRight, cr.bottomLeft, cr.bottomRight].join(',') : '', series.negativeFillColor,
            series.emptyPointSettings.mode, series.emptyPointSettings.fill].join('|');
    }

    private state(series: Series): SeriesState {
        return this.states[seriesKey(series)];
    }

    private unsupportedReason(series: Series): BoostReason {
        const chart: Chart = this.chart;
        if (!BOOSTABLE[series.type] || series.category === 'TrendLine' || series.category === 'Indicator'
            || chart.stockChart || chart.enableCanvas || chart.chartAreaType === 'PolarRadar' || series.pointColorMapping
            || series.marker.dataLabel.visible || series.showNormalDistribution || (series.dragSettings.enable && !this.canDrag(series))
            || (series.errorBar.visible && series.errorBar.errorBarColorMapping)
            || series.xAxis.valueType === 'Category' || series.xAxis.valueType === 'DateTimeCategory'
            || series.xAxis.valueType === 'Logarithmic' || series.yAxis.valueType !== 'Double') {
            return 'UnsupportedFeature';
        }
        return null;
    }

    // Point drag edits a single y value, so it is limited to series that keep one y per row.
    private canDrag(series: Series): boolean {
        return !isRangeType(series) && !isOhlcType(series) && series.type !== 'Waterfall' && series.type !== 'Histogram'
            && series.type.indexOf('Stacking') === -1 && series.category !== 'Pareto';
    }

    /**
     * Sets the y value of a row of a boosted series (point drag) and writes it back to the source data.
     *
     * @param {Series} series - The series.
     * @param {number} index - Row index.
     * @param {number} value - New y value.
     * @returns {void}
     * @private
     */
    public setValue(series: Series, index: number, value: number): void {
        const data: BoostSeriesData = series.boostData;
        if (!data || index < 0 || index >= data.length) { return; }
        data.y[index as number] = value;
        data.lod = undefined; data.gpuVertices = undefined;
        data.version++;
        if (value < data.yMin) { data.yMin = value; }
        if (value > data.yMax) { data.yMax = value; }
        series.yMin = Math.min(series.yMin, value); series.yMax = Math.max(series.yMax, value);
        const columns: SeriesColumns = getSeriesColumns(series);
        const rows: Object[] = series.currentViewData as Object[];
        if (columns && columns.x && columns.y) {
            (columns.y as number[])[index as number] = value;
        }
        if (rows && rows[index as number]) {
            rows[index as number][series.yName] = value;
        }
    }

    /**
     * Light-weight points (x and y only) that feed the trendline calculation of a boosted series.
     *
     * @param {Series} series - The boosted series.
     * @returns {Points[]} - Stand-in points without gaps.
     * @private
     */
    public trendPoints(series: Series): Points[] {
        const data: BoostSeriesData = series.boostData;
        const Y: Float64Array | Float32Array = data.stackEnd || data.y;
        const result: Points[] = [];
        for (let i: number = 0; i < data.length; i++) {
            if (Y[i as number] === Y[i as number] && data.x[i as number] === data.x[i as number]) {
                result.push({ xValue: data.x[i as number], yValue: Y[i as number], index: result.length } as Points);
            }
        }
        return result;
    }

    /**
     * Boosts the series of a technical indicator when its source series is boosted.
     *
     * @param {Series} series - The indicator series.
     * @returns {boolean} - True when the series is drawn with WebGL.
     * @private
     */
    public prepareIndicator(series: Series): boolean {
        const chart: Chart = this.chart;
        const indicator: Object = chart.indicators[series.index];
        let source: Series = null;
        for (const item of chart.series as Series[]) {
            if (indicator && item.name === indicator['seriesName'] && item.isBoosted && item.boostData) { source = item; }
        }
        const type: string = series.type;
        const points: Points[] = series.points;
        const previous: SeriesState = this.state(series);
        if (!source || !BOOSTABLE[type as string] || !points || !points.length || !chart.boostSettings.enable || !this.ensureRenderer()) {
            if (previous) { previous.index.cancel(); delete this.states[seriesKey(series)]; }
            series.isBoosted = false; series.boostData = null;
            return false;
        }
        if (!previous || previous.sourcePoints !== points || previous.sourceCount !== points.length) {
            if (previous && previous.index) { previous.index.cancel(); }
            const range: boolean = isRangeType(series);
            const n: number = points.length;
            const x: Float64Array = new Float64Array(n); const y: Float64Array = new Float64Array(n);
            const low: Float64Array = range ? new Float64Array(n) : undefined;
            let xMin: number = Infinity; let xMax: number = -Infinity; let yMin: number = Infinity; let yMax: number = -Infinity;
            let sorted: boolean = true; let gaps: boolean = false; let minDelta: number = Infinity; let last: number = -Infinity;
            for (let i: number = 0; i < n; i++) {
                const pt: Points = points[i as number];
                const xv: number = pt.xValue;
                const yv: number = range ? +pt.high : pt.yValue;
                const lv: number = range ? +pt.low : yv;
                x[i as number] = xv; y[i as number] = yv;
                if (range) { low[i as number] = lv; }
                if (xv !== xv || yv !== yv || lv !== lv) { y[i as number] = NaN; gaps = true; continue; }
                if (xv < last) { sorted = false; }
                if (xv > last && xv - last < minDelta) { minDelta = xv - last; }
                last = xv;
                xMin = Math.min(xMin, xv); xMax = Math.max(xMax, xv);
                yMin = Math.min(yMin, yv, lv); yMax = Math.max(yMax, yv, lv);
            }
            const data: BoostSeriesData = {
                length: n, x: x, y: y, low: low, isXSorted: sorted, hasGaps: gaps, minDelta: minDelta === Infinity ? 1 : minDelta,
                xMin: xMin, xMax: xMax, yMin: yMin, yMax: yMax, version: ++indicatorVersion
            };
            this.states[seriesKey(series)] = {
                data: data, index: sorted ? new SortedXIndex() : new KdTreeIndex(), indexVersion: -1, commands: [], key: null,
                reason: 'Threshold', boosted: true, sourcePoints: points, sourceCount: n
            };
        }
        series.isBoosted = true;
        series.boostData = this.state(series).data;
        return true;
    }

    /**
     * Stand-in points of a boosted series for technical indicators, which read x, y, high, low, open, close and volume.
     *
     * @param {Series} series - The boosted series.
     * @returns {Points[]} - Stand-in points without gaps.
     * @private
     */
    public indicatorPoints(series: Series): Points[] {
        const data: BoostSeriesData = series.boostData;
        const ohlc: boolean = isOhlcType(series);
        const range: boolean = isRangeType(series);
        const isDate: boolean = series.xAxis.valueType.indexOf('DateTime') > -1;
        const rows: Object[] = series.currentViewData as Object[];
        const result: Points[] = [];
        for (let i: number = 0; i < data.length; i++) {
            const xv: number = data.x[i as number];
            const yv: number = data.y[i as number];
            if (yv !== yv || xv !== xv) { continue; }
            const point: Points = new Points();
            point.xValue = xv; point.yValue = yv; point.x = isDate ? new Date(xv) : xv; point.y = yv;
            point.index = result.length; point.visible = true;
            if (ohlc || range) {
                point.high = yv; point.low = data.low[i as number];
                if (ohlc) { point.open = data.open[i as number]; point.close = data.close[i as number]; }
            }
            if (series.volume && rows && rows[i as number]) {
                point.volume = +rows[i as number][series.volume];
            } else if (series.volume && series.columnSource) {
                point.volume = +getColumnValue(series.columnSource, series.volume, i);
            }
            result.push(point);
        }
        return result;
    }

    private hasErrorBar(series: Series): boolean {
        return series.errorBar.visible && !!this.chart.errorBarModule && this.chart.chartAreaType !== 'PolarRadar';
    }

    private errorKey(series: Series): string {
        if (!this.hasErrorBar(series)) { return ''; }
        const e: ErrorBarSettingsModel = series.errorBar;
        return [e.type, e.mode, e.direction, e.verticalError, e.horizontalError, e.verticalPositiveError, e.verticalNegativeError,
            e.horizontalPositiveError, e.horizontalNegativeError, e.color, e.width, e.errorBarCap.color, e.errorBarCap.width,
            e.errorBarCap.length].join(',');
    }

    private errorValue(series: Series, setting: number | string, row: number): number {
        if (typeof setting === 'string') {
            const rows: Object[] = series.currentViewData as Object[];
            const item: Object = rows && rows[row as number];
            if (!item && series.columnSource) {
                const cell: number = +getColumnValue(series.columnSource, setting, row);
                return isNaN(cell) ? 0 : cell;
            }
            if (!item) { return 0; }
            const value: number = +(series.enableComplexProperty ? getValue(setting, item) : item[setting as string]);
            return isNaN(value) ? 0 : value;
        }
        return isNaN(+setting) ? 0 : +setting;
    }

    // Error amounts of one row in data units: [x plus, x minus, y plus, y minus].
    private errorAmounts(series: Series, data: BoostSeriesData, row: number, stat: number[]): number[] {
        const e: ErrorBarSettingsModel = series.errorBar;
        const vertical: boolean = e.mode === 'Vertical' || e.mode === 'Both';
        const horizontal: boolean = e.mode === 'Horizontal' || e.mode === 'Both';
        const plus: boolean = e.direction === 'Plus' || e.direction === 'Both';
        const minus: boolean = e.direction === 'Minus' || e.direction === 'Both';
        const yv: number = (data.stackEnd || data.y)[row as number];
        let ex: number = horizontal ? this.errorValue(series, e.horizontalError, row) : 0;
        let ey: number = vertical ? this.errorValue(series, e.verticalError, row) : 0;
        let exPlus: number; let exMinus: number; let eyPlus: number; let eyMinus: number;
        switch (e.type) {
        case 'Percentage':
            ex = ex / 100 * data.x[row as number]; ey = ey / 100 * yv;
            break;
        case 'StandardDeviation':
            ex = ex * (stat[2] + stat[0]); ey = ey * (stat[3] + stat[1]);
            break;
        case 'StandardError':
            ex = ex * stat[2] / Math.sqrt(stat[4]); ey = ey * stat[3] / Math.sqrt(stat[4]);
            break;
        }
        if (e.type === 'Custom') {
            exPlus = horizontal ? this.errorValue(series, e.horizontalPositiveError, row) : 0;
            exMinus = horizontal ? this.errorValue(series, e.horizontalNegativeError, row) : 0;
            eyPlus = vertical ? this.errorValue(series, e.verticalPositiveError, row) : 0;
            eyMinus = vertical ? this.errorValue(series, e.verticalNegativeError, row) : 0;
        } else {
            exPlus = exMinus = ex; eyPlus = eyMinus = ey;
        }
        return [plus ? exPlus : 0, minus ? exMinus : 0, plus ? eyPlus : 0, minus ? eyMinus : 0];
    }

    // Mean and sample deviation of x and y, used by the StandardDeviation and StandardError types: [xMean, yMean, xDev, yDev, count].
    private errorStatistics(series: Series, data: BoostSeriesData): number[] {
        const Y: Float64Array | Float32Array = data.stackEnd || data.y;
        let n: number = 0; let sx: number = 0; let sy: number = 0;
        for (let i: number = 0; i < data.length; i++) {
            if (Y[i as number] !== Y[i as number]) { continue; }
            n++; sx += data.x[i as number]; sy += Y[i as number];
        }
        const mx: number = n ? sx / n : 0; const my: number = n ? sy / n : 0;
        let qx: number = 0; let qy: number = 0;
        for (let i: number = 0; i < data.length; i++) {
            if (Y[i as number] !== Y[i as number]) { continue; }
            qx += Math.pow(data.x[i as number] - mx, 2); qy += Math.pow(Y[i as number] - my, 2);
        }
        return [mx, my, n > 1 ? Math.sqrt(qx / (n - 1)) : 0, n > 1 ? Math.sqrt(qy / (n - 1)) : 0, n];
    }

    /**
     * Extends the series range so that the error bars are inside the axis range.
     *
     * @param {Series} series - The boosted series.
     * @returns {void}
     * @private
     */
    public extendForErrorBars(series: Series): void {
        const data: BoostSeriesData = series.boostData;
        if (!data || !this.hasErrorBar(series) || series.errorBar.mode === 'Horizontal') { return; }
        const Y: Float64Array | Float32Array = data.stackEnd || data.y;
        const needStat: boolean = series.errorBar.type === 'StandardDeviation' || series.errorBar.type === 'StandardError';
        const stat: number[] = needStat ? this.errorStatistics(series, data) : null;
        let lo: number = series.yMin; let hi: number = series.yMax;
        for (let i: number = 0; i < data.length; i++) {
            const yv: number = Y[i as number];
            if (yv !== yv) { continue; }
            const amounts: number[] = this.errorAmounts(series, data, i, stat);
            if (yv + amounts[2] > hi) { hi = yv + amounts[2]; }
            if (yv - amounts[3] < lo) { lo = yv - amounts[3]; }
        }
        if (series.yAxis.maximum === null || series.yAxis.maximum === undefined) { series.yMax = hi; }
        if (series.yAxis.minimum === null || series.yAxis.minimum === undefined) { series.yMin = lo; }
    }

    // Error bars are drawn as thin quads: one stem per direction and a cap at every end.
    private buildErrorBars(series: Series, data: BoostSeriesData, clip: Rect, xr: AxisRange, yr: AxisRange,
                           canvasW: number, canvasH: number, stamp: string): BoostDrawCommand[] {
        const e: ErrorBarSettingsModel = series.errorBar;
        const slice: number[] = visibleSlice(data, xr.min, xr.max);
        const p: number[] = this.axisParams(series, clip, xr, yr);
        const inverted: boolean = p[4] === 1;
        const Y: Float64Array | Float32Array = data.stackEnd || data.y;
        const needStat: boolean = e.type === 'StandardDeviation' || e.type === 'StandardError';
        const stat: number[] = needStat ? this.errorStatistics(series, data) : null;
        const theme: string = this.chart.themeStyle ? this.chart.themeStyle.errorBar : '#000000';
        const stemColor: number[] = parseColor(e.color || theme, 1);
        const capColor: number[] = parseColor(e.errorBarCap.color || e.color || theme, 1);
        const stemWidth: number = Math.max(e.width, 1) / 2;
        const capWidth: number = Math.max(e.errorBarCap.width, 1) / 2;
        const capLength: number = e.errorBarCap.length;
        const sx: number = clip.x; const sy: number = clip.y;
        const buffers: { stem: number[], cap: number[] } = { stem: [], cap: [] };
        const pos: Function = (xv: number, yv: number): number[] => {
            const a: number = p[0] + p[1] * (xv - xr.min); const b: number = p[2] + p[3] * (yv - yr.min);
            return inverted ? [sx + b, sy + a] : [sx + a, sy + b];
        };
        const quad: Function = (out: number[], a: number[], b: number[], half: number): void => {
            const dx: number = b[0] - a[0]; const dy: number = b[1] - a[1];
            const len: number = Math.sqrt(dx * dx + dy * dy);
            if (len === 0) { return; }
            const nx: number = -dy / len * half; const ny: number = dx / len * half;
            out.push(a[0] + nx, a[1] + ny, a[0] - nx, a[1] - ny, b[0] + nx, b[1] + ny,
                     b[0] + nx, b[1] + ny, a[0] - nx, a[1] - ny, b[0] - nx, b[1] - ny);
        };
        const cap: Function = (at: number[], along: number[]): void => {
            const dx: number = along[0] - at[0]; const dy: number = along[1] - at[1];
            const len: number = Math.sqrt(dx * dx + dy * dy);
            if (len === 0) { return; }
            const ux: number = -dy / len * capLength; const uy: number = dx / len * capLength;
            quad(buffers.cap, [at[0] - ux, at[1] - uy], [at[0] + ux, at[1] + uy], capWidth);
        };
        for (let i: number = slice[0]; i < slice[1]; i++) {
            const yv: number = Y[i as number]; const xv: number = data.x[i as number];
            if (yv !== yv || xv < xr.min || xv > xr.max) { continue; }
            const amounts: number[] = this.errorAmounts(series, data, i, stat);
            const mid: number[] = pos(xv, yv);
            const ends: number[][][] = [];
            if (e.mode === 'Horizontal' || e.mode === 'Both') {
                ends.push([pos(xv + amounts[0], yv), pos(xv - amounts[1], yv)]);
            }
            if (e.mode === 'Vertical' || e.mode === 'Both') {
                ends.push([pos(xv, yv + amounts[2]), pos(xv, yv - amounts[3])]);
            }
            const plus: boolean = e.direction === 'Plus' || e.direction === 'Both';
            const minus: boolean = e.direction === 'Minus' || e.direction === 'Both';
            for (const pair of ends) {
                quad(buffers.stem, plus ? pair[0] : mid, minus ? pair[1] : mid, stemWidth);
                if (plus) { cap(pair[0], mid); }
                if (minus) { cap(pair[1], mid); }
            }
        }
        const commands: BoostDrawCommand[] = [];
        const make: Function = (slot: string, list: number[], color: number[]): void => {
            if (!list.length) { return; }
            commands.push({
                series: series, slot: slot, primitive: BOOSTABLE[series.type], vertices: new Float32Array(list), floatCount: list.length,
                runs: [[0, list.length / 2]], gl: 'TRIANGLES', clip: clip, color: color, markerSize: 1,
                matrix: [2 / canvasW, -2 / canvasH], offset: [-1, 1], key: slot + stamp, round: false
            });
        };
        make('es', buffers.stem, stemColor);
        make('ec', buffers.cap, capColor);
        return commands;
    }

    private memoryNotified: boolean = false;

    private notifyMemory(): void {
        if (this.memoryNotified) { return; }
        this.memoryNotified = true;
        this.chart.trigger('boostFallback', { reason: 'GPUMemory', message: 'The data exceeds the GPU memory budget; fewer points are drawn.' });
    }

    // Counts first: returns the row stride that keeps rows * floatsPerRow inside the adaptive GPU budget.
    private budgetStride(rows: number, floatsPerRow: number): number {
        const budget: number = this.renderer ? this.renderer.gpuBudget : 4194304;
        const stride: number = Math.max(1, Math.ceil(rows * floatsPerRow / budget));
        if (stride > 1) { this.notifyMemory(); }
        return stride;
    }

    private ensureRenderer(): boolean {
        if (this.renderer) { return this.renderer.isAvailable; }
        if (this.rendererFailed) { return false; }
        const renderer: WebGLRenderer = new WebGLRenderer();
        if (!renderer.init(this.chart)) {
            this.rendererFailed = true;
            this.chart.trigger('boostFallback', { reason: 'NoWebGL', message: 'WebGL is not available; the SVG renderer is used.' });
            return false;
        }
        renderer.onGpuMemory(() => this.notifyMemory());
        renderer.onContextLost(() => {
            this.chart.trigger('boostFallback', { reason: 'ContextLost', message: 'The WebGL context was lost.' });
            for (const key of Object.keys(this.states)) {
                const state: SeriesState = this.states[key as string];
                if (!state || !state.boosted) { continue; }
                state.boosted = false; state.reason = 'ContextLost';
                const lost: Series = this.chart.visibleSeries.filter((item: Series) => seriesKey(item) === key)[0];
                if (lost) { this.chart.trigger('boostStateChanged', { series: lost, isBoosted: false, reason: 'ContextLost' }); }
            }
            this.chart.isChartBoosted = false;
        });
        renderer.onContextRestored(() => {
            for (const key of Object.keys(this.states)) { this.states[+key].key = null; }
            if (this.chart.element) { this.chart.refreshBound(); }
        });
        this.renderer = renderer;
        return true;
    }

    /**
     * Decides whether the series data is processed in columnar form. Called before points are built.
     *
     * @param {Series} series - The series.
     * @returns {boolean} - True when the series is drawn with WebGL.
     * @private
     */
    public canBoostData(series: Series): boolean {
        const chart: Chart = this.chart;
        let reason: BoostReason = null;
        let boost: boolean = false;
        if (!chart.boostSettings.enable || series.boostThreshold === 0) {
            reason = 'Disabled';
        } else {
            reason = this.unsupportedReason(series);
            if (!reason) {
                const rows: number = getRowCount(series);
                const previous: SeriesState = this.state(series);
                const threshold: number = previous && previous.boosted ? series.boostThreshold * 0.9 : series.boostThreshold;
                if (rows >= threshold) {
                    boost = true; reason = 'Threshold';
                } else {
                    let boostable: number = 0;
                    for (const item of chart.series as Series[]) {
                        if (BOOSTABLE[item.type] && item.boostThreshold !== 0) { boostable++; }
                    }
                    if (boostable >= chart.boostSettings.seriesThreshold) {
                        boost = true; reason = 'SeriesThreshold';
                    } else {
                        reason = 'BelowThreshold';
                    }
                }
            }
        }
        if (boost && !this.ensureRenderer()) {
            boost = false; reason = 'NoWebGL';
        }
        const previous: SeriesState = this.state(series);
        const wasBoosted: boolean = !!(previous && previous.boosted);
        if (previous && previous.index) { previous.index.cancel(); }
        series.isBoosted = boost;
        if (boost) {
            const data: BoostSeriesData = buildSeriesData(series);
            series.boostData = data;
            this.states[seriesKey(series)] = {
                data: data, index: data.isXSorted ? new SortedXIndex() : new KdTreeIndex(), indexVersion: -1,
                commands: [], key: null, reason: reason, boosted: true
            };
        } else {
            series.boostData = null;
            this.states[seriesKey(series)] = {
                data: null, index: null, indexVersion: -1, commands: [], key: null, reason: reason, boosted: false
            };
        }
        if (wasBoosted !== boost) {
            chart.trigger('boostStateChanged', { series: series, isBoosted: boost, reason: reason });
        }
        chart.isChartBoosted = this.anyBoosted();
        return boost;
    }

    private anyBoosted(): boolean {
        for (const key of Object.keys(this.states)) { if (this.states[+key].boosted) { return true; } }
        return false;
    }

    /**
     * Whether the series is drawn with WebGL.
     *
     * @param {Series} series - The series.
     * @returns {boolean} - True when boosted.
     * @private
     */
    public isBoosted(series: Series): boolean {
        return !!(series.isBoosted && series.boostData && this.renderer && this.renderer.isAvailable);
    }

    /**
     * Reason of the current state of the series.
     *
     * @param {Series} series - The series.
     * @returns {BoostReason} - The reason.
     * @private
     */
    public reasonFor(series: Series): BoostReason {
        const state: SeriesState = this.state(series);
        return state ? state.reason : null;
    }

    /**
     * Clears the queue at the start of a render pass.
     *
     * @returns {void}
     * @private
     */
    public beginFrame(): void {
        this.queue = [];
    }

    /**
     * Builds the draw commands for the series within the current axis ranges.
     *
     * @param {Series} series - The series to render.
     * @param {boolean} labels - Indicates whether data labels should be included.
     * @returns {void}
     * @private
     */
    public renderSeries(series: Series, labels: boolean = true): void {
        const state: SeriesState = this.state(series);
        const data: BoostSeriesData = state.data;
        const clip: Rect = series.clipRect;
        const xr: AxisRange = series.xAxis.visibleRange as AxisRange;
        const yr: AxisRange = series.yAxis.visibleRange as AxisRange;
        const primitive: BoostPrimitive = BOOSTABLE[series.type];
        const hasMarker: boolean = this.hasMarker(series);
        // GPU translation uploads every row unreduced; Point data larger than the GPU budget uses the density-reduced CPU build.
        const budget: number = this.renderer ? this.renderer.gpuBudget : 4194304;
        const gpu: boolean = this.chart.boostSettings.useGPUTranslation && !data.hasGaps && !this.chart.requireInvertedAxis && !hasMarker &&
            ((primitive === 'Point' && data.length * 2 <= budget) || (primitive === 'Line' && series.type === 'Line' && !(series.width > 1) && !parseDash(series.dashArray) &&
                !readGradient(series, parseColor)));
        const canvasW: number = this.chart.availableSize.width;
        const canvasH: number = this.chart.availableSize.height;
        const color: number[] = parseColor(this.solid(series), series.opacity);
        const key: string = [data.version, xr.min, xr.max, yr.min, yr.max, clip.x, clip.y, clip.width, clip.height, canvasW, canvasH,
            series.xAxis.isAxisInverse, series.yAxis.isAxisInverse, this.chart.requireInvertedAxis, series.width, series.marker.width,
            series.columnWidth, series.columnWidthInPixel, series.interior, series.opacity, series.border.color,
            series.border.width, series.segmentAxis, this.segmentKey(series),
            gpu, this.pixelRatio, series.maxRadius, series.minRadius, this.chart.initialClipRect.width,
            this.chart.initialClipRect.height, series.bearFillColor, series.bullFillColor, series.enableSolidCandles, data.stackVersion,
            hasMarker, series.marker.width, series.marker.fill, series.marker.opacity, series.marker.border.color,
            series.marker.border.width, series.marker.isFilled, series.marker.offset.x, series.marker.offset.y,
            this.errorKey(series), this.styleKey(series)].join('|');
        // GPU translation keeps data-space vertices, so a pan, zoom or resize only changes uniforms and the LOD level.
        const lodLevel: number = gpu ? this.lodLevel(series, data, xr, clip) : -1;
        const viewFree: boolean = gpu && !this.hasErrorBar(series);
        const cacheKey: string = viewFree ? ['gpu', data.version, lodLevel, series.width, series.marker.width, series.interior,
            series.opacity, this.pixelRatio, series.type, this.styleKey(series)].join('|') : key;
        if (state.key !== cacheKey) {
            state.commands = gpu ? this.buildGpu(series, data, clip, xr, yr, color, primitive, canvasW, canvasH, lodLevel) :
                this.buildCpu(series, data, clip, xr, yr, color, primitive, canvasW, canvasH, key);
            if (series.type === 'MultiColoredLine' || series.type === 'MultiColoredArea') {
                state.commands = this.splitSegments(series, state.commands, clip, xr, yr);
            }
            if (primitive === 'Area' && this.negativeColor(series) && !isRangeType(series) && !data.stackStart) {
                state.commands = this.splitNegative(series, state.commands, clip, xr, yr);
            }
            state.markerCommands = hasMarker ? this.buildMarkers(series, data, clip, xr, yr, canvasW, canvasH, key) : [];
            state.errorCommands = this.hasErrorBar(series) ? this.buildErrorBars(series, data, clip, xr, yr, canvasW, canvasH, key) : [];
            state.key = cacheKey;
        } else if (gpu) {
            this.updateGpuUniforms(state.commands[0], series, clip, xr, yr, canvasW, canvasH);
        }
        for (const cmd of this.interactionCommands(series, state, canvasW, canvasH)) { this.queue.push(cmd); }
        if (labels) { this.renderLabels(series, state); }
        if (state.indexVersion !== data.version) {
            state.indexVersion = data.version;
            const chunk: number = this.chart.boostSettings.chunkSize > 0 ? this.chart.boostSettings.chunkSize : 3000;
            state.index.build(data, chunk, () => { /* index build complete */ });
        }
    }

    // Pixel mapping local to the clip rect: pos = base + factor * (value - min).
    // Returns [xBase, xFactor, yBase, yFactor, inverted].
    private axisParams(series: Series, clip: Rect, xr: AxisRange, yr: AxisRange): number[] {
        const inverted: boolean = this.chart.requireInvertedAxis;
        const xLen: number = inverted ? clip.height : clip.width;
        const yLen: number = inverted ? clip.width : clip.height;
        const xInv: boolean = series.xAxis.isAxisInverse;
        const yInv: boolean = series.yAxis.isAxisInverse;
        const xf: number = xr.delta === 0 ? 0 : xLen / xr.delta;
        const yf: number = yr.delta === 0 ? 0 : yLen / yr.delta;
        if (!inverted) {
            return [xInv ? xLen : 0, xInv ? -xf : xf, yInv ? 0 : yLen, yInv ? yf : -yf, 0];
        }
        return [xInv ? 0 : xLen, xInv ? xf : -xf, yInv ? yLen : 0, yInv ? -yf : yf, 1];
    }

    private buildCpu(series: Series, data: BoostSeriesData, clip: Rect, xr: AxisRange, yr: AxisRange, color: number[],
                     primitive: BoostPrimitive, canvasW: number, canvasH: number, stamp: string): BoostDrawCommand[] {
        const slice: number[] = visibleSlice(data, xr.min, xr.max);
        let start: number = slice[0]; let end: number = slice[1];
        const p: number[] = this.axisParams(series, clip, xr, yr);
        const inverted: boolean = p[4] === 1;
        const ox: number = clip.x; const oy: number = clip.y;
        let X: Float64Array | Float32Array = data.x; let Y: Float64Array | Float32Array = data.stackEnd || data.y;
        if (primitive === 'Area' && series.type === 'Area' && data.isXSorted && !data.hasGaps && data.length >= LOD_MIN_ROWS
            && !data.stackEnd && !this.hasMarker(series)) {
            // Area LOD: the visible rows are replaced by one min/max pair per block of the pyramid.
            if (!data.lod) { data.lod = buildLod(data); }
            const level: number = selectLod(data.lod, end - start, inverted ? clip.height : clip.width);
            if (level >= 0) {
                const size: number = data.lod.blockSizes[level as number]; const values: Float32Array = data.lod.levels[level as number];
                const first: number = Math.floor(start / size); const last: number = Math.min(Math.ceil(end / size), values.length / 2);
                const lx: Float64Array = new Float64Array((last - first) * 2); const ly: Float64Array = new Float64Array(lx.length);
                for (let b: number = first, j: number = 0; b < last; b++) {
                    const xv: number = data.x[b * size];
                    lx[j as number] = xv; ly[j++] = values[b * 2] + data.yMin;
                    lx[j as number] = xv; ly[j++] = values[b * 2 + 1] + data.yMin;
                }
                X = lx; Y = ly; start = 0; end = lx.length;
            }
        }
        const xb: number = p[0]; const xs: number = p[1]; const yb: number = p[2]; const ys: number = p[3];
        const commands: BoostDrawCommand[] = [];
        const matrix: number[] = [2 / canvasW, -2 / canvasH];
        const offset: number[] = [-1, 1];
        const gradient: BoostGradient = readGradient(series, parseColor);
        const make: Function = (slot: string, gl: BoostDrawCommand['gl'], verts: Float32Array, count: number, runs: number[][],
                                c: number[], size: number, round: boolean): void => {
            commands.push({
                series: series, slot: slot, primitive: primitive, vertices: verts, floatCount: count, runs: runs, gl: gl, clip: clip,
                color: c, markerSize: size, matrix: matrix, offset: offset, key: slot + stamp, round: round
            });
        };
        if (primitive === 'Point') {
            const cellsW: number = Math.max(1, Math.ceil(clip.width)); const cellsH: number = Math.max(1, Math.ceil(clip.height));
            // More rows than pixels: keep one point per pixel cell, so the vertices follow the screen, not the row count.
            const dense: boolean = end - start > cellsW * cellsH;
            const occupied: Uint8Array = dense ? new Uint8Array(cellsW * cellsH) : null;
            const stride: number = dense ? 1 : this.budgetStride(end - start, 2);
            const verts: Float32Array = new Float32Array(dense ? cellsW * cellsH * 2 : Math.ceil((end - start) / stride) * 2);
            let k: number = 0;
            for (let i: number = start; i < end; i += stride) {
                const yv: number = Y[i as number];
                if (yv !== yv) { continue; }
                const a: number = xb + xs * (X[i as number] - xr.min);
                const b: number = yb + ys * (yv - yr.min);
                if (dense) {
                    const cx: number = Math.floor(inverted ? b : a); const cy: number = Math.floor(inverted ? a : b);
                    if (cx < 0 || cy < 0 || cx >= cellsW || cy >= cellsH) { continue; }
                    if (occupied[cy * cellsW + cx]) { continue; }
                    occupied[cy * cellsW + cx] = 1;
                }
                verts[k++] = ox + (inverted ? b : a);
                verts[k++] = oy + (inverted ? a : b);
            }
            make('p', 'POINTS', verts, k, [[0, k / 2]], color, series.marker.width, true);
            return commands;
        }
        if (primitive === 'Bubble') {
            const base: number = Math.max(this.chart.initialClipRect.height, this.chart.initialClipRect.width);
            const hasRadius: boolean = series.maxRadius !== null && series.minRadius !== null;
            const minRadius: number = hasRadius ? series.minRadius * base / 100 : 1;
            const radiusRange: number = hasRadius ? (series.maxRadius - series.minRadius) * base / 100 : base / 10;
            const maxSize: number = data.sizeMax > 0 ? data.sizeMax : 1;
            const cell: number = 4;
            const cellsW: number = Math.max(1, Math.ceil(clip.width / cell));
            const cellsH: number = Math.max(1, Math.ceil(clip.height / cell));
            // More rows than 4 px cells: draw the largest bubble of each cell with fewer segments.
            const dense: boolean = end - start > cellsW * cellsH;
            const segments: number = dense ? 8 : 16;
            const best: Int32Array = dense ? new Int32Array(cellsW * cellsH).fill(-1) : null;
            if (dense) {
                for (let i: number = start; i < end; i++) {
                    const yv: number = Y[i as number];
                    if (yv !== yv) { continue; }
                    const a: number = xb + xs * (X[i as number] - xr.min);
                    const b: number = yb + ys * (yv - yr.min);
                    const cx: number = Math.floor((inverted ? b : a) / cell); const cy: number = Math.floor((inverted ? a : b) / cell);
                    if (cx < 0 || cy < 0 || cx >= cellsW || cy >= cellsH) { continue; }
                    const slot: number = cy * cellsW + cx;
                    if (best[slot as number] < 0 || Math.abs(data.size[i as number]) > Math.abs(data.size[best[slot as number]])) {
                        best[slot as number] = i;
                    }
                }
            }
            const stride: number = dense ? 1 : this.budgetStride(end - start, segments * 6);
            const verts: Float32Array = new Float32Array(dense ? cellsW * cellsH * segments * 6 :
                Math.ceil((end - start) / stride) * segments * 6);
            let k: number = 0;
            for (let i: number = start; i < end; i += stride) {
                const yv: number = Y[i as number];
                if (yv !== yv) { continue; }
                const a: number = xb + xs * (X[i as number] - xr.min);
                const b: number = yb + ys * (yv - yr.min);
                if (dense) {
                    const cx: number = Math.floor((inverted ? b : a) / cell); const cy: number = Math.floor((inverted ? a : b) / cell);
                    if (cx < 0 || cy < 0 || cx >= cellsW || cy >= cellsH || best[cy * cellsW + cx] !== i) { continue; }
                }
                const cx: number = ox + (inverted ? b : a); const cy: number = oy + (inverted ? a : b);
                let radius: number = Math.abs(data.size[i as number] / maxSize);
                radius = (hasRadius ? minRadius + radiusRange * radius : radiusRange * radius) || minRadius;
                for (let seg: number = 0; seg < segments; seg++) {
                    const a0: number = seg / segments * 2 * Math.PI; const a1: number = (seg + 1) / segments * 2 * Math.PI;
                    verts[k++] = cx; verts[k++] = cy;
                    verts[k++] = cx + radius * Math.cos(a0); verts[k++] = cy + radius * Math.sin(a0);
                    verts[k++] = cx + radius * Math.cos(a1); verts[k++] = cy + radius * Math.sin(a1);
                }
            }
            make('b', 'TRIANGLES', verts, k, [[0, k / 2]], color, 1, false);
            return commands;
        }
        const isRange: boolean = isRangeType(series) || (!!data.stackStart && primitive !== 'Line');
        const L: Float64Array = data.stackStart || data.low;
        if (primitive === 'HiloOpenClose') {
            const widthFraction: number = (series.columnWidth === null || isNaN(+series.columnWidth)) ? 0.7
                : Math.min(series.columnWidth, 1);
            const xLen: number = inverted ? clip.height : clip.width;
            const widthPx: number = series.columnWidthInPixel ? series.columnWidthInPixel : Math.max(1, data.minDelta * (xr.delta
                ? xLen / xr.delta : 0) * widthFraction);
            const half: number = widthPx / 2;
            const borderWidth: number = Math.max(series.border.width, 1);
            const halfWick: number = borderWidth / 2;
            const bearColor: number[] = parseColor(series.bearFillColor || (series.chart.themeStyle ? series.chart.themeStyle.bearFillColor : '#2ecd71') || this.solid(series), series.opacity);
            const bullColor: number[] = parseColor(series.bullFillColor || (series.chart.themeStyle ? series.chart.themeStyle.bullFillColor : '#e74c3d') || this.solid(series), series.opacity);
            const bearVerts: Float32Array = new Float32Array((end - start) * 36);
            const bullVerts: Float32Array = new Float32Array((end - start) * 36);
            let bearK: number = 0;
            let bullK: number = 0;
            const O: Float64Array = data.open;
            const C: Float64Array = data.close;
            for (let i: number = start; i < end; i++) {
                const yv: number = Y[i as number];
                const lv: number = L[i as number];
                const ov: number = O[i as number];
                const cv: number = C[i as number];
                if (yv !== yv || lv !== lv || ov !== ov || cv !== cv) { continue; }
                const c: number = xb + xs * (X[i as number] - xr.min);
                const yHigh: number = yb + ys * (yv - yr.min);
                const yLow: number = yb + ys * (lv - yr.min);
                const yOpen: number = yb + ys * (ov - yr.min);
                const yClose: number = yb + ys * (cv - yr.min);
                const isBear: boolean = ov <= cv;
                const target: Float32Array = isBear ? bearVerts : bullVerts;
                let tk: number = isBear ? bearK : bullK;
                const pushRect: PushRect = (x0: number, y0: number, x1: number, y1: number): void => {
                    target[tk++] = x0; target[tk++] = y0;
                    target[tk++] = x1; target[tk++] = y0;
                    target[tk++] = x0; target[tk++] = y1;
                    target[tk++] = x0; target[tk++] = y1;
                    target[tk++] = x1; target[tk++] = y0;
                    target[tk++] = x1; target[tk++] = y1;
                };
                if (!inverted) {
                    pushRect(ox + c - halfWick, oy + Math.min(yHigh, yLow), ox + c + halfWick, oy + Math.max(yHigh, yLow));
                    pushRect(ox + c - half, oy + yOpen - halfWick, ox + c, oy + yOpen + halfWick);
                    pushRect(ox + c, oy + yClose - halfWick, ox + c + half, oy + yClose + halfWick);
                } else {
                    pushRect(ox + Math.min(yHigh, yLow), oy + c - halfWick, ox + Math.max(yHigh, yLow), oy + c + halfWick);
                    pushRect(ox + yOpen - halfWick, oy + c - half, ox + yOpen + halfWick, oy + c);
                    pushRect(ox + yClose - halfWick, oy + c, ox + yClose + halfWick, oy + c + half);
                }
                if (isBear) { bearK = tk; } else { bullK = tk; }
            }
            if (bearK > 0) {
                make('h_bear', 'TRIANGLES', bearVerts, bearK, [[0, bearK / 2]], bearColor, 1, false);
            }
            if (bullK > 0) {
                make('h_bull', 'TRIANGLES', bullVerts, bullK, [[0, bullK / 2]], bullColor, 1, false);
            }
            return commands;
        }
        if (primitive === 'Candle') {
            const widthFraction: number = (series.columnWidth === null || isNaN(+series.columnWidth)) ? 0.7
                : Math.min(series.columnWidth, 1);
            const xLen: number = inverted ? clip.height : clip.width;
            const widthPx: number = series.columnWidthInPixel ? series.columnWidthInPixel : Math.max(1, data.minDelta * (xr.delta
                ? xLen / xr.delta : 0) * widthFraction);
            const half: number = widthPx / 2;
            const borderWidth: number = Math.max(series.border.width, 1);
            const halfWick: number = borderWidth / 2;
            const bearColor: number[] = parseColor(series.bearFillColor || (series.chart.themeStyle ? series.chart.themeStyle.bearFillColor : '#2ecd71') || this.solid(series), series.opacity);
            const bullColor: number[] = parseColor(series.bullFillColor || (series.chart.themeStyle ? series.chart.themeStyle.bullFillColor : '#e74c3d') || this.solid(series), series.opacity);
            const bearVerts: Float32Array = new Float32Array((end - start) * 24);
            const bullVerts: Float32Array = new Float32Array((end - start) * 24);
            let bearK: number = 0;
            let bullK: number = 0;
            const O: Float64Array = data.open;
            const C: Float64Array = data.close;
            for (let i: number = start; i < end; i++) {
                const yv: number = Y[i as number];
                const lv: number = L[i as number];
                const ov: number = O[i as number];
                const cv: number = C[i as number];
                if (yv !== yv || lv !== lv || ov !== ov || cv !== cv) { continue; }
                const c: number = xb + xs * (X[i as number] - xr.min);
                const yHigh: number = yb + ys * (yv - yr.min);
                const yLow: number = yb + ys * (lv - yr.min);
                const yOpen: number = yb + ys * (ov - yr.min);
                const yClose: number = yb + ys * (cv - yr.min);
                const isBull: boolean = series.enableSolidCandles === false ? (i > 0 && C[i - 1] > cv) : (ov > cv);
                const target: Float32Array = isBull ? bullVerts : bearVerts;
                let tk: number = isBull ? bullK : bearK;
                const pushRect: PushRect = (x0: number, y0: number, x1: number, y1: number): void => {
                    target[tk++] = x0; target[tk++] = y0;
                    target[tk++] = x1; target[tk++] = y0;
                    target[tk++] = x0; target[tk++] = y1;
                    target[tk++] = x0; target[tk++] = y1;
                    target[tk++] = x1; target[tk++] = y0;
                    target[tk++] = x1; target[tk++] = y1;
                };
                const minBody: number = Math.min(yOpen, yClose);
                const maxBody: number = Math.max(Math.max(yOpen, yClose), minBody + 1);
                if (!inverted) {
                    pushRect(ox + c - halfWick, oy + Math.min(yHigh, yLow), ox + c + halfWick, oy + Math.max(yHigh, yLow));
                    pushRect(ox + c - half, oy + minBody, ox + c + half, oy + maxBody);
                } else {
                    pushRect(ox + Math.min(yHigh, yLow), oy + c - halfWick, ox + Math.max(yHigh, yLow), oy + c + halfWick);
                    pushRect(ox + minBody, oy + c - half, ox + maxBody, oy + c + half);
                }
                if (isBull) { bullK = tk; } else { bearK = tk; }
            }
            if (bearK > 0) {
                make('c_bear', 'TRIANGLES', bearVerts, bearK, [[0, bearK / 2]], bearColor, 1, false);
            }
            if (bullK > 0) {
                make('c_bull', 'TRIANGLES', bullVerts, bullK, [[0, bullK / 2]], bullColor, 1, false);
            }
            return commands;
        }
        if (primitive === 'Column') {
            const widthFraction: number = (series.columnWidth === null || isNaN(+series.columnWidth)) ? (series.type === 'Histogram' ? 1 : 0.7) : Math.min(series.columnWidth, 1);
            const xLen: number = inverted ? clip.height : clip.width;
            const widthPx: number = series.type === 'Hilo' ? Math.max(series.border.width, 1) : series.columnWidthInPixel ?
                series.columnWidthInPixel : Math.max(1, data.minDelta * (xr.delta ? xLen / xr.delta : 0) * widthFraction);
            const half: number = widthPx / 2;
            const baseValue: number = Math.min(Math.max(0, yr.min), yr.max);
            const bv: number = yb + ys * (baseValue - yr.min);
            const isWaterfall: boolean = series.type === 'Waterfall';
            const negColor: number[] = isRange ? null : this.negativeColor(series);
            const kindColors: number[][] = isWaterfall ? [color, parseColor(series.negativeFillColor, series.opacity),
                parseColor(series.summaryFillColor, series.opacity)] : negColor ? [color, negColor] : null;
            const cr: CornerRadiusModel = series.cornerRadius;
            const rounded: boolean = !!cr && (cr.topLeft > 0 || cr.topRight > 0 || cr.bottomLeft > 0 || cr.bottomRight > 0);
            const gradient: BoostGradient = readGradient(series, parseColor);
            const roundVerts: number[][] = []; const roundUvs: number[][] = [];
            const buckets: Float32Array[] = []; const counts: number[] = [];
            const bucketCount: number = isWaterfall ? 3 : negColor ? 2 : 1;
            // More rows than pixel columns: rows sharing a pixel column merge into one bar spanning their min and max extent.
            const dense: boolean = !rounded && end - start > 2 * Math.ceil(xLen);
            const pad: number = Math.ceil(half) + 1;
            const columns: number = Math.ceil(xLen) + 2 * pad + 1;
            const lows: Float64Array[] = []; const highs: Float64Array[] = [];
            const stride: number = dense ? 1 : this.budgetStride(end - start, rounded ? 48 : 12);
            for (let b: number = 0; b < bucketCount; b++) {
                buckets.push(new Float32Array(rounded || dense ? 0 : Math.ceil((end - start) / stride) * 12)); counts.push(0);
                roundVerts.push([]); roundUvs.push([]);
                if (dense) { lows.push(new Float64Array(columns).fill(Infinity)); highs.push(new Float64Array(columns).fill(-Infinity)); }
            }
            for (let i: number = start; i < end; i += stride) {
                const yv: number = Y[i as number];
                if (yv !== yv) { continue; }
                if (dense) {
                    const bk: number = isWaterfall ? data.waterfallKind[i as number] : (negColor && yv < 0 ? 1 : 0);
                    const ci: number = Math.round(xb + xs * (X[i as number] - xr.min)) + pad;
                    if (ci < 0 || ci >= columns) { continue; }
                    const tv: number = yb + ys * (yv - yr.min);
                    const bv2: number = isRange ? yb + ys * (L[i as number] - yr.min) : bv;
                    const lo: number = Math.min(tv, bv2); const hi: number = Math.max(tv, bv2);
                    if (lo < lows[bk as number][ci as number]) { lows[bk as number][ci as number] = lo; }
                    if (hi > highs[bk as number][ci as number]) { highs[bk as number][ci as number] = hi; }
                    continue;
                }
                const bucket: number = isWaterfall ? data.waterfallKind[i as number] : (negColor && yv < 0 ? 1 : 0);
                const verts: Float32Array = buckets[bucket as number];
                let k: number = counts[bucket as number];
                const c: number = xb + xs * (X[i as number] - xr.min);
                const t: number = yb + ys * (yv - yr.min);
                const bp: number = isRange ? yb + ys * (L[i as number] - yr.min) : bv;
                const l: number = c - half; const r: number = c + half;
                if (rounded) {
                    // The corners follow Column's SVG path: they swap for negative values and for inverted axes.
                    const neg: boolean = yv < 0;
                    const rad: number[] = yv === 0 ? [0, 0, 0, 0] : inverted ?
                        (neg ? [cr.topRight, cr.topLeft, cr.bottomRight, cr.bottomLeft] : [cr.topLeft, cr.topRight, cr.bottomLeft,
                            cr.bottomRight]) :
                        (neg ? [cr.bottomLeft, cr.bottomRight, cr.topLeft, cr.topRight] : [cr.topLeft, cr.topRight, cr.bottomLeft,
                            cr.bottomRight]);
                    const box: number[] = inverted ? [ox + Math.min(bp, t), oy + l, ox + Math.max(bp, t), oy + r] :
                        [ox + l, oy + Math.min(bp, t), ox + r, oy + Math.max(bp, t)];
                    pushRoundedRect(roundVerts[bucket as number], roundUvs[bucket as number], box, rad);
                    continue;
                }
                if (inverted) {
                    const b0: number = ox + bp; const t0: number = ox + t;
                    const top: number = oy + l; const bottom: number = oy + r;
                    verts[k++] = b0; verts[k++] = top; verts[k++] = b0; verts[k++] = bottom; verts[k++] = t0; verts[k++] = top;
                    verts[k++] = t0; verts[k++] = top; verts[k++] = b0; verts[k++] = bottom; verts[k++] = t0; verts[k++] = bottom;
                } else {
                    const b0: number = oy + bp; const t0: number = oy + t;
                    verts[k++] = ox + l; verts[k++] = b0; verts[k++] = ox + r; verts[k++] = b0; verts[k++] = ox + l; verts[k++] = t0;
                    verts[k++] = ox + l; verts[k++] = t0; verts[k++] = ox + r; verts[k++] = b0; verts[k++] = ox + r; verts[k++] = t0;
                }
                counts[isWaterfall ? data.waterfallKind[i as number] : 0] = k;
            }
            if (dense) {
                for (let b: number = 0; b < bucketCount; b++) {
                    let used: number = 0;
                    for (let ci: number = 0; ci < columns; ci++) {
                        if (lows[b as number][ci as number] <= highs[b as number][ci as number]) { used++; }
                    }
                    const verts: Float32Array = new Float32Array(used * 12); let k: number = 0;
                    for (let ci: number = 0; ci < columns; ci++) {
                        const lo: number = lows[b as number][ci as number]; const hi: number = highs[b as number][ci as number];
                        if (lo > hi) { continue; }
                        const l: number = ci - pad - half; const r: number = ci - pad + half;
                        if (inverted) {
                            const x0: number = ox + lo; const x1: number = ox + hi;
                            const y0: number = oy + l; const y1: number = oy + r;
                            verts[k++] = x0; verts[k++] = y0; verts[k++] = x0; verts[k++] = y1; verts[k++] = x1; verts[k++] = y0;
                            verts[k++] = x1; verts[k++] = y0; verts[k++] = x0; verts[k++] = y1; verts[k++] = x1; verts[k++] = y1;
                        } else {
                            const x0: number = ox + l; const x1: number = ox + r;
                            const y0: number = oy + lo; const y1: number = oy + hi;
                            verts[k++] = x0; verts[k++] = y0; verts[k++] = x1; verts[k++] = y0; verts[k++] = x0; verts[k++] = y1;
                            verts[k++] = x0; verts[k++] = y1; verts[k++] = x1; verts[k++] = y0; verts[k++] = x1; verts[k++] = y1;
                        }
                    }
                    buckets[b as number] = verts; counts[b as number] = k;
                }
            }
            for (let b: number = 0; b < buckets.length; b++) {
                if (rounded) {
                    buckets[b as number] = new Float32Array(roundVerts[b as number]);
                    counts[b as number] = roundVerts[b as number].length;
                }
                if (counts[b as number] > 0) {
                    make(b === 0 ? 'c' : 'c' + b, 'TRIANGLES', buckets[b as number], counts[b as number], [[0, counts[b as number] / 2]],
                         kindColors ? kindColors[b as number] : color, 1, false);
                    if (gradient && !isWaterfall && b === 0) {
                        this.applyGradient(commands[commands.length - 1], gradient,
                                           rounded ? new Float32Array(roundUvs[b as number]) :
                                               rectUvs(buckets[b as number], counts[b as number]));
                    }
                }
            }
            if (isWaterfall && series.connector.width > 0) {
                // addLine expands each connector segment into 12 floats of triangles.
                const cstride: number = this.budgetStride(end - start, 12);
                const conn: Float32Array = new Float32Array(Math.ceil((end - start) / cstride) * 4);
                const connRuns: number[][] = []; let ck: number = 0;
                for (let i: number = Math.max(start, 1); i < end; i += cstride) {
                    const level: number = data.stackEnd[i - 1];
                    if (level !== level || data.stackEnd[i as number] !== data.stackEnd[i as number]) { continue; }
                    const a0: number = xb + xs * (X[i - 1] - xr.min) + half; const a1: number = xb + xs * (X[i as number] - xr.min) - half;
                    const lv: number = yb + ys * (level - yr.min);
                    const first: number = ck / 2;
                    conn[ck++] = ox + (inverted ? lv : a0); conn[ck++] = oy + (inverted ? a0 : lv);
                    conn[ck++] = ox + (inverted ? lv : a1); conn[ck++] = oy + (inverted ? a1 : lv);
                    connRuns.push([first, 2]);
                }
                if (ck > 0) {
                    const connColor: number[] = parseColor(series.connector.color || this.solid(series), series.opacity);
                    this.addLine(commands, series, conn, ck, connRuns, connColor,
                                 series.connector.width, matrix, offset, 'wc', stamp, primitive);
                }
            }
            return commands;
        }
        // Line, StepLine and Area use a polyline in canvas pixels
        const isStep: boolean = series.type === 'StepLine' || series.type === 'StepArea' || series.type === 'StackingStepArea';
        const poly: Float32Array = new Float32Array((end - start) * (isStep ? 4 : 2));
        const poly2: Float32Array = isRange ? new Float32Array(poly.length) : null;
        const dropEmpty: boolean = series.emptyPointSettings.mode === 'Drop';
        const runStarts: number[] = [];
        let k: number = 0; let inRun: boolean = false;
        let lastX: number = 0; let lastY: number = 0; let lastX2: number = 0; let lastY2: number = 0;
        for (let i: number = start; i < end; i++) {
            const yv: number = Y[i as number];
            if (yv !== yv) { if (!dropEmpty) { inRun = false; } continue; }
            const a: number = xb + xs * (X[i as number] - xr.min);
            const b: number = yb + ys * (yv - yr.min);
            const px: number = ox + (inverted ? b : a); const py: number = oy + (inverted ? a : b);
            let px2: number = 0; let py2: number = 0;
            if (isRange) {
                const b2: number = yb + ys * (L[i as number] - yr.min);
                px2 = ox + (inverted ? b2 : a); py2 = oy + (inverted ? a : b2);
            }
            if (!inRun) {
                runStarts.push(k / 2); inRun = true;
            } else if (isStep) {
                if (isRange) { poly2[k as number] = inverted ? lastX2 : px2; poly2[(k + 1) as number] = inverted ? py2 : lastY2; }
                poly[k++] = inverted ? lastX : px; poly[k++] = inverted ? py : lastY;
            }
            if (isRange) { poly2[k as number] = px2; poly2[(k + 1) as number] = py2; lastX2 = px2; lastY2 = py2; }
            poly[k++] = px; poly[k++] = py;
            lastX = px; lastY = py;
        }
        const runs: number[][] = [];
        for (let r: number = 0; r < runStarts.length; r++) {
            const first: number = runStarts[r as number];
            const last: number = r + 1 < runStarts.length ? runStarts[r + 1] : k / 2;
            runs.push([first, last - first]);
        }
        if (primitive === 'Area' && isRange) {
            const strip: Float32Array = new Float32Array(k * 2);
            const stripRuns: number[][] = [];
            let s: number = 0;
            for (const run of runs) {
                const first: number = s / 2;
                for (let v: number = run[0]; v < run[0] + run[1]; v++) {
                    strip[s++] = poly[v * 2]; strip[s++] = poly[v * 2 + 1];
                    strip[s++] = poly2[v * 2]; strip[s++] = poly2[v * 2 + 1];
                }
                stripRuns.push([first, s / 2 - first]);
            }
            make('a', 'TRIANGLE_STRIP', strip, s, stripRuns, color, 1, false);
            this.applyGradient(commands[commands.length - 1], gradient, boxUvs(strip, s));
            if (series.border.width > 0) {
                const both: Float32Array = new Float32Array(k * 2);
                both.set(poly.subarray(0, k)); both.set(poly2.subarray(0, k), k);
                const bothRuns: number[][] = runs.concat(runs.map((r: number[]) => [r[0] + k / 2, r[1]]));
                this.addLine(commands, series, both, k * 2, bothRuns, parseColor(series.border.color || this.solid(series), 1),
                             series.border.width, matrix, offset, 'ao', stamp, primitive, parseDash(series.border.dashArray));
            }
            return commands;
        }
        if (primitive === 'Area') {
            const baseValue: number = Math.min(Math.max(0, yr.min), yr.max);
            const bv: number = yb + ys * (baseValue - yr.min);
            const by: number = inverted ? ox + bv : oy + bv;
            const strip: Float32Array = new Float32Array(k * 2);
            const stripRuns: number[][] = [];
            let s: number = 0;
            for (const run of runs) {
                const first: number = s / 2;
                for (let v: number = run[0]; v < run[0] + run[1]; v++) {
                    strip[s++] = poly[v * 2]; strip[s++] = poly[v * 2 + 1];
                    strip[s++] = inverted ? by : poly[v * 2]; strip[s++] = inverted ? poly[v * 2 + 1] : by;
                }
                stripRuns.push([first, s / 2 - first]);
            }
            make('a', 'TRIANGLE_STRIP', strip, s, stripRuns, color, 1, false);
            this.applyGradient(commands[commands.length - 1], gradient, boxUvs(strip, s));
            if (series.border.width > 0) {
                this.addLine(commands, series, poly, k, runs, parseColor(series.border.color || this.solid(series), 1),
                             series.border.width, matrix, offset, 'ao', stamp, primitive, parseDash(series.border.dashArray));
            }
            return commands;
        }
        this.addLine(commands, series, poly, k, runs, color, series.width, matrix, offset, 'l', stamp, primitive, parseDash(series.dashArray));
        return commands;
    }

    private segmentKey(series: Series): string {
        return series.segments ? series.segments.map((segment: { value?: Object, color?: string }) =>
            segment.value + ':' + segment.color).join(';') : '';
    }

    private segmentValue(value: Object, fallbackMax: number): number {
        if (value === null || value === undefined) { return fallbackMax; }
        if (value instanceof Date) { return value.getTime(); }
        const parsed: number = +value;
        return isNaN(parsed) ? new Date(value as string).getTime() : parsed;
    }

    // Repeats the line and fill commands once per segment; each repeat is scissored to its segment and uses its colour.
    // The vertices are shared, so they are uploaded only once.
    private splitSegments(series: Series, commands: BoostDrawCommand[], clip: Rect, xr: AxisRange, yr: AxisRange): BoostDrawCommand[] {
        if (!series.segments || !series.segments.length) { return commands; }
        const isX: boolean = series.segmentAxis !== 'Y';
        const range: AxisRange = isX ? xr : yr;
        const maxVal: number = range.min + range.delta;
        const bounds: { value: number, color: string }[] = series.segments.map((segment: { value?: Object, color?: string }) => {
            return { value: this.segmentValue(segment.value, maxVal), color: segment.color };
        }).sort((a: { value: number }, b: { value: number }) => a.value - b.value);
        if (bounds[bounds.length - 1].value < maxVal) {
            bounds.push({ value: maxVal, color: series.interior });
        }
        const p: number[] = this.axisParams(series, clip, xr, yr);
        const inverted: boolean = p[4] === 1;
        const base: number = isX ? p[0] : p[2]; const scale: number = isX ? p[1] : p[3];
        const result: BoostDrawCommand[] = [];
        const horizontalBand: boolean = isX === inverted;
        for (const cmd of commands) {
            if (cmd.slot !== 'a' && cmd.slot !== 'l') { result.push(cmd); continue; }
            for (let i: number = 0; i < bounds.length; i++) {
                const from: number = Math.max(i ? bounds[i - 1].value : range.min, range.min);
                const to: number = Math.min(bounds[i as number].value, range.min + range.delta);
                if (to <= from) { continue; }
                const c0: number = base + scale * (from - range.min); const c1: number = base + scale * (to - range.min);
                const lo: number = Math.min(c0, c1); const hi: number = Math.max(c0, c1);
                const rx: number = horizontalBand ? clip.x : clip.x + lo;
                const ry: number = horizontalBand ? clip.y + lo : clip.y;
                const rw: number = horizontalBand ? clip.width : hi - lo;
                const rh: number = horizontalBand ? hi - lo : clip.height;
                const left: number = Math.max(clip.x, rx); const top: number = Math.max(clip.y, ry);
                const right: number = Math.min(clip.x + clip.width, rx + rw);
                const bottom: number = Math.min(clip.y + clip.height, ry + rh);
                if (right <= left || bottom <= top) { continue; }
                result.push(extend({}, cmd, { clip: new Rect(left, top, right - left, bottom - top),
                    color: parseColor(bounds[i as number].color || this.solid(series), series.opacity) }) as BoostDrawCommand);
            }
        }
        return result;
    }

    private addLine(commands: BoostDrawCommand[], series: Series, poly: Float32Array, count: number, runs: number[][], color: number[],
                    width: number, matrix: number[], offset: number[], slot: string, stamp: string, primitive: BoostPrimitive,
                    dash: number[] = null): void {
        if (dash) {
            const dashed: { poly: Float32Array, count: number, runs: number[][] } = applyDash(poly, runs, dash);
            poly = dashed.poly; count = dashed.count; runs = dashed.runs;
        }
        const gradient: BoostGradient = slot === 'l' ? readGradient(series, parseColor) : null;
        const base: Object = { series: series, slot: slot, primitive: primitive, clip: series.clipRect, color: color, markerSize: 1,
            matrix: matrix, offset: offset, round: false, key: slot + stamp };
        if (!(width > 1)) {
            commands.push(extend({}, base, { vertices: poly, floatCount: count, runs: runs, gl: 'LINE_STRIP' }) as BoostDrawCommand);
            this.applyGradient(commands[commands.length - 1], gradient, gradient ? boxUvs(poly, count) : null);
            return;
        }
        // thick line: two triangles per segment, offset along the segment normal
        const half: number = width / 2;
        let segments: number = 0;
        for (const run of runs) { segments += Math.max(run[1] - 1, 0); }
        const tri: Float32Array = new Float32Array(segments * 12);
        let t: number = 0;
        for (const run of runs) {
            for (let v: number = run[0]; v < run[0] + run[1] - 1; v++) {
                const x0: number = poly[v * 2]; const y0: number = poly[v * 2 + 1];
                const x1: number = poly[v * 2 + 2]; const y1: number = poly[v * 2 + 3];
                const ex: number = x1 - x0; const ey: number = y1 - y0;
                const len: number = Math.sqrt(ex * ex + ey * ey);
                if (len === 0) { continue; }
                const nx: number = -ey / len * half; const ny: number = ex / len * half;
                tri[t++] = x0 + nx; tri[t++] = y0 + ny; tri[t++] = x0 - nx; tri[t++] = y0 - ny; tri[t++] = x1 + nx; tri[t++] = y1 + ny;
                tri[t++] = x1 + nx; tri[t++] = y1 + ny; tri[t++] = x0 - nx; tri[t++] = y0 - ny; tri[t++] = x1 - nx; tri[t++] = y1 - ny;
            }
        }
        commands.push(extend({}, base, { vertices: tri, floatCount: t, runs: [[0, t / 2]], gl: 'TRIANGLES' }) as BoostDrawCommand);
        this.applyGradient(commands[commands.length - 1], gradient, gradient ? boxUvs(tri, t) : null);
    }

    private applyGradient(cmd: BoostDrawCommand, gradient: BoostGradient, uvs: Float32Array): void {
        if (gradient && uvs) { cmd.gradient = gradient; cmd.uvs = uvs; }
    }

    // The negative fill colour of Column and Area series; the default value means it was not set.
    private negativeColor(series: Series): number[] {
        const c: string = series.negativeFillColor;
        return c && c !== DEFAULT_NEGATIVE && series.type !== 'Waterfall' ? parseColor(c, series.opacity) : null;
    }

    // Draws the part of an area that lies below its base line with the negative fill colour.
    private splitNegative(series: Series, commands: BoostDrawCommand[], clip: Rect, xr: AxisRange, yr: AxisRange): BoostDrawCommand[] {
        const negative: number[] = this.negativeColor(series);
        const p: number[] = this.axisParams(series, clip, xr, yr);
        const inverted: boolean = p[4] === 1;
        const baseValue: number = Math.min(Math.max(0, yr.min), yr.max);
        const line: number = p[2] + p[3] * (baseValue - yr.min);
        const result: BoostDrawCommand[] = [];
        for (const cmd of commands) {
            if (cmd.slot !== 'a') { result.push(cmd); continue; }
            const sides: { from: number, to: number, positive: boolean }[] = inverted ?
                [{ from: 0, to: line, positive: p[3] > 0 }, { from: line, to: clip.width, positive: p[3] < 0 }] :
                [{ from: 0, to: line, positive: p[3] < 0 }, { from: line, to: clip.height, positive: p[3] > 0 }];
            for (const side of sides) {
                const a: number = Math.max(side.from, 0); const b: number = Math.min(side.to, inverted ? clip.width : clip.height);
                if (b <= a) { continue; }
                const rect: Rect = inverted ? new Rect(clip.x + a, clip.y, b - a, clip.height) :
                    new Rect(clip.x, clip.y + a, clip.width, b - a);
                const copy: BoostDrawCommand = extend({}, cmd, { clip: rect }) as BoostDrawCommand;
                if (!side.positive) { copy.color = negative; copy.gradient = null; copy.uvs = null; }
                result.push(copy);
            }
        }
        return result;
    }

    // Level of the min/max pyramid for the current view, or -1 to draw the rows themselves.
    // The pyramid is one cheap pass over y, so the first render uploads a few thousand vertices instead of every row.
    private lodLevel(series: Series, data: BoostSeriesData, xr: AxisRange, clip: Rect): number {
        if (series.type !== 'Line' || !data.isXSorted || data.hasGaps || data.length < LOD_MIN_ROWS) { return -1; }
        if (!data.lod) { data.lod = buildLod(data); }
        const slice: number[] = visibleSlice(data, xr.min, xr.max);
        return selectLod(data.lod, slice[1] - slice[0], clip.width);
    }

    private buildGpu(series: Series, data: BoostSeriesData, clip: Rect, xr: AxisRange, yr: AxisRange, color: number[],
                     primitive: BoostPrimitive, canvasW: number, canvasH: number, level: number): BoostDrawCommand[] {
        const n: number = data.length;
        let verts: Float32Array;
        if (level >= 0) {
            verts = lodVertices(data.lod, level, data);
        } else {
            verts = data.gpuVertices;
            if (!verts) {
                verts = data.gpuVertices = new Float32Array(n * 2);
                const xMin: number = data.xMin; const yMin: number = data.yMin;
                const X: Float64Array | Float32Array = data.x; const Y: Float64Array | Float32Array = data.y;
                for (let i: number = 0, k: number = 0; i < n; i++) {
                    verts[k++] = X[i as number] - xMin; verts[k++] = Y[i as number] - yMin;
                }
            }
        }
        const cmd: BoostDrawCommand = {
            series: series, slot: 'g', primitive: primitive, vertices: verts, floatCount: verts.length, runs: [[0, verts.length / 2]],
            gl: primitive === 'Point' ? 'POINTS' : 'LINE_STRIP', clip: clip, color: color,
            markerSize: primitive === 'Point' ? series.marker.width : 1, matrix: [0, 0], offset: [0, 0], round: primitive === 'Point',
            key: 'g' + data.version + 'L' + level, lodBlock: level >= 0 ? data.lod.blockSizes[level as number] : 0
        };
        this.updateGpuUniforms(cmd, series, clip, xr, yr, canvasW, canvasH);
        return [cmd];
    }

    // Pan and zoom only change the uniforms in GPU translation mode.
    private updateGpuUniforms(cmd: BoostDrawCommand, series: Series, clip: Rect, xr: AxisRange, yr: AxisRange,
                              canvasW: number, canvasH: number): void {
        const data: BoostSeriesData = series.boostData;
        const p: number[] = this.axisParams(series, clip, xr, yr);
        cmd.clip = clip;
        if (cmd.lodBlock) {
            // Draw only the blocks that overlap the view; the scissor clips the rest.
            const slice: number[] = visibleSlice(data, xr.min, xr.max);
            const blocks: number = Math.ceil(data.length / cmd.lodBlock);
            const first: number = Math.min(Math.floor(slice[0] / cmd.lodBlock), blocks);
            const last: number = Math.min(Math.ceil(slice[1] / cmd.lodBlock), blocks);
            cmd.runs = [[first * 2, Math.max(last - first, 0) * 2]];
        }
        cmd.matrix = [2 * p[1] / canvasW, -2 * p[3] / canvasH];
        cmd.offset = [2 * (clip.x + p[0] + p[1] * (data.xMin - xr.min)) / canvasW - 1,
            1 - 2 * (clip.y + p[2] + p[3] * (data.yMin - yr.min)) / canvasH];
    }

    /**
     * Redraws the boosted series without rebuilding the rest of the chart, used after selection or highlight changes.
     *
     * @returns {void}
     * @private
     */
    public refresh(): void {
        if (!this.renderer || !this.renderer.isAvailable) { return; }
        this.beginFrame();
        for (const series of this.chart.visibleSeries) {
            if (series.visible && this.isBoosted(series)) { this.renderSeries(series, false); }
        }
        this.endFrame();
    }

    private recolor(cmd: BoostDrawCommand, color: number[]): BoostDrawCommand {
        const copy: BoostDrawCommand = {} as BoostDrawCommand;
        for (const key of Object.keys(cmd)) { copy[key as string] = cmd[key as string]; }
        copy.color = color;
        return copy;
    }

    private entries(series: Series, list: Index[], mode: string): { whole: boolean, points: number[] } {
        const result: { whole: boolean, points: number[] } = { whole: false, points: [] };
        for (const item of list) {
            // A legend item selects the whole series whatever the selection mode is.
            if (isNaN(item.point)) {
                if (item.series === series.index) { result.whole = true; }
            } else if (mode === 'Series') {
                if (item.series === series.index) { result.whole = true; }
            } else if (mode === 'Cluster' || item.series === series.index) {
                result.points.push(item.point);
            }
        }
        return result;
    }

    // Applies the selection and highlight state: other boosted series and points are dimmed, chosen points are redrawn on top.
    private interactionCommands(series: Series, state: SeriesState, canvasW: number, canvasH: number): BoostDrawCommand[] {
        let commands: BoostDrawCommand[] = state.commands.concat(state.markerCommands || [], state.errorCommands || []);
        if (!this.selected.length && !this.highlighted.length) { return commands; }
        const chart: Chart = this.chart;
        const sel: { whole: boolean, points: number[] } = this.entries(series, this.selected, chart.selectionMode);
        const hl: { whole: boolean, points: number[] } = this.entries(series, this.highlighted, chart.highlightMode);
        const hlColor: string = chart.highlightColor && chart.highlightColor !== 'transparent' ? chart.highlightColor : '';
        if (!sel.whole && !hl.whole) {
            commands = commands.map((cmd: BoostDrawCommand): BoostDrawCommand => {
                return this.recolor(cmd, [cmd.color[0], cmd.color[1], cmd.color[2], cmd.color[3] * 0.3]);
            });
        } else if (hl.whole && hlColor) {
            const c: number[] = parseColor(hlColor, series.opacity);
            commands = commands.map((cmd: BoostDrawCommand): BoostDrawCommand => { return this.recolor(cmd, c); });
        }
        const data: BoostSeriesData = state.data;
        const add: Function = (rows: number[], highlight: boolean): void => {
            for (const row of rows) {
                if (row >= 0 && row < data.length) {
                    commands = commands.concat(this.buildOverlay(series, row, highlight && hlColor ? hlColor :
                        this.createPoint(series, row).interior, canvasW, canvasH));
                }
            }
        };
        add(sel.points, false);
        add(hl.points, true);
        return commands;
    }

    private buildOverlay(series: Series, row: number, color: string, canvasW: number, canvasH: number): BoostDrawCommand[] {
        const state: SeriesState = this.state(series);
        const data: BoostSeriesData = state.data;
        const clip: Rect = series.clipRect;
        const xr: AxisRange = series.xAxis.visibleRange as AxisRange;
        const yr: AxisRange = series.yAxis.visibleRange as AxisRange;
        const p: number[] = this.axisParams(series, clip, xr, yr);
        const inverted: boolean = p[4] === 1;
        const primitive: BoostPrimitive = BOOSTABLE[series.type];
        const yv: number = (data.stackEnd || data.y)[row as number];
        const a: number = p[0] + p[1] * (data.x[row as number] - xr.min);
        const slot: string = 'ov' + row;
        const stamp: string = [slot, a, yv, xr.min, xr.max, yr.min, yr.max, clip.x, clip.y, clip.width, clip.height, canvasW,
            canvasH, color,
            inverted].join('|');
        const matrix: number[] = [2 / canvasW, -2 / canvasH];
        const make: Function = (id: string, gl: BoostDrawCommand['gl'], verts: number[], rgba: number[], size: number,
                                round: boolean): BoostDrawCommand => {
            return {
                series: series, slot: id, primitive: primitive, vertices: new Float32Array(verts), floatCount: verts.length,
                runs: [[0, verts.length / 2]], gl: gl, clip: clip, color: rgba, markerSize: size, matrix: matrix, offset: [-1, 1],
                key: id + stamp, round: round
            };
        };
        const rgba: number[] = parseColor(color, 1);
        if (primitive === 'Column' && yv === yv) {
            const pxPerX: number = (inverted ? clip.height : clip.width) / (xr.delta || 1);
            const half: number = Math.max(1, data.minDelta * pxPerX * (series.columnWidth ? Math.min(series.columnWidth, 1) : 0.7)) / 2;
            const lowData: Float64Array | Float32Array = data.stackStart || data.low;
            const base: number = lowData ? lowData[row as number] : Math.min(Math.max(0, yr.min), yr.max);
            const b0: number = p[2] + p[3] * (base - yr.min); const b1: number = p[2] + p[3] * (yv - yr.min);
            const pt: Function = (u: number, v: number): number[] => {
                return inverted ? [clip.x + v, clip.y + u] : [clip.x + u, clip.y + v];
            };
            const q: number[][] = [pt(a - half, b0), pt(a + half, b0), pt(a - half, b1), pt(a + half, b1)];
            const verts: number[] = [].concat(q[0], q[1], q[2], q[1], q[2], q[3]);
            return [make(slot, 'TRIANGLES', verts, rgba, 1, false)];
        }
        if (yv !== yv) { return []; }
        const b: number = p[2] + p[3] * (yv - yr.min);
        const pos: number[] = [clip.x + (inverted ? b : a), clip.y + (inverted ? a : b)];
        const size: number = Math.max(series.marker.visible ? series.marker.width : 0, primitive === 'Point' ? series.marker.width : 0, 6) + 2;
        return [make(slot + 'b', 'POINTS', pos, parseColor('#ffffff', 1), size + 4, true),
            make(slot + 'f', 'POINTS', pos, rgba, size, true)];
    }

    /**
     * Issues the draw calls of all queued commands.
     *
     * @returns {void}
     * @private
     */
    public endFrame(): void {
        if (!this.renderer || !this.renderer.isAvailable) { return; }
        const chart: Chart = this.chart;
        const canvas: HTMLCanvasElement = this.renderer.canvas;
        const secondary: Element = document.getElementById(chart.element.id + '_Secondary_Element');
        const before: Node = secondary && secondary.parentNode === chart.element ? secondary : null;
        if (canvas.parentNode !== chart.element || canvas.nextSibling !== before) {
            chart.element.insertBefore(canvas, before);
        }
        this.renderer.resize(chart.availableSize.width, chart.availableSize.height, this.pixelRatio);
        this.getOverlay();
        this.renderer.draw(this.queue, chart.availableSize.width, chart.availableSize.height);
        this.lastQueue = this.queue;
        this.queue = [];
    }

    /**
     * Returns the overlay svg that sits above the WebGL canvas, and creates it when needed.
     * It holds the zoom toolbar and the crosshair lines, so they are not hidden by the canvas.
     *
     * @returns {Element} - The overlay svg, or null when no WebGL canvas is in use.
     * @private
     */
    public getOverlay(): Element {
        const chart: Chart = this.chart;
        if (!this.renderer || !this.renderer.isAvailable || this.renderer.canvas.parentNode !== chart.element) { return null; }
        const canvas: HTMLCanvasElement = this.renderer.canvas;
        const id: string = chart.element.id + '_Zooming_Overlay';
        let overlay: Element = document.getElementById(id);
        if (!overlay || overlay.parentNode !== chart.element) {
            overlay = chart.svgRenderer.createSvg({ id: id, width: chart.availableSize.width, height: chart.availableSize.height });
            (overlay as SVGElement).style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;';
        }
        overlay.setAttribute('width', chart.availableSize.width.toString());
        overlay.setAttribute('height', chart.availableSize.height.toString());
        if (overlay.parentNode !== chart.element || canvas.nextSibling !== overlay) {
            chart.element.insertBefore(overlay, canvas.nextSibling);
        }
        return overlay;
    }

    /**
     * Redraws the last frame and returns it as a PNG data URL, so export and print can include the WebGL layer.
     *
     * @returns {string} - The data URL, or null when nothing was drawn.
     * @private
     */
    public getSnapshot(): string {
        if (!this.renderer || !this.renderer.isAvailable || !this.lastQueue.length) { return null; }
        const chart: Chart = this.chart;
        this.renderer.draw(this.lastQueue, chart.availableSize.width, chart.availableSize.height);
        return this.renderer.canvas.toDataURL('image/png');
    }

    /**
     * Builds a `Points` object for a row of a boosted series.
     *
     * @param {Series} series - The series.
     * @param {number} index - Row index.
     * @returns {Points} - The point.
     * @private
     */
    public createPoint(series: Series, index: number): Points {
        const data: BoostSeriesData = series.boostData;
        const point: Points = new Points();
        const xv: number = data.x[index as number]; const yv: number = data.y[index as number];
        const yPos: number = data.stackEnd ? data.stackEnd[index as number] : yv;
        point.index = index;
        point.xValue = xv; point.yValue = yv;
        point.x = series.xAxis.valueType === 'DateTime' ? new Date(xv) : xv;
        point.y = yv;
        if (data.low) { point.high = yv; point.low = data.low[index as number]; }
        if (data.open) { point.open = data.open[index as number]; }
        if (data.close) { point.close = data.close[index as number]; }
        if (data.size) { point.size = data.size[index as number]; }
        point.visible = true;
        point.series = series;
        const primitive: BoostPrimitive = BOOSTABLE[series.type];
        if (primitive === 'Candle' || primitive === 'HiloOpenClose') {
            const isBull: boolean = series.enableSolidCandles === false ? (index > 0 && data.close[index - 1] > point.close)
                : (point.open > point.close);
            const clr: string = isBull ? (series.bullFillColor || (series.chart.themeStyle ? series.chart.themeStyle.bullFillColor : '#e74c3d')) :
                (series.bearFillColor || (series.chart.themeStyle ? series.chart.themeStyle.bearFillColor : '#2ecd71'));
            point.interior = clr;
            point.color = clr;
        } else {
            point.interior = series.interior;
            point.color = series.interior;
        }
        const loc: ChartLocation = this.toLocal(series, xv, yPos);
        point.symbolLocations = [loc];
        point.regions = [new Rect(loc.x - 5, loc.y - 5, 10, 10)];
        const rows: Object[] = series.currentViewData as Object[];
        point.rawdata = rows && rows[index as number] ? rows[index as number] :
            series.columnSource ? getColumnRow(series.columnSource, index) : {
                x: point.x, y: yv, high: point.high, low: point.low, open: point.open, close: point.close
            };
        return point;
    }


    private hasMarker(series: Series): boolean {
        const primitive: BoostPrimitive = BOOSTABLE[series.type];
        return series.marker.visible && series.marker.shape !== 'None' && (primitive === 'Line' || primitive === 'Area')
            && !isRangeType(series);
    }

    // Markers are drawn as round GL points (border first, then fill).
    private buildMarkers(series: Series, data: BoostSeriesData, clip: Rect, xr: AxisRange, yr: AxisRange,
                         canvasW: number, canvasH: number, stamp: string): BoostDrawCommand[] {
        const slice: number[] = visibleSlice(data, xr.min, xr.max);
        const p: number[] = this.axisParams(series, clip, xr, yr);
        const inverted: boolean = p[4] === 1;
        const Y: Float64Array | Float32Array = data.stackEnd || data.y;
        const marker: MarkerSettingsModel = series.marker;
        const verts: Float32Array = new Float32Array((slice[1] - slice[0]) * 2);
        let k: number = 0;
        for (let i: number = slice[0]; i < slice[1]; i++) {
            const yv: number = Y[i as number];
            if (yv !== yv || data.x[i as number] < xr.min || data.x[i as number] > xr.max) { continue; }
            const a: number = p[0] + p[1] * (data.x[i as number] - xr.min);
            const b: number = p[2] + p[3] * (yv - yr.min);
            verts[k++] = clip.x + (inverted ? b : a) + marker.offset.x;
            verts[k++] = clip.y + (inverted ? a : b) - marker.offset.y;
        }
        const borderWidth: number = marker.border.width || 0;
        const make: Function = (slot: string, color: number[], size: number): BoostDrawCommand => {
            return {
                series: series, slot: slot, primitive: BOOSTABLE[series.type], vertices: verts, floatCount: k, runs: [[0, k / 2]],
                gl: 'POINTS', clip: clip, color: color, markerSize: size, matrix: [2 / canvasW, -2 / canvasH], offset: [-1, 1],
                key: slot + stamp, round: true
            };
        };
        const commands: BoostDrawCommand[] = [];
        if (k === 0) { return commands; }
        if (borderWidth > 0) {
            commands.push(make('mb', parseColor(marker.border.color || this.solid(series), 1), marker.width + borderWidth * 2));
        }
        const fill: string = marker.fill || (marker.isFilled ? series.interior : '#ffffff');
        commands.push(make('mf', parseColor(fill, marker.opacity), marker.width));
        return commands;
    }

    // Series label and last value label read point locations, which boosted series do not keep; stand-in points are supplied.
    private renderLabels(series: Series, state: SeriesState): void {
        const chart: Chart = this.chart;
        if (!series.lastValueLabel.enable || !chart.lastValueLabelModule || chart.enableCanvas) { return; }
        const last: Points = this.edgePoint(series, state.data);
        series.visiblePoints = last ? [last] : [];
        chart.lastValueLabelModule.render(series, chart, series.lastValueLabel);
        if (series.lastValueLabelElement) {
            series.lastValueLabelElement.setAttribute('visibility', 'visible');
            appendChildElement(false, chart.lastValueLabelElements, series.lastValueLabelElement, chart.redraw);
        }
    }

    private edgePoint(series: Series, data: BoostSeriesData): Points {
        const xr: AxisRange = series.xAxis.visibleRange as AxisRange;
        for (let i: number = data.length - 1; i >= 0; i--) {
            const yv: number = data.y[i as number];
            if (yv !== yv) { continue; }
            const point: Points = this.createPoint(series, i);
            const primitive: BoostPrimitive = BOOSTABLE[series.type];
            const loc: ChartLocation = point.symbolLocations[0];
            if (primitive === 'Candle' || series.type === 'Hilo' || primitive === 'HiloOpenClose') {
                const high: ChartLocation = this.toLocal(series, data.x[i as number], yv);
                const low: ChartLocation = this.toLocal(series, data.x[i as number], data.low[i as number]);
                const open: ChartLocation = this.toLocal(series, data.x[i as number], series.type === 'Hilo' ? yv : data.open[i as number]);
                const close: ChartLocation = this.toLocal(series, data.x[i as number], series.type === 'Hilo' ? yv : data.close[i as number]);
                const tl: ChartLocation = this.chart.requireInvertedAxis ? close : new ChartLocation(open.x, Math.min(open.y, close.y));
                if (primitive === 'Candle') {
                    point.symbolLocations = [high, tl];
                    point.regions = [new Rect(high.x, high.y, 1, low.y - high.y),
                        new Rect(tl.x, tl.y, Math.abs(open.x - close.x) || 1, Math.abs(open.y - close.y))];
                } else if (series.type === 'Hilo') {
                    point.symbolLocations = [high];
                    point.regions = [new Rect(Math.min(high.x, low.x), Math.min(high.y, low.y),
                                              Math.abs(high.x - low.x) || 1, Math.abs(high.y - low.y) || 1)];
                } else {
                    point.regions = [new Rect(high.x, high.y, 1, 1), new Rect(close.x, close.y, 1, 1), new Rect(close.x, close.y, 1, 1)];
                }
            } else if (!loc) { return null; }
            point.visible = data.x[i as number] >= xr.min && data.x[i as number] <= xr.max;
            return point;
        }
        return null;
    }

    /**
     * Stand-in points (about 200 sampled, plus the last and the highest) for the series label placement.
     *
     * @param {Series} series - The series.
     * @returns {Points[]} - Points with symbol locations.
     * @private
     */
    public labelPoints(series: Series): Points[] {
        const state: SeriesState = this.state(series);
        const data: BoostSeriesData = state.data;
        const xr: AxisRange = series.xAxis.visibleRange as AxisRange;
        const yr: AxisRange = series.yAxis.visibleRange as AxisRange;
        const slice: number[] = visibleSlice(data, xr.min, xr.max);
        const step: number = Math.max(1, Math.floor((slice[1] - slice[0]) / 200));
        const Y: Float64Array | Float32Array = data.stackEnd || data.y;
        const picked: number[] = [];
        let last: number = -1; let peak: number = -1;
        for (let i: number = slice[0]; i < slice[1]; i++) {
            const yv: number = Y[i as number];
            if (yv !== yv || data.x[i as number] < xr.min || data.x[i as number] > xr.max || yv < yr.min || yv > yr.max) { continue; }
            last = i;
            if (peak < 0 || yv > Y[peak as number]) { peak = i; }
            if ((i - slice[0]) % step === 0) { picked.push(i); }
        }
        if (last < 0) { return []; }
        if (picked.indexOf(last) < 0) { picked.push(last); }
        if (picked.indexOf(peak) < 0) { picked.push(peak); }
        picked.sort((a: number, b: number) => a - b);
        const result: Points[] = [];
        for (const row of picked) {
            const point: Points = this.createPoint(series, row);
            point.symbolLocations = [this.toLocal(series, data.x[row as number], Y[row as number])];
            result.push(point);
        }
        return result;
    }

    private toLocal(series: Series, xv: number, yv: number): ChartLocation {
        const xr: AxisRange = series.xAxis.visibleRange as AxisRange;
        const yr: AxisRange = series.yAxis.visibleRange as AxisRange;
        const p: number[] = this.axisParams(series, series.clipRect, xr, yr);
        const a: number = p[0] + p[1] * (xv - xr.min); const b: number = p[2] + p[3] * (yv - yr.min);
        return p[4] === 1 ? new ChartLocation(b, a) : new ChartLocation(a, b);
    }

    /**
     * Finds the point under the mouse for a boosted series.
     *
     * @param {Series} series - The series.
     * @param {number} mouseX - Mouse x.
     * @param {number} mouseY - Mouse y.
     * @returns {PointData} - Hit point or null.
     * @private
     */
    public hitTest(series: Series, mouseX: number, mouseY: number): PointData {
        const state: SeriesState = this.state(series);
        if (!this.isBoosted(series) || !state.index.ready) { return null; }
        const clip: Rect = series.clipRect;
        const lx: number = mouseX - clip.x; const ly: number = mouseY - clip.y;
        const inverted: boolean = this.chart.requireInvertedAxis;
        const xv: number = inverted ? getValueYByPoint(ly, clip.height, series.xAxis) : getValueXByPoint(lx, clip.width, series.xAxis);
        const yv: number = inverted ? getValueXByPoint(lx, clip.width, series.yAxis) : getValueYByPoint(ly, clip.height, series.yAxis);
        const xr: AxisRange = series.xAxis.visibleRange as AxisRange;
        const yr: AxisRange = series.yAxis.visibleRange as AxisRange;
        const pxPerX: number = (inverted ? clip.height : clip.width) / (xr.delta || 1);
        const pxPerY: number = (inverted ? clip.width : clip.height) / (yr.delta || 1);
        const primitive: BoostPrimitive = BOOSTABLE[series.type];
        let found: number = -1;
        if (primitive === 'Column' || primitive === 'Candle' || primitive === 'HiloOpenClose') {
            const index: number = state.index.nearestX(xv);
            if (index >= 0) {
                const isHilo: boolean = series.type === 'Hilo';
                const half: number = isHilo ? Math.max(series.border.width, 1) / 2 + 3 :
                    Math.max(1, state.data.minDelta * pxPerX * (series.columnWidth ? Math.min(series.columnWidth, 1) : 0.7)) / 2;
                const lowData: Float64Array | Float32Array = state.data.stackStart || state.data.low;
                const base: number = lowData ? lowData[index as number] : Math.min(Math.max(0, yr.min), yr.max);
                const value: number = (state.data.stackEnd || state.data.y)[index as number];
                if (Math.abs(state.data.x[index as number] - xv) * pxPerX <= half &&
                    yv >= Math.min(base, value) && yv <= Math.max(base, value)) { found = index; }
            }
        } else if (primitive === 'Area') {
            const index: number = state.index.nearestX(xv);
            if (index >= 0 && Math.abs(state.data.x[index as number] - xv) * pxPerX <= 10) { found = index; }
        } else {
            const radius: number = primitive === 'Point' ? series.marker.width / 2 + 5 : 12;
            found = state.index.nearest(xv, yv, radius, pxPerX, pxPerY);
        }
        return found >= 0 ? new PointData(this.createPoint(series, found), series) : null;
    }

    /**
     * Finds the point nearest to the mouse x value.
     *
     * @param {Series} series - The series.
     * @returns {PointData} - The nearest point or null.
     * @private
     */
    public closestX(series: Series): PointData {
        const state: SeriesState = this.state(series);
        if (!this.isBoosted(series) || !state.index.ready) { return null; }
        const clip: Rect = series.clipRect;
        const chart: Chart = this.chart;
        if (chart.mouseX > clip.x + clip.width || chart.mouseX < clip.x) { return null; }
        const xv: number = chart.requireInvertedAxis ? getValueYByPoint(chart.mouseY - clip.y, clip.height, series.xAxis) :
            getValueXByPoint(chart.mouseX - clip.x, clip.width, series.xAxis);
        const index: number = state.index.nearestX(xv);
        return index >= 0 ? new PointData(this.createPoint(series, index), series) : null;
    }

    /**
     * Gets the row indices of the boosted points that lie in a value-space rectangle.
     *
     * @param {Series} series - The series.
     * @param {number} xMin - x minimum.
     * @param {number} xMax - x maximum.
     * @param {number} yMin - y minimum.
     * @param {number} yMax - y maximum.
     * @returns {number[]} - Row indices.
     * @private
     */
    public getPointsInRange(series: Series, xMin: number, xMax: number, yMin: number, yMax: number): number[] {
        const state: SeriesState = this.state(series);
        return state && state.boosted && state.index.ready ? state.index.range(xMin, xMax, yMin, yMax) : [];
    }

    /**
     * Releases the GPU resources.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        for (const key of Object.keys(this.states)) {
            if (this.states[key as string] && this.states[key as string].index) { this.states[key as string].index.cancel(); }
        }
        this.states = {};
        if (this.renderer) { this.renderer.destroy(); this.renderer = null; }
        this.queue = [];
    }
}
