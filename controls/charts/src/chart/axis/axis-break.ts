/**
 * AxisBreak src
 */
import { isNullOrUndefined, extend } from '@syncfusion/ej2-base';
import { PathOption } from '@syncfusion/ej2-svg-base';
import { Chart } from '../chart';
import { Axis } from '../axis/axis';
import { Series } from '../series/chart-series';
import { AxisBreakSettingsModel } from '../model/chart-base-model';
import { IAxisBreakRenderEventArgs } from '../model/chart-interface';
import { AxisBreakLineType } from '../utils/enum';
import { BorderModel } from '../../common/model/base-model';
import { ResolvedAxisBreak, AxisBreakLayout } from '../../common/model/interface';
import { axisBreakRender } from '../../common/model/constants';
import {
    getBreakLayout, isInBreakGap, logBase, appendChildElement, removeElement, templateAnimate
} from '../../common/utils/helper';

/** Maximum number of breaks that a repeating break can produce. */
const maxRepeatCount: number = 1000;
/** Pixels by which a marker that is limited to the axis line extends on each side of the axis line. */
const markerExtension: number = 8;

interface MarkerPoint { t: number; o: number; }

interface WavyBand { axis: Axis; index: number; path: string; }

/**
 * The `AxisBreak` module resolves the breaks of an axis, clips the series around the gaps and draws the break markers.
 */
export class AxisBreak {

    /** Zigzag and wave gaps whose series clip follows the break path instead of the rectangular gap. */
    private wavyBands: WavyBand[] = [];
    /** Translucent gaps across the series. The series is not clipped there, so it shows through the gap fill. */
    private openBands: WavyBand[] = [];

    private isOpenBand(axis: Axis, index: number): boolean {
        return this.openBands.concat(this.wavyBands).some((band: WavyBand) => band.axis === axis && band.index === index);
    }

    private chart: Chart;
    private warned: boolean = false;

    /**
     * Constructor for the axis break module.
     *
     * @private
     * @param {Chart} chart - Specifies the chart.
     */
    constructor(chart: Chart) {
        this.chart = chart;
    }

    /**
     * Logs a single warning per chart instance.
     *
     * @param {string} message - The warning text.
     * @returns {void}
     */
    private warn(message: string): void {
        if (!this.warned) {
            this.warned = true;
            console.warn('[ej2-charts] AxisBreak: ' + message);
        }
    }

    /**
     * Checks whether the mouse is over the gap of an axis break. The crosshair, tooltip and trackball are hidden there.
     *
     * @param {Chart} chart - The chart instance.
     * @returns {boolean} - True when the mouse is inside a gap.
     * @private
     */
    public isMouseInGap(chart: Chart): boolean {
        for (const axis of chart.axisCollections) {
            if (axis.resolvedBreaks && axis.resolvedBreaks.length && isInBreakGap(
                axis.orientation === 'Horizontal' ? chart.mouseX - axis.rect.x : chart.mouseY - axis.rect.y, axis)) {
                return true;
            }
        }
        return false;
    }

    private isSupportedAxis(axis: Axis): boolean {
        return axis.valueType === 'Double' || axis.valueType === 'DateTime' || axis.valueType === 'Logarithmic';
    }

    /**
     * Converts a break boundary to a number. DateTime values may be a Date, an ISO string or a timestamp.
     *
     * @param {Object} value - The boundary value.
     * @param {Axis} axis - The axis.
     * @returns {number} - The numeric value or NaN.
     */
    private toNumber(value: Object, axis: Axis): number {
        if (isNullOrUndefined(value) || value === '') {
            return NaN;
        }
        if (axis.valueType === 'DateTime') {
            if (value instanceof Date) {
                return value.getTime();
            }
            return typeof value === 'string' ? Date.parse(value) : +value;
        }
        return typeof value === 'number' || typeof value === 'string' ? +value : NaN;
    }

    /**
     * Resolves the breaks of the axis against its visible range.
     *
     * @param {Axis} axis - The axis.
     * @returns {ResolvedAxisBreak[]} - The sorted and merged breaks. Empty when nothing has to be broken.
     * @private
     */
    public resolve(axis: Axis): ResolvedAxisBreak[] {
        axis.breakLayout = null;
        const breaks: AxisBreakSettingsModel[] = axis.breaks;
        const result: ResolvedAxisBreak[] = [];
        if (!breaks || !breaks.length || !axis.visibleRange) {
            return result;
        }
        let hasVisible: boolean = false;
        for (const item of breaks) {
            if (item.enable) { hasVisible = true; break; }
        }
        if (!hasVisible) {
            return result;
        }
        if (!this.isSupportedAxis(axis) || this.chart.chartAreaType !== 'Cartesian') {
            this.warn('Breaks are supported only on Double, DateTime and Logarithmic axes of Cartesian charts. The breaks are ignored.');
            return result;
        }
        for (const series of axis.series) {
            if (series.type === 'Histogram' || series.category === 'Pareto' || series.category === 'Indicator') {
                this.warn('Breaks are ignored for axes used by Histogram, Pareto or technical indicators.');
                return result;
            }
        }
        const isLog: boolean = axis.valueType === 'Logarithmic';
        const min: number = axis.visibleRange.min;
        const max: number = axis.visibleRange.max;
        const rawMin: number = isLog ? Math.pow(axis.logBase, min) : min;
        const rawMax: number = isLog ? Math.pow(axis.logBase, max) : max;
        let repeatCount: number = 0;
        for (let i: number = 0; i < breaks.length; i++) {
            const item: AxisBreakSettingsModel = breaks[i as number];
            if (!item.enable) {
                continue;
            }
            const rawStart: number = this.toNumber(item.start, axis);
            const rawEnd: number = this.toNumber(item.end, axis);
            if (!isFinite(rawStart) || !isFinite(rawEnd)) {
                this.warn('A break with an invalid start or end is ignored.');
                continue;
            }
            const gap: number = Math.max(+item.gap || 0, 0);
            const step: number = item.isRepeat ? this.toNumber(item.repeatEvery, axis) : NaN;
            if (item.isRepeat && !(step > 0) && !isNullOrUndefined(item.repeatEvery) && isFinite(step)) {
                this.warn('repeatEvery must be greater than zero. The break is treated as a single break.');
            }
            if (!(step > 0) || !isFinite(step)) {
                this.addBreak(result, axis, rawStart, rawEnd, gap, i, false);
                continue;
            }
            const until: number = item.repeatUntil === null || item.repeatUntil === undefined ? rawMax :
                Math.min(this.toNumber(item.repeatUntil, axis), rawMax);
            // Skip the repeats that end before the visible range.
            let k: number = rawEnd < rawMin ? Math.max(Math.floor((rawMin - rawEnd) / step) - 1, 0) : 0;
            for (; rawStart + k * step <= until; k++) {
                if (repeatCount >= maxRepeatCount) {
                    this.warn('A repeating axis break is capped at ' + maxRepeatCount + ' breaks.');
                    break;
                }
                if (this.addBreak(result, axis, rawStart + k * step, rawEnd + k * step, gap, i, k > 0)) {
                    repeatCount++;
                }
            }
        }
        result.sort((a: ResolvedAxisBreak, b: ResolvedAxisBreak) => a.start - b.start || a.sourceIndex - b.sourceIndex);
        const merged: ResolvedAxisBreak[] = [];
        for (const item of result) {
            const last: ResolvedAxisBreak = merged[merged.length - 1];
            if (last && item.start <= last.end) {
                last.end = Math.max(last.end, item.end);
            } else {
                merged.push(item);
            }
        }
        if (merged.length && merged[0].start <= min && merged[0].end >= max) {
            this.warn('The breaks hide the entire axis range. The breaks are ignored.');
            return [];
        }
        return merged;
    }

    /**
     * Validates, clips and adds a break to the list.
     *
     * @param {ResolvedAxisBreak[]} list - The list to add to.
     * @param {Axis} axis - The axis.
     * @param {number} rawStart - Start in axis units.
     * @param {number} rawEnd - End in axis units.
     * @param {number} gap - Gap in pixels.
     * @param {number} sourceIndex - Index of the source break.
     * @param {boolean} isRepeated - Whether the break comes from a repeat.
     * @returns {boolean} - True when the break was added.
     */
    private addBreak(
        list: ResolvedAxisBreak[], axis: Axis, rawStart: number, rawEnd: number, gap: number, sourceIndex: number, isRepeated: boolean
    ): boolean {
        let start: number = rawStart;
        let end: number = rawEnd;
        if (axis.valueType === 'Logarithmic') {
            if (!(start > 0) || !(end > 0)) {
                this.warn('A break on a logarithmic axis must have a start and end greater than zero.');
                return false;
            }
            start = logBase(start, axis.logBase);
            end = logBase(end, axis.logBase);
        }
        if (!(start < end)) {
            this.warn('A break whose start is not less than its end is ignored.');
            return false;
        }
        if (end <= axis.visibleRange.min || start >= axis.visibleRange.max) {
            return false;
        }
        list.push({
            start: Math.max(start, axis.visibleRange.min), end: Math.min(end, axis.visibleRange.max),
            gap: gap, sourceIndex: sourceIndex, isRepeated: isRepeated
        });
        return true;
    }

    /**
     * Converts a resolved value to the value that is reported to the user.
     *
     * @param {number} value - The resolved value.
     * @param {Axis} axis - The axis.
     * @returns {Object} - A Date for DateTime axes, otherwise a number.
     */
    private toPublicValue(value: number, axis: Axis): Object {
        if (axis.valueType === 'DateTime') {
            return new Date(value);
        }
        return axis.valueType === 'Logarithmic' ? Math.pow(axis.logBase, value) : value;
    }

    private formatValue(value: Object, axis: Axis): string {
        try {
            return axis.format ? axis.format(value as number) : String(value);
        } catch (e) {
            return String(value);
        }
    }

    /**
     * Sets the accessibility description of an axis group that has breaks.
     *
     * @param {Axis} axis - The axis.
     * @param {Element} element - The axis group element.
     * @returns {void}
     * @private
     */
    public setAxisAccessibility(axis: Axis, element: Element): void {
        const breaks: ResolvedAxisBreak[] = axis.resolvedBreaks;
        if (!element || !breaks || !breaks.length) {
            return;
        }
        const chart: Chart = this.chart;
        const descriptions: string[] = [];
        const repeating: { [key: number]: boolean } = {};
        for (const item of breaks) {
            const source: AxisBreakSettingsModel = axis.breaks[item.sourceIndex];
            if (item.isRepeated || (source.isRepeat && !isNullOrUndefined(source.repeatEvery) && +source.repeatEvery > 0)) {
                if (!repeating[item.sourceIndex]) {
                    repeating[item.sourceIndex] = true;
                    descriptions.push(chart.getLocalizedLabel('RepeatingAxisBreak')
                        .replace('{repeatEvery}', String(source.repeatEvery instanceof Date ?
                            source.repeatEvery.getTime() : source.repeatEvery))
                        .replace('{start}', this.formatValue(source.start instanceof Date || axis.valueType !== 'DateTime' ?
                            source.start : new Date(this.toNumber(source.start, axis)), axis)));
                }
                continue;
            }
            descriptions.push(chart.getLocalizedLabel('AxisBreak')
                .replace('{start}', this.formatValue(this.toPublicValue(item.start, axis), axis))
                .replace('{end}', this.formatValue(this.toPublicValue(item.end, axis), axis)));
        }
        element.removeAttribute('aria-hidden');
        element.setAttribute('role', 'group');
        element.setAttribute('aria-label', (axis.title ? axis.title + '. ' : '') + descriptions.join('. '));
    }

    /**
     * Gets the pixel ranges, relative to the series clip rectangle, which are visible for the axis.
     *
     * @param {Axis} axis - The axis.
     * @returns {Array<number[]>} - The visible ranges (from and to) along the drawing direction of the axis.
     */
    private getVisibleSpans(axis: Axis): number[][] {
        const extent: number = 10000;
        if (!axis.resolvedBreaks || !axis.resolvedBreaks.length) {
            return [[-extent, extent]];
        }
        const layout: AxisBreakLayout = getBreakLayout(axis);
        const isHorizontal: boolean = axis.orientation === 'Horizontal';
        const flip: boolean = isHorizontal === !!axis.isAxisInverse;
        const spans: number[][] = [];
        for (let i: number = 0; i < layout.segments.length; i++) {
            const a: number = flip ? layout.length - layout.segments[i as number].end : layout.segments[i as number].start;
            const b: number = flip ? layout.length - layout.segments[i as number].start : layout.segments[i as number].end;
            if (i > 0 && this.isOpenBand(axis, i - 1)) {
                const last: number[] = spans[spans.length - 1];
                last[0] = Math.min(last[0], a);
                last[1] = Math.max(last[1], b);
            } else {
                spans.push([a, b]);
            }
        }
        spans.sort((x: number[], y: number[]) => x[0] - y[0]);
        spans[0][0] = -extent;
        spans[spans.length - 1][1] = extent;
        return spans;
    }

    /**
     * Gets the absolute pixel position of a layout offset on an axis.
     *
     * @param {Axis} axis - The axis.
     * @param {number} offset - The offset from the axis minimum, in pixels.
     * @returns {number} - The x position for horizontal axes, the y position for vertical axes.
     */
    private toAbsolute(axis: Axis, offset: number): number {
        const layout: AxisBreakLayout = getBreakLayout(axis);
        if (axis.orientation === 'Horizontal') {
            return axis.rect.x + (axis.isAxisInverse ? layout.length - offset : offset);
        }
        return axis.rect.y + (axis.isAxisInverse ? offset : layout.length - offset);
    }

    private hasPerpendicularBreaks(axis: Axis): boolean {
        for (const other of this.chart.axisCollections) {
            if (other.orientation !== axis.orientation && other.resolvedBreaks && other.resolvedBreaks.length) {
                return true;
            }
        }
        return false;
    }

    /**
     * Gets the id of the clip path that removes the gap bands of the perpendicular axes from the grid lines of an axis.
     *
     * @param {Axis} axis - The axis that owns the grid lines.
     * @returns {string} - The clip path id, or null when no grid line of the axis crosses a gap.
     * @private
     */
    public getGridClipId(axis: Axis): string {
        return this.hasPerpendicularBreaks(axis) ? this.chart.element.id + '_AxisBreakGridClip_' + axis.index : null;
    }

    /**
     * Creates the grid line clip paths. Each path covers the plot area and, with the even-odd rule, cuts out the gap bands.
     *
     * @param {Element} defs - The defs element that receives the clip paths.
     * @returns {void}
     */
    private createGridClips(defs: Element): void {
        const chart: Chart = this.chart;
        const plot: { x: number, y: number, width: number, height: number } = chart.chartAxisLayoutPanel.seriesClipRect;
        for (const axis of chart.axisCollections) {
            const id: string = this.getGridClipId(axis);
            if (!id) {
                continue;
            }
            const bands: { [key: string]: boolean } = {};
            let direction: string = 'M ' + plot.x + ' ' + plot.y + ' h ' + plot.width + ' v ' + plot.height + ' h ' + (-plot.width) + ' Z ';
            for (const other of chart.axisCollections) {
                if (other.orientation === axis.orientation || !other.resolvedBreaks || !other.resolvedBreaks.length) {
                    continue;
                }
                const layout: AxisBreakLayout = getBreakLayout(other);
                for (let i: number = 0; i < layout.gaps.length; i++) {
                    if (!(layout.gaps[i as number] > 0) || this.isOpenBand(other, i)) {
                        continue;
                    }
                    const a: number = this.toAbsolute(other, layout.segments[i as number].end);
                    const b: number = this.toAbsolute(other, layout.segments[i + 1].start);
                    const from: number = Math.min(a, b);
                    const size: number = Math.abs(b - a);
                    const key: string = other.orientation + from + '_' + size;
                    if (bands[key as string]) {
                        continue;
                    }
                    bands[key as string] = true;
                    direction += other.orientation === 'Horizontal' ?
                        'M ' + from + ' ' + plot.y + ' h ' + size + ' v ' + plot.height + ' h ' + (-size) + ' Z ' :
                        'M ' + plot.x + ' ' + from + ' h ' + plot.width + ' v ' + size + ' h ' + (-plot.width) + ' Z ';
                }
            }
            const clip: Element = chart.svgRenderer.createClipPath({ id: id });
            const path: Element = chart.svgRenderer.drawPath(new PathOption(id + '_Path', 'transparent', 0, 'transparent', 1, '', direction));
            path.setAttribute('clip-rule', 'evenodd');
            clip.appendChild(path);
            defs.appendChild(clip);
        }
    }

    /**
     * Creates one clip path per axis pair that removes the gaps and applies it to the series.
     *
     * @returns {Element} - The defs element holding the clip paths.
     */
    private applySeriesClip(): Element {
        const chart: Chart = this.chart;
        const defs: Element = chart.svgRenderer.createDefs();
        const created: { [key: string]: boolean } = {};
        for (const series of chart.visibleSeries) {
            const xAxis: Axis = series.xAxis;
            const yAxis: Axis = series.yAxis;
            const hasBreaks: boolean = !!((xAxis.resolvedBreaks && xAxis.resolvedBreaks.length) ||
                (yAxis.resolvedBreaks && yAxis.resolvedBreaks.length));
            if (!hasBreaks || !series.clipRectElement || !series.seriesElement) {
                continue;
            }
            const clipPathElement: Element = series.clipRectElement.childNodes[0] as Element;
            if (!clipPathElement) {
                continue;
            }
            const id: string = chart.element.id + '_AxisBreakClip_' + xAxis.index + '_' + yAxis.index;
            if (!created[id as string]) {
                created[id as string] = true;
                const horizontal: Axis = xAxis.orientation === 'Horizontal' ? xAxis : yAxis;
                const vertical: Axis = xAxis.orientation === 'Horizontal' ? yAxis : xAxis;
                let direction: string = '';
                for (const column of this.getVisibleSpans(horizontal)) {
                    for (const row of this.getVisibleSpans(vertical)) {
                        direction += 'M ' + column[0] + ' ' + row[0] + ' L ' + column[1] + ' ' + row[0] + ' L ' + column[1] + ' ' +
                            row[1] + ' L ' + column[0] + ' ' + row[1] + ' Z ';
                    }
                }
                removeElement(id);
                const clip: Element = chart.svgRenderer.createClipPath({ id: id });
                clip.appendChild(chart.svgRenderer.drawPath(new PathOption(id + '_Path', 'transparent', 0, 'transparent', 1, '', direction)));
                defs.appendChild(clip);
                this.chainWavyClips(defs, clip, id, [xAxis, yAxis], series);
            }
            clipPathElement.setAttribute('clip-path', 'url(#' + id + ')');
        }
        return defs;
    }

    /**
     * Cuts the zigzag and wave bands out of the series. Each orientation gets its own clip path, chained onto the rectangular one,
     * so that bands of the same orientation never overlap and the even-odd rule removes exactly the break shape.
     *
     * @param {Element} defs - The defs element that receives the clip paths.
     * @param {Element} clip - The rectangular clip path.
     * @param {string} id - The id of the rectangular clip path.
     * @param {Axis[]} axes - The axes of the series.
     * @param {Series} series - The series that owns the clip rectangle.
     * @returns {void}
     */
    private chainWavyClips(defs: Element, clip: Element, id: string, axes: Axis[], series: Series): void {
        const chart: Chart = this.chart;
        const extent: number = 10000;
        let previous: Element = clip;
        for (const orientation of ['Horizontal', 'Vertical']) {
            const bands: WavyBand[] = this.wavyBands.filter((band: WavyBand) =>
                band.axis.orientation === orientation && axes.indexOf(band.axis) !== -1);
            if (!bands.length) {
                continue;
            }
            const clipId: string = id + '_' + orientation;
            let direction: string = 'M ' + -extent + ' ' + -extent + ' h ' + extent * 2 + ' v ' + extent * 2 + ' h ' + -extent * 2 + ' Z ';
            for (const band of bands) {
                direction += band.path;
            }
            removeElement(clipId);
            const wavyClip: Element = chart.svgRenderer.createClipPath({ id: clipId });
            const path: Element = chart.svgRenderer.drawPath(new PathOption(clipId + '_Path', 'transparent', 0, 'transparent', 1, '', direction));
            path.setAttribute('clip-rule', 'evenodd');
            path.setAttribute('transform', 'translate(' + -series.clipRect.x + ',' + -series.clipRect.y + ')');
            wavyClip.appendChild(path);
            defs.appendChild(wavyClip);
            previous.setAttribute('clip-path', 'url(#' + clipId + ')');
            previous = wavyClip;
        }
    }

    /**
     * Gets the points of a marker line in (along, offset) coordinates.
     *
     * @param {AxisBreakLineType} lineType - The line type.
     * @param {number} length - The length of the line.
     * @param {number} amplitude - The amplitude of a wave.
     * @param {number} frequency - The number of cycles.
     * @param {number} sign - The mirror sign.
     * @returns {MarkerPoint[]} - The sampled points.
     */
    private getLinePoints(lineType: AxisBreakLineType, length: number, amplitude: number, frequency: number, sign: number): MarkerPoint[] {
        const points: MarkerPoint[] = [];
        const cycles: number = frequency > 0 ? frequency : Math.max(Math.round(length / 20), 1);
        if (lineType === 'Wave') {
            const count: number = cycles * 12;
            for (let i: number = 0; i <= count; i++) {
                const t: number = length * i / count;
                points.push({ t: t, o: sign * amplitude * Math.sin(2 * Math.PI * cycles * t / length) });
            }
        } else if (lineType === 'ZigZag') {
            const count: number = cycles * 2;
            for (let i: number = 0; i <= count; i++) {
                points.push({ t: length * i / count, o: sign * amplitude * (i % 2 === 0 ? 1 : -1) });
            }
        } else if (lineType === 'Curve') {
            const count: number = 24;
            for (let i: number = 0; i <= count; i++) {
                const u: number = i / count;
                // Cubic Bezier from (0, 0) via (a, 1/3), (-a, 2/3) to (0, 1)
                const o: number = 3 * u * Math.pow(1 - u, 2) * 6 + 3 * u * u * (1 - u) * -6;
                points.push({ t: length * u, o: sign * o });
            }
        } else {
            points.push({ t: 0, o: 0 }, { t: length, o: 0 });
        }
        return points;
    }

    private pointsToPath(points: MarkerPoint[], base: number, start: number, isHorizontal: boolean, reverse: boolean,
                         move: boolean): string {
        let path: string = '';
        const list: MarkerPoint[] = reverse ? points.slice().reverse() : points;
        for (let i: number = 0; i < list.length; i++) {
            const a: number = base + list[i as number].o;
            const b: number = start + list[i as number].t;
            const x: number = isHorizontal ? a : b;
            const y: number = isHorizontal ? b : a;
            path += (i === 0 && move ? 'M ' : 'L ') + x + ' ' + y + ' ';
        }
        return path;
    }

    /**
     * Renders the break markers and applies the series clip paths.
     *
     * @returns {void}
     * @private
     */
    public render(): void {
        const chart: Chart = this.chart;
        if (chart.enableCanvas) {
            return;
        }
        const group: Element = chart.svgRenderer.createGroup({ id: chart.element.id + '_AxisBreak_Collection' });
        group.setAttribute('aria-hidden', 'true');
        let hasBreaks: boolean = false;
        this.wavyBands = [];
        this.openBands = [];
        for (const axis of chart.axisCollections) {
            if (!axis.resolvedBreaks || !axis.resolvedBreaks.length) {
                continue;
            }
            hasBreaks = true;
            this.renderAxisBreaks(axis, group);
        }
        removeElement(chart.element.id + '_AxisBreak_Collection');
        if (!hasBreaks) {
            return;
        }
        const defs: Element = this.applySeriesClip();
        this.createGridClips(defs);
        group.insertBefore(defs, group.firstChild);
        const parent: Element = chart.seriesElements;
        // Drawn above the series, markers, trendlines and data labels so that all of them are faded by the break.
        appendChildElement(false, parent, group, false);
        if (chart.animateSeries && !chart.redraw && chart.visibleSeries.some((series: Series) => series.animation.enable)) {
            let delay: number = 0;
            for (const series of chart.visibleSeries) {
                delay = Math.max(delay, series.animation.enable ? (series.animation.duration || 1000) + (series.animation.delay || 0) : 0);
            }
            (group as HTMLElement).style.visibility = 'hidden';
            templateAnimate(group, delay, 200, 'FadeIn');
        }
    }

    private renderAxisBreaks(axis: Axis, group: Element): void {
        const chart: Chart = this.chart;
        const layout: AxisBreakLayout = getBreakLayout(axis);
        const isHorizontal: boolean = axis.orientation === 'Horizontal';
        const plot: { x: number, y: number, width: number, height: number } = chart.chartAxisLayoutPanel.seriesClipRect;
        const sign: number = chart.enableRtl && isHorizontal ? -1 : 1;
        const theme: string = chart.themeStyle.axisLine;
        for (let i: number = 0; i < axis.resolvedBreaks.length; i++) {
            const item: ResolvedAxisBreak = axis.resolvedBreaks[i as number];
            const source: AxisBreakSettingsModel = axis.breaks[item.sourceIndex];
            const args: IAxisBreakRenderEventArgs = {
                cancel: false, name: axisBreakRender, axis: axis,
                start: this.toPublicValue(item.start, axis), end: this.toPublicValue(item.end, axis),
                gap: layout.gaps[i as number], lineType: source.lineType,
                fill: source.fill, opacity: source.opacity,
                border: extend({}, { color: source.border.color || theme, width: source.border.width }, null, true) as BorderModel,
                amplitude: source.amplitude
            };
            chart.trigger(axisBreakRender, args);
            if (args.cancel) {
                continue;
            }
            const gapStart: number = this.toAbsolute(axis, layout.segments[i as number].end);
            const gapEnd: number = this.toAbsolute(axis, layout.segments[i + 1].start);
            const first: number = Math.min(gapStart, gapEnd);
            const second: number = Math.max(gapStart, gapEnd);
            // The perpendicular extent that the marker covers.
            const from: number = isHorizontal ? plot.y : plot.x;
            const length: number = isHorizontal ? plot.height : plot.width;
            const gapSize: number = second - first;
            const amplitude: number = Math.min(Math.max(+args.amplitude || 0, 0), gapSize / 2 + markerExtension);
            const frequency: number = source.frequency;
            const points: MarkerPoint[] = args.lineType === 'None' ? [] :
                this.getLinePoints(args.lineType, length, amplitude, frequency, sign);
            const id: string = chart.element.id + '_AxisBreak_' + axis.index + '_' + i;
            // For a horizontal axis the marker lines run vertically (t along y, offset along x) and vice versa.
            const edge: MarkerPoint[] = points.length ? points : [{ t: 0, o: 0 }, { t: length, o: 0 }];
            const fillPath: string = this.pointsToPath(edge, first, from, isHorizontal, false, true) +
                this.pointsToPath(edge, second, from, isHorizontal, true, false) + 'Z';
            const fillOpacity: number = isNullOrUndefined(args.opacity) ? 0.9 : Math.min(Math.max(+args.opacity, 0), 1);
            const noFill: boolean = !args.fill || args.fill.toLowerCase() === 'transparent';
            // Without a fill the gap is removed: the series is clipped and the chart background is laid over the labels and markers.
            const overlay: string = noFill ? (chart.chartArea.background === 'transparent' ?
                chart.background || chart.themeStyle.background : chart.chartArea.background) : args.fill;
            const fillElement: Element = chart.svgRenderer.drawPath(
                new PathOption(id + '_Gap', overlay, 0, 'transparent', noFill ? 1 : fillOpacity, '', fillPath)
            );
            if (!noFill && fillOpacity < 1) {
                this.openBands.push({ axis: axis, index: i, path: fillPath });
            } else if ((args.lineType === 'Wave' || args.lineType === 'ZigZag')) {
                this.wavyBands.push({ axis: axis, index: i, path: fillPath });
            }
            fillElement.setAttribute('aria-hidden', 'true');
            group.appendChild(fillElement);
            if (points.length) {
                for (let line: number = 1; line <= 2; line++) {
                    const base: number = line === 1 ? first : second;
                    let direction: string;
                    if (args.lineType === 'Curve') {
                        const a: number = 6 * sign;
                        const end: number = from + length;
                        direction = isHorizontal ?
                            'M ' + base + ' ' + from + ' C ' + (base + a) + ' ' + (from + length / 3) + ' ' + (base - a) + ' ' +
                            (from + length * 2 / 3) + ' ' + base + ' ' + end :
                            'M ' + from + ' ' + base + ' C ' + (from + length / 3) + ' ' + (base + a) + ' ' +
                            (from + length * 2 / 3) + ' ' + (base - a) + ' ' + end + ' ' + base;
                    } else {
                        direction = this.pointsToPath(points, base, from, isHorizontal, false, true);
                    }
                    const lineElement: Element = chart.svgRenderer.drawPath(new PathOption(
                        id + '_Line' + line, 'none', args.border.width, args.border.color, 1, '', direction
                    ));
                    lineElement.setAttribute('aria-hidden', 'true');
                    group.appendChild(lineElement);
                }
            }
        }
    }

    /**
     * Get module name.
     *
     * @returns {string} - Returns the module name.
     */
    protected getModuleName(): string {
        return 'AxisBreak';
    }

    /**
     * To destroy the axis break module.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        /**
         * Destroy method performed here.
         */
    }
}
