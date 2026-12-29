import { RangeNavigator, RangeValueType } from '../index';
import { animationMode, Browser, createElement, isNullOrUndefined } from '@syncfusion/ej2-base';
import { RectOption, drawSymbol, linear } from '../../common/utils/helper';
import { getXLocation, getExactData, getRangeValueXByPoint, DataPoint, getNearestValue } from '../utils/helper';
import { VisibleLabels, Axis } from '../../chart/axis/axis';
import { PathOption, Rect, SvgRenderer } from '@syncfusion/ej2-svg-base';
import { Animation, AnimationOptions } from '@syncfusion/ej2-base';
import { IChangedEventArgs, IRangeStyle } from '../model/range-navigator-interface';
import { ThumbSettingsModel, StyleSettingsModel } from '../model/range-base-model';
import { PeriodSelector } from '../../common';
import { VisibleRangeModel } from '../../common/model/interface';
import { PeriodsModel } from '../../common/model/base-model';

/**
 * Class for slider
 */
export class RangeSlider {

    private leftUnSelectedElement: Element;
    private rightUnSelectedElement: Element;
    private selectedElement: Element;
    private leftSlider: Element;
    private rightSlider: Element;
    /** @private */
    public control: RangeNavigator;
    /** @private */
    public isDrag: boolean;
    private elementId: string;
    public currentSlider: string;
    public startX: number;
    public endX: number;
    private sliderWidth: number;
    public currentStart: number;
    public currentEnd: number;
    public selectedPeriod: string;
    private previousMoveX: number;
    private thumpPadding: number;
    private thumbColor: string;
    public points: DataPoint[];
    public leftRect: Rect;
    public rightRect: Rect;
    public midRect: Rect;
    private labelIndex: number;
    private thumbVisible: boolean;
    private thumpY: number;
    public sliderY: number;
    /** @private */
    public isIOS: boolean;
    // PERF: cache the (points, start, end) → selectedData slice.
    // The slider's triggerEvent is called on every mouse-move during
    // a drag (60+ times per second). The cached array reference is
    // returned in O(1) on a hit; a miss is O(log N + K) via the
    // in-place binary-search slice. Reference-equality of `points`
    // is sufficient because `points` is only reassigned when the
    // underlying dataSource changes (initial bind, addPoint,
    // setData), and those paths already invalidate the cache by
    // reassigning `this.points`.
    private _lastSelectedPoints: DataPoint[] | null = null;
    private _lastSelectedStart: number | null = null;
    private _lastSelectedEnd: number | null = null;
    private _lastSelectedData: DataPoint[] | null = null;
    constructor(range: RangeNavigator) {
        this.control = range;
        this.points = [];
        this.isIOS = Browser.isIos || Browser.isIos7;
        const thumb: ThumbSettingsModel = range.navigatorStyleSettings.thumb;
        this.thumbVisible = (range.themeStyle.thumbWidth !== 0 && range.themeStyle.thumbHeight !== 0);
        this.elementId = range.element.id;
        this.thumpPadding = range.themeStyle.thumbWidth / 2;
        this.addEventListener();
        this.thumbColor = range.disableRangeSelector ? 'transparent' :
            (thumb.fill || range.themeStyle.thumbBackground);
    }
    /**
     * Render Slider elements for range navigator.
     *
     * @param {RangeNavigator} range - RangeNavigator instance.
     * @returns {void}
     */
    public render(range: RangeNavigator): void {
        const renderer: SvgRenderer = range.renderer;
        const style: StyleSettingsModel = range.navigatorStyleSettings;
        const disabledColor: string = (range.disableRangeSelector) ? 'transparent' : null;
        const sliderGroup: Element = renderer.createGroup({
            'id': this.elementId + '_sliders',
            style: (range.disableRangeSelector) ? 'pointer-events:none;' : ''
        });
        const option: RectOption = new RectOption(
            this.elementId + '_leftUnSelectedArea',
            disabledColor || style.unselectedRegionColor || range.themeStyle.unselectedRectColor, { width: 0 }, 1, {
                x: range.bounds.x, y: range.bounds.y,
                width: range.bounds.width / 3,
                height: range.bounds.height
            }, 0, 0, '', style.thumb.border.dashArray
        );
        this.leftUnSelectedElement = renderer.drawRectangle(option) as Element;
        option.id = this.elementId + '_rightUnSelectedArea';
        this.rightUnSelectedElement = renderer.drawRectangle(option) as Element;
        option.id = this.elementId + '_SelectedArea';
        option.fill = disabledColor || style.selectedRegionColor || range.themeStyle.selectedRegionColor;
        this.selectedElement = renderer.drawRectangle(option) as Element;
        this.selectedElement.setAttribute('role', 'region');
        this.selectedElement.setAttribute('aria-label', 'Range Slider with ' + range.rangeSlider.points.length + ' data points');
        (this.selectedElement as HTMLElement).style.cursor = '-webkit-grab';
        this.leftSlider = renderer.createGroup({
            'id': this.elementId + '_LeftSlider', 'style': 'cursor: ew-resize'
        });
        this.rightSlider = renderer.createGroup({
            'id': this.elementId + '_RightSlider', 'style': 'cursor: ew-resize'
        });
        this.createThump(renderer, range.bounds, this.leftSlider, this.elementId + '_LeftSlider', sliderGroup);
        this.createThump(renderer, range.bounds, this.rightSlider, this.elementId + '_RightSlider');
        sliderGroup.appendChild(this.leftUnSelectedElement);
        sliderGroup.appendChild(this.rightUnSelectedElement);
        sliderGroup.appendChild(this.selectedElement);
        sliderGroup.appendChild(this.leftSlider);
        sliderGroup.appendChild(this.rightSlider);
        range.svgObject.appendChild(sliderGroup);
    }
    /**
     * Thumb creation performed.
     *
     * @param {SvgRenderer} render - SvgRenderer
     * @param {Rect} bounds - bounds
     * @param {Element} parent - parent element
     * @param {string} id - id
     * @param {Element} sliderGroup - sliderGroup
     * @returns {void}
     */
    public createThump(render: SvgRenderer, bounds: Rect, parent: Element, id: string, sliderGroup?: Element): void {
        const control: RangeNavigator = this.control;
        const thump: ThumbSettingsModel = control.navigatorStyleSettings.thumb;
        const style: IRangeStyle = control.themeStyle;
        const y: number = bounds.y + bounds.height / 2;
        const x: number = this.thumpPadding;
        const tickLength: number = (control.themeStyle.thumbHeight / 2) - 5;
        const disabledColor: string = control.disableRangeSelector ? 'transparent' : null;
        const lineColor: string = disabledColor || thump.border.color || style.thumpLineColor;
        let shadowElement: Element;
        parent.appendChild(render.drawPath(new PathOption(
            id + '_ThumpLine', 'transparent',
            thump.border.width, control.series.length ? lineColor : 'transparent', 1, thump.border.dashArray,
            'M' + ' ' + (x) + ' ' + (bounds.y) + ' ' + 'L' + ' ' + (x) + ' ' + (bounds.y + bounds.height) + ' '
        )));
        this.thumpY = y - (control.themeStyle.thumbHeight / 2);
        this.sliderY = bounds.y > this.thumpY ? this.thumpY : bounds.y;
        if (sliderGroup && !control.disableRangeSelector) {
            shadowElement = render.createDefs();
            (<HTMLElement>shadowElement).innerText = '<rect xmlns="http://www.w3.org/2000/svg" id="' + this.control.element.id + '_shadow' + '" x="0" ' +
                'y="' + this.thumpY + '" width="' + control.themeStyle.thumbWidth + '" height="' + control.themeStyle.thumbHeight + '"' +
                ' rx="' + (thump.type === 'Circle' ? '50%' : '0%') + '"/>' +
                '<filter xmlns="http://www.w3.org/2000/svg" x="-25.0%" y="-20.0%" width="150.0%" height="150.0%"' +
                ' filterUnits="objectBoundingBox" id="ej2-range-shadow"><feOffset dx="0" dy="1" in="SourceAlpha"' +
                'result="shadowOffsetOuter1"/><feGaussianBlur stdDeviation="1.5" in="shadowOffsetOuter1" result="shadowBlurOuter1"/>' +
                '<feComposite in="shadowBlurOuter1" in2="SourceAlpha" operator="out" result="shadowBlurOuter1"/>' +
                '<feColorMatrix values="0 0 0 0 0   0 0 0 0 0   0 0 0 0 0  0 0 0 0.16 0" type="matrix" in="shadowBlurOuter1"/>' +
                '</filter>';
            sliderGroup.appendChild(shadowElement);
        }
        (<HTMLElement>parent).innerText += '<use xmlns="http://www.w3.org/2000/svg" fill="black" fill-opacity="1" filter="url(#ej2-range-shadow)"' +
            ' xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="#path-1"/>';
        if (thump.type === 'Circle') {
            parent.appendChild(drawSymbol(
                { x: x, y: y }, 'Circle',
                { width: control.themeStyle.thumbWidth, height: control.themeStyle.thumbHeight }, '',
                new PathOption(
                    id + '_ThumpSymbol', disabledColor || this.thumbColor,
                    thump.border.width, lineColor, 1, null
                ),
                'Thumb'
            ));
        } else {
            parent.appendChild(render.drawRectangle(new RectOption(
                id + '_ThumpSymbol',
                disabledColor || this.thumbColor,
                { width: thump.border.width, color: lineColor }, 1,
                {
                    x: x - (control.themeStyle.thumbWidth / 2), y: y - (control.themeStyle.thumbHeight / 2),
                    width: control.themeStyle.thumbWidth,
                    height: control.themeStyle.thumbHeight
                },
                2, 2, '', thump.border.dashArray
            )) as Element);
        }
        if (this.thumbVisible) {
            parent.appendChild(render.drawPath(new PathOption(
                id + '_ThumpGrip', 'transparent',
                1, disabledColor || control.themeStyle.gripColor, 1, null,
                'M' + ' ' + (x + 2) + ' ' + (y + tickLength) + ' ' + 'L' + ' ' + (x + 2) + ' ' + (y - tickLength) + ' ' +
                ((this.control.theme.indexOf('Fluent2') > -1 || this.control.theme.indexOf('Bootstrap5') > -1 || this.control.theme.indexOf('Tailwind3') > -1) ? '' : 'M' + ' ' + (x) + ' ' + (y + tickLength) + ' ' + 'L' + ' ' + (x) + ' ' + (y - tickLength) + ' ') +
                'M' + ' ' + (x - 2) + ' ' + (y + tickLength) + ' ' + 'L' + ' ' + (x - 2) + ' ' + (y - tickLength) + ' '
            )));
        }
    }
    /**
     * Sets the slider value for the range navigator.
     *
     * @param {number} start - The start value of the slider.
     * @param {number} end - The end value of the slider.
     * @param {boolean} trigger - Indicates whether to trigger events.
     * @param {boolean} showTooltip - Indicates whether to show tooltips.
     * @param {boolean} resize - Indicates whether to resize.
     * @returns {void}
     */
    public setSlider(start: number, end: number, trigger: boolean, showTooltip: boolean, resize: boolean = false): void {
        const range: RangeNavigator = this.control;
        const padding: number = range.bounds.x;
        const axisRange: VisibleRangeModel = range.chartSeries.xAxis.actualRange;
        const isLeightWeight: boolean = range.series.length === 0;
        if (!isFinite(start)) {
            start = isFinite(this.currentStart) ? this.currentStart : axisRange.min;
        }
        if (!isFinite(end)) {
            end = isFinite(this.currentEnd) ? this.currentEnd : axisRange.max;
        }
        if (!(end >= start)) {
            start = [end, end = start][0];
        }
        start = end >= start ? start : [end, end = start][0];
        start = Math.max(start, axisRange.min);
        end = Math.min(end, axisRange.max);
        this.startX = padding + getXLocation(start, axisRange, range.bounds.width, range.enableRtl);
        this.endX = padding + getXLocation(end, axisRange, range.bounds.width, range.enableRtl);
        const selectedX: number = range.enableRtl ? this.endX : this.startX;
        const rightPadding: number = range.enableRtl ? this.startX : this.endX;
        this.sliderWidth = Math.abs(this.endX - this.startX);
        this.selectedElement.setAttribute('x', (selectedX) + '');
        this.selectedElement.setAttribute('width', this.sliderWidth + '');
        this.leftUnSelectedElement.setAttribute('width', (selectedX - padding) + '');
        this.rightUnSelectedElement.setAttribute('x', rightPadding + '');
        this.rightUnSelectedElement.setAttribute('width', (range.bounds.width - (rightPadding - padding)) + '');
        this.leftSlider.setAttribute('transform', 'translate(' + (this.startX - this.thumpPadding) + ', 0)');
        this.rightSlider.setAttribute('transform', 'translate(' + (this.endX - this.thumpPadding) + ', 0)');
        const left: number = this.control.svgObject.getBoundingClientRect().left -
            this.control.element.getBoundingClientRect().left;
        const leftX: number = this.control.enableRtl ? this.endX : this.startX;
        const rightX: number = this.control.enableRtl ? this.startX : this.endX;
        this.leftRect = {
            x: isLeightWeight ? left + padding : padding,
            y: isLeightWeight ? 0 : range.bounds.y,
            width: isLeightWeight ? leftX - padding : leftX,
            height: isLeightWeight ? this.thumpY : range.bounds.height
        };
        this.rightRect = {
            x: isLeightWeight ? left + rightX : rightX,
            y: isLeightWeight ? 0 : range.bounds.y,
            width: (range.bounds.width - (rightPadding - padding)),
            height: isLeightWeight ? this.thumpY : range.bounds.height
        };
        this.midRect = {
            x: isLeightWeight ? leftX + left : 0,
            y: isLeightWeight ? 0 : range.bounds.y,
            width: isLeightWeight ? Math.abs(this.endX - this.startX) : rightX,
            height: isLeightWeight ? this.thumpY : range.bounds.height
        };
        this.currentStart = start;
        this.currentEnd = end;
        if (showTooltip) {
            this.control.rangeTooltipModule.renderLeftTooltip(this);
            this.control.rangeTooltipModule.renderRightTooltip(this);
        }
        const periodSelectorModule: PeriodSelector = this.control.periodSelectorModule;
        if (periodSelectorModule && this.control.redraw && (this.control.getModuleName() === 'rangeNavigator')) {
            const selectedIndex: number = periodSelectorModule.findSelectedIndex(start, end, periodSelectorModule.control.periods);
            periodSelectorModule.setSelectedStyle(selectedIndex);
            this.control.redraw = false;
        }
        if (trigger && !resize) {
            this.triggerEvent(axisRange);
        }
    }
    /**
     * Trigger changed event.
     *
     * @param {VisibleRangeModel} range - Axis visible range.
     * @returns {void}
     */
    public triggerEvent(range: VisibleRangeModel): void {
        const xAxis: Axis = this.control.chartSeries.xAxis;
        // Always use the axis valueType, not the control's valueType
        const valueType: RangeValueType = xAxis.valueType as RangeValueType;
        // Use currentStart/currentEnd if available, otherwise use component's startValue/endValue
        const start: number = isFinite(this.currentStart) ? this.currentStart : this.control.startValue;
        const end: number = isFinite(this.currentEnd) ? this.currentEnd : this.control.endValue;
        const argsData: IChangedEventArgs = {
            cancel: false,
            start: valueType === 'DateTime' ? new Date(start) : valueType === 'DateTimeCategory' ? start :
                (valueType === 'Logarithmic' ? Math.pow(xAxis.logBase, start) : start),
            end: valueType === 'DateTime' ? new Date(end) :  valueType === 'DateTimeCategory' ? end :
                (valueType === 'Logarithmic' ? Math.pow(xAxis.logBase, end) : end),
            name: 'changed',
            selectedData: this.getSelectedDataSlice(this.currentStart, this.currentEnd),
            zoomPosition: (this.control.enableRtl ? range.max - this.currentEnd :
                this.currentStart - range.min) / range.delta,
            zoomFactor: (this.currentEnd - this.currentStart) / range.delta,
            selectedPeriod: this.selectedPeriod ? this.selectedPeriod : ''
        };
        this.control.trigger('changed', argsData);
    }

    /**
     * Returns the sub-range of `this.points` whose xValue is in
     * [start, end]. Caches the result on the slider instance so
     * that repeated calls with the same (points, start, end) tuple
     * are answered in O(1) instead of paying an O(N) filter on
     * every slider mouse-move event.
     *
     * The `this.points` array is sorted ascending by `xValue` (the
     * Range Navigator's `dataManagerSuccess` path sorts it once),
     * so the slice bounds are located with two binary searches
     * instead of a linear walk. The returned array is the
     * positional slice of the existing `DataPoint` references, so
     * consumers that read `point.x` / `point.y` see the same
     * values as the prior `getExactData` helper.
     *
     * @param {number} start - Inclusive lower bound on xValue.
     * @param {number} end - Inclusive upper bound on xValue.
     * @returns {DataPoint[]} - The slice, possibly empty.
     * @private
     */
    private getSelectedDataSlice(start: number, end: number): DataPoint[] {
        // PERF: cache hit short-circuit. Mouse-move-driven drag
        // events fire triggerEvent many times per second with the
        // same (points, start, end) until the next pointer position
        // is processed. Returning the prior slice avoids the
        // O(N) filter on every event.
        if (this._lastSelectedPoints === this.points
            && this._lastSelectedStart === start
            && this._lastSelectedEnd === end
            && this._lastSelectedData) {
            return this._lastSelectedData;
        }
        const points: DataPoint[] = this.points || [];
        const len: number = points.length;
        // Empty / out-of-order fallback: match the original
        // getExactData helper's behaviour (linear walk) for any
        // case where the binary search precondition (sorted by
        // xValue) does not hold, e.g. consumer-supplied data
        // without a pre-sort. With 0/1 points there is nothing to
        // search anyway.
        if (len <= 1) {
            const fallback: DataPoint[] = getExactData(points, start, end);
            this._lastSelectedPoints = points;
            this._lastSelectedStart = start;
            this._lastSelectedEnd = end;
            this._lastSelectedData = fallback;
            return fallback;
        }
        // Verify the sort precondition cheaply: compare the first
        // and last xValue. If the array is not sorted ascending,
        // fall back to the linear walk to preserve correctness.
        const first: number = points[0].xValue as number;
        const last: number = points[len - 1].xValue as number;
        if (first > last) {
            const fallback: DataPoint[] = getExactData(points, start, end);
            this._lastSelectedPoints = points;
            this._lastSelectedStart = start;
            this._lastSelectedEnd = end;
            this._lastSelectedData = fallback;
            return fallback;
        }
        // Binary-search lower bound: first index `lo` such that
        // points[lo].xValue >= start.
        let lo: number = 0;
        let hi: number = len;
        while (lo < hi) {
            const mid: number = (lo + hi) >> 1;
            if ((points[mid as number].xValue as number) < start) {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        const loIdx: number = lo;
        if (loIdx >= len) {
            // No row has xValue >= start. The result is an empty
            // slice; the original getExactData returns []. Cache
            // and return it.
            this._lastSelectedPoints = points;
            this._lastSelectedStart = start;
            this._lastSelectedEnd = end;
            this._lastSelectedData = [];
            return [];
        }
        // Binary-search upper bound within [loIdx, len) for the
        // first index with xValue > end.
        hi = len;
        while (lo < hi) {
            const mid: number = (lo + hi) >> 1;
            if ((points[mid as number].xValue as number) > end) {
                hi = mid;
            } else {
                lo = mid + 1;
            }
        }
        // `hi` is the first index with xValue > end, so the
        // inclusive last in-range index is hi - 1. The slice
        // [loIdx, hi) is the correct contiguous sub-range.
        const slice: DataPoint[] = points.slice(loIdx, hi);
        this._lastSelectedPoints = points;
        this._lastSelectedStart = start;
        this._lastSelectedEnd = end;
        this._lastSelectedData = slice;
        return slice;
    }

    /**
     * @hidden
     * @returns {void}
     */
    private addEventListener(): void {
        if (this.control.isDestroyed) { return; }
        this.control.on(Browser.touchMoveEvent, this.mouseMoveHandler, this);
        this.control.on(Browser.touchStartEvent, this.mouseDownHandler, this);
        this.control.on(Browser.touchEndEvent, this.mouseUpHandler, this);
        this.control.on(Browser.isPointer ? 'pointerleave' : 'mouseleave', this.mouseCancelHandler, this);
    }
    /**
     * @hidden
     * @returns {void}
     */
    private removeEventListener(): void {
        if (this.control.isDestroyed) { return; }
        this.control.off(Browser.touchMoveEvent, this.mouseMoveHandler);
        this.control.off(Browser.touchStartEvent, this.mouseDownHandler);
        this.control.off(Browser.touchEndEvent, this.mouseUpHandler);
        this.control.off(Browser.isPointer ? 'pointerleave' : 'mouseleave', this.mouseCancelHandler);
    }
    /**
     * Mouse move handler perfomed here.
     *
     * @hidden
     * @param {PointerEvent | TouchEvent} e - Mouse event argument.
     * @returns {void}
     */
    public mouseMoveHandler(e: PointerEvent | TouchEvent): void {
        const control: RangeNavigator = this.control;
        const axisRange: VisibleRangeModel = control.chartSeries.xAxis.actualRange;
        const bounds: Rect = control.bounds;
        let start: number;
        let end: number;
        this.getCurrentSlider((<Element>e.target).id);
        if (this.isDrag && control.mouseX >= bounds.x) {
            switch (this.currentSlider) {
            case 'Left':
                control.startValue = this.getRangeValue(Math.abs(control.mouseX - bounds.x));
                break;
            case 'Right':
                control.endValue = this.getRangeValue(Math.abs(control.mouseX - bounds.x));
                break;
            case 'Middle': {
                start = Math.max(
                    this.getRangeValue(Math.abs(this.startX - (this.previousMoveX - control.mouseX) - bounds.x)), axisRange.min
                );
                end = Math.min(
                    this.getRangeValue(Math.abs(this.endX - (this.previousMoveX - control.mouseX) - bounds.x)), axisRange.max
                );
                const currentWidth: number = Math.floor(Math.abs(
                    getXLocation(end, axisRange, control.bounds.width, control.enableRtl) -
                        getXLocation(start, axisRange, control.bounds.width, control.enableRtl)
                ));
                if (currentWidth === Math.floor(this.sliderWidth)) {
                    control.startValue = start;
                    control.endValue = end;
                }
                else {
                    if (end === axisRange.max) {
                        control.endValue = axisRange.max;
                    }
                    if (Math.floor(this.startX) === bounds.x) {
                        control.startValue = axisRange.min;
                    }
                }
                break;
            }
            }
            if (e.preventDefault && this.isIOS) {
                e.preventDefault();
            }
            if (this.currentSlider !== 'Middle') {
                const periodSelectorModule: PeriodSelector = this.control.periodSelectorModule;
                if (periodSelectorModule) {
                    const buttons: PeriodsModel[] = periodSelectorModule.control.periods;
                    buttons.map(function (period: PeriodsModel): void {
                        period.selected = false;
                    });
                    periodSelectorModule.selectedIndex = undefined;
                    const selectedIndex: number = periodSelectorModule.findSelectedIndex(control.startValue, control.endValue, buttons);
                    periodSelectorModule.setSelectedStyle(selectedIndex);
                }
            }
            this.setSlider(
                control.startValue, control.endValue,
                !control.enableDeferredUpdate,
                (control.rangeTooltipModule && control.tooltip.enable)
            );
            this.previousMoveX = control.mouseX;
        }
    }
    /**
     * To get the range value.
     *
     * @param {number} x - The xValue.
     * @returns {number} - The range value.
     */
    private getRangeValue(x: number): number {
        const control: RangeNavigator = this.control;
        const axisRange: VisibleRangeModel = control.chartSeries.xAxis.actualRange;
        const bounds: Rect = control.bounds;
        return getRangeValueXByPoint(
            x, bounds.width, axisRange, control.enableRtl
        );
    }
    /**
     * Moused down handler for slider perform here.
     *
     * @param {PointerEvent} e - Mouse event argument.
     * @returns {void}
     */
    private mouseDownHandler(e: PointerEvent): void {
        this.currentSlider = this.getCurrentSlider((<Element>e.target).id);
        (this.selectedElement as HTMLElement).style.cursor = '-webkit-grabbing';
        this.isDrag = !(this.currentSlider === 'UnSelectedArea' || !this.currentSlider);
        this.previousMoveX = this.control.mouseDownX;
    }
    /**
     * Sets the thumb fill, skipping sliders whose thumb is not rendered.
     *
     * @param {Element} slider - The slider group.
     * @param {string} color - The fill color.
     * @returns {void}
     */
    private setThumbFill(slider: Element, color: string): void {
        const thumb: Element = slider && (slider.childNodes[2] as Element);
        if (thumb) {
            thumb.setAttribute('fill', color);
        }
    }
    /**
     * To get the current slider element.
     *
     * @param {string} id - The id of the slider element.
     * @returns {string} - The slider element.
     */
    private getCurrentSlider(id: string): string | null {
        const hoverColor: string = this.control.themeStyle.thumbHoverColor;
        if (id.indexOf(this.elementId + '_LeftSlider') > -1) {
            this.setThumbFill(this.leftSlider, hoverColor);
            return 'Left';
        } else if (id.indexOf(this.elementId + '_RightSlider') > -1) {
            this.setThumbFill(this.rightSlider, hoverColor);
            return 'Right';
        } else if (id.indexOf(this.elementId + '_SelectedArea') > -1) {
            return 'Middle';
        } else if (id.indexOf('UnSelectedArea') > -1) {
            this.setThumbFill(this.leftSlider, this.thumbColor);
            this.setThumbFill(this.rightSlider, this.thumbColor);
            return 'UnSelectedArea';
        } else if (id.indexOf(this.elementId + '_AxisLabel_') > -1 && (this.control.valueType === 'DateTime' || this.control.valueType === 'DateTimeCategory')) {
            this.labelIndex = +id.substring(id.lastIndexOf('_') + 1 , id.length);
            return 'firstLevelLabels';
        } else if (id.indexOf(this.elementId + '_SecondaryLabel') > -1 && (this.control.valueType === 'DateTime' || this.control.valueType === 'DateTimeCategory')) {
            this.labelIndex = +id.substring(id.lastIndexOf('_') + 1 , id.length);
            return 'secondLevelLabels';
        } else {
            this.setThumbFill(this.leftSlider, this.thumbColor);
            this.setThumbFill(this.rightSlider, this.thumbColor);
            if (this.control.periodSelectorModule) {
                this.control.periodSelectorModule.triggerChange = true;
            }
            return null;
        }
    }
    /**
     * Mouse up handler performed here.
     *
     * @returns {void}
     */
    private mouseUpHandler(): void {
        const control: RangeNavigator = this.control;
        const range: VisibleRangeModel = control.chartSeries.xAxis.actualRange;
        let trigger: boolean = control.enableDeferredUpdate;
        const enabledTooltip: boolean = control.tooltip.enable;
        if (control.stockChart) {
            control.stockChart.zoomChange = false;
        }
        if (this.currentSlider === 'UnSelectedArea') {
            let value: number; let start: number; let end: number;
            const isRtl: boolean = control.enableRtl;
            const difference: number = control.endValue - control.startValue;
            if (control.mouseDownX < this.startX) {
                value = Math.max(
                    this.getRangeValue((control.mouseDownX - (this.sliderWidth / 2) - control.bounds.x)),
                    range.min
                );
                end = isRtl ? value : (value + difference);
                start = isRtl ? (value - difference) : value;
            } else {
                value = Math.min(
                    this.getRangeValue((control.mouseDownX + (this.sliderWidth / 2) - control.bounds.x)),
                    range.max
                );
                start = isRtl ? value : (value - difference);
                end = isRtl ? (value + difference) : value;
            }
            this.performAnimation(start, end, control);
            trigger = false;
        } else if (this.currentSlider === 'firstLevelLabels' || this.currentSlider === 'secondLevelLabels') {
            const secondLabel: VisibleLabels = control.rangeAxis[this.currentSlider][this.labelIndex + 1];
            if (this.selectedPeriod) {
                const periodSelectorModule: PeriodSelector = this.control.periodSelectorModule;
                if (periodSelectorModule) {
                    const buttons: PeriodsModel[] = periodSelectorModule.control.periods;
                    buttons.map(function (period: PeriodsModel): void {
                        period.selected = false;
                    });
                    periodSelectorModule.selectedIndex = undefined;
                    const selectedIndex: number = periodSelectorModule.findSelectedIndex(
                        control.rangeAxis[this.currentSlider][this.labelIndex].value, (secondLabel ? (control.allowIntervalData ?
                            secondLabel.value - 1 : secondLabel.value) : range.max), buttons);
                    periodSelectorModule.setSelectedStyle(selectedIndex);
                }
            }
            /**
             * One millisecond is subtracted from the label to indicate the previous label value
             */
            this.performAnimation(
                control.rangeAxis[this.currentSlider][this.labelIndex].value,
                (secondLabel ? (control.allowIntervalData ? secondLabel.value - 1 : secondLabel.value) : range.max), control
            );
            trigger = false;
        }
        else if (this.currentSlider === null) {
            trigger = false;
        }
        if (this.isDrag && control.allowSnapping) {
            this.setAllowSnapping(control, this.currentStart, this.currentEnd, true, enabledTooltip);
            trigger = false;
        }
        if (trigger) {
            this.setSlider(this.currentStart, this.currentEnd, true, enabledTooltip);
        }
        if (this.currentSlider !== null) {
            if (this.control.periodSelectorSettings.periods.length > 0) {
                this.control.periodSelectorModule.triggerChange = false;
                this.control.periodSelectorModule.datePicker.startDate = this.control.periodSelectorModule.isDatetimeCategory ?
                    new Date(this.control.periodSelectorModule.sortedData[Math.floor(this.currentStart)]) : new Date(this.currentStart);
                this.control.periodSelectorModule.datePicker.endDate = this.control.periodSelectorModule.isDatetimeCategory ?
                    new Date(this.control.periodSelectorModule.sortedData[Math.floor(this.currentEnd)]) : new Date(this.currentEnd);
            }
        }
        (this.selectedElement as HTMLElement).style.cursor = '-webkit-grab';
        control.startValue = this.currentStart;
        control.endValue = this.currentEnd;
        this.isDrag = false;
        this.labelIndex = null;
        this.currentSlider = null;
    }
    /**
     * Allow Snapping perfomed here.
     *
     * @param {RangeNavigator} control - RangeNavigator instance.
     * @param {number} start - start
     * @param {number} end - end
     * @param {boolean} trigger - trigger
     * @param {boolean} tooltip - tooltip
     * @private
     * @returns {void}
     */
    public setAllowSnapping(
        control: RangeNavigator, start: number, end: number,
        trigger: boolean, tooltip: boolean
    ): void {
        const values: number[] = control.rangeAxis.lowerValues;
        values.push(control.chartSeries.xAxis.actualRange.max);
        this.setSlider(getNearestValue(values, start), getNearestValue(values, end), trigger, tooltip);
        control.startValue = this.currentStart;
        control.endValue = this.currentEnd;
    }
    /**
     * Animation Calculation for slider navigation.
     *
     * @param {number} start - The start value for the animation.
     * @param {number} end - The end value for the animation.
     * @param {RangeNavigator} control - The RangeNavigator control.
     * @returns {void}
     */
    public performAnimation(start: number, end: number, control: RangeNavigator): void {
        const currentStart: number = this.currentStart;
        const currentEnd: number = this.currentEnd;
        const isDeffered: boolean = control.enableDeferredUpdate;
        const enableTooltip: boolean = control.tooltip.enable;
        new Animation({}).animate(createElement('div'), {
            duration: (this.control.animationDuration === 0 && animationMode === 'Enable') ? 1000 : this.control.animationDuration,
            progress: (args: AnimationOptions): void => {
                this.setSlider(
                    linear(args.timeStamp, 0, start - currentStart, args.duration) + currentStart,
                    linear(args.timeStamp, 0, end - currentEnd, args.duration) + currentEnd, !isDeffered,
                    enableTooltip
                );
            },
            end: () => {
                if (control.allowSnapping) {
                    this.setAllowSnapping(control, start, end, true, enableTooltip);
                } else {
                    this.setSlider(start, end, true, enableTooltip);
                }
                this.control.startValue = this.currentStart;
                this.control.endValue = this.currentEnd;
                if (this.control.periodSelectorSettings.periods.length > 0) {
                    this.control.periodSelectorModule.triggerChange = false;
                    this.control.periodSelectorModule.datePicker.startDate = this.control.periodSelectorModule.isDatetimeCategory ?
                        new Date(this.control.periodSelectorModule.sortedData[Math.floor(this.currentStart)]) : new Date(this.currentStart);
                    this.control.periodSelectorModule.datePicker.endDate = this.control.periodSelectorModule.isDatetimeCategory ?
                        new Date(this.control.periodSelectorModule.sortedData[Math.floor(this.currentEnd)]) : new Date(this.currentEnd);
                }
            }
        });
    }
    /**
     * Animates only the left slider while keeping the right slider
     * visually fixed at the right edge.
     *
     * @param {number} oldStart - Specifies the old selected start value.
     * @param {number} newStart - Specifies the new selected start value.
     * @param {number} newEnd - Specifies the new selected end value.
     * @param {RangeNavigator} control - Specifies the Range Navigator.
     * @param {number} duration - Specifies the animation duration.
     * @returns {void}
     * @private
     */
    public performLiveAnimation(
        oldStart: number,
        newStart: number,
        newEnd: number,
        control: RangeNavigator,
        duration?: number
    ): void {

        const actualRange: VisibleRangeModel =
        control.chartSeries.xAxis.actualRange;

        oldStart =
        Number(oldStart);

        newStart =
        Number(newStart);

        newEnd =
        Number(newEnd);

        const rangeMinimum: number =
        Number(actualRange.min);

        const rangeMaximum: number =
        Number(actualRange.max);

        oldStart =
        Math.max(
            rangeMinimum,
            Math.min(
                oldStart,
                rangeMaximum
            )
        );

        newStart =
        Math.max(
            rangeMinimum,
            Math.min(
                newStart,
                rangeMaximum
            )
        );

        newEnd =
        Math.max(
            rangeMinimum,
            Math.min(
                newEnd,
                rangeMaximum
            )
        );

        const boundsStart: number =
        Number(control.bounds.x);

        const boundsEnd: number =
        Number(
            control.bounds.x +
            control.bounds.width
        );

        /*
     * startX and endX represent the slider's actual current
     * screen positions from before the Range Navigator axis
     * was expanded.
     */
        let oldStartX: number =
        Number(this.startX);

        let oldEndX: number =
        Number(this.endX);
        if (!isFinite(oldStartX)) {
            oldStartX =
            boundsStart +
            getXLocation(
                Number(this.currentStart),
                actualRange,
                control.bounds.width,
                control.enableRtl
            );
        }
        if (!isFinite(oldEndX)) {
            oldEndX =
            boundsStart +
            getXLocation(
                Number(this.currentEnd),
                actualRange,
                control.bounds.width,
                control.enableRtl
            );
        }

        /*
     * Calculate final pixel positions using the newly
     * expanded Range Navigator axis.
     */
        const finalStartX: number =
        boundsStart +
        getXLocation(
            newStart,
            actualRange,
            control.bounds.width,
            control.enableRtl
        );

        const finalEndX: number =
        boundsStart +
        getXLocation(
            newEnd,
            actualRange,
            control.bounds.width,
            control.enableRtl
        );

        /*
     * Clamp the starting pixels to the Navigator bounds.
     */
        oldStartX =
        Math.max(
            boundsStart,
            Math.min(
                oldStartX,
                boundsEnd
            )
        );

        oldEndX =
        Math.max(
            boundsStart,
            Math.min(
                oldEndX,
                boundsEnd
            )
        );

        const oldEndValue: number =
        Number(this.currentEnd);

        const animationDuration: number = duration;

        /*
     * Keep the currently displayed geometry intact before
     * beginning the animation.
     */
        this.setLiveSliderPixelPosition(
            oldStartX,
            oldEndX,
            oldStart,
            oldEndValue,
            control
        );

        new Animation({}).animate(
            createElement('div'),
            {
                duration:
                animationDuration,

                progress: (
                    args: AnimationOptions
                ): void => {
                    const progress: number =
                    Math.max(
                        0,
                        Math.min(
                            args.timeStamp /
                                args.duration,
                            1
                        )
                    );

                    /*
                 * Interpolate the pixels directly.
                 *
                 * This avoids converting old values through
                 * the new axis range on the first frame.
                 */
                    const currentStartX: number =
                    oldStartX +
                    (
                        finalStartX -
                        oldStartX
                    ) *
                    progress;

                    const currentEndX: number =
                    oldEndX +
                    (
                        finalEndX -
                        oldEndX
                    ) *
                    progress;

                    const currentStartValue: number =
                    oldStart +
                    (
                        newStart -
                        oldStart
                    ) *
                    progress;

                    const currentEndValue: number =
                    oldEndValue +
                    (
                        newEnd -
                        oldEndValue
                    ) *
                    progress;

                    this.setLiveSliderPixelPosition(
                        currentStartX,
                        currentEndX,
                        currentStartValue,
                        currentEndValue,
                        control
                    );
                },

                end: (): void => {
                    this.setLiveSliderPixelPosition(
                        finalStartX,
                        finalEndX,
                        newStart,
                        newEnd,
                        control
                    );

                    control.startValue =
                    newStart;

                    control.endValue =
                    newEnd;

                }
            }
        );
    }
    private setLiveSliderPixelPosition(
        startX: number,
        endX: number,
        startValue: number,
        endValue: number,
        control: RangeNavigator
    ): void {

        const boundsStart: number =
        Number(control.bounds.x);

        const boundsEnd: number =
        Number(
            control.bounds.x +
            control.bounds.width
        );

        startX =
        Number(startX);

        endX =
        Number(endX);

        startValue =
        Number(startValue);

        endValue =
        Number(endValue);

        /*
     * Skip the update when either coordinate is non-finite.
     * This prevents invalid values from being stored in the
     * slider state or written to the DOM.
     */
        if (!isFinite(startX) || !isFinite(endX)) {
            return;
        }

        /*
     * Keep the slider coordinates inside the Navigator.
     */
        startX =
        Math.max(
            boundsStart,
            Math.min(
                startX,
                boundsEnd
            )
        );

        endX =
        Math.max(
            boundsStart,
            Math.min(
                endX,
                boundsEnd
            )
        );

        this.startX =
        startX;

        this.endX =
        endX;

        this.currentStart =
        startValue;

        this.currentEnd =
        endValue;

        const selectedX: number = startX;

        const rightPadding: number = endX;

        const selectedWidth: number =
        Math.abs(
            endX -
            startX
        );

        this.sliderWidth =
        selectedWidth;

        /*
     * Update the selected region on every animation frame.
     */
        this.selectedElement.setAttribute(
            'x',
            selectedX.toString()
        );

        this.selectedElement.setAttribute(
            'width',
            selectedWidth.toString()
        );

        /*
     * Update the uncovered region before the selection.
     */
        this.leftUnSelectedElement.setAttribute(
            'x',
            boundsStart.toString()
        );

        this.leftUnSelectedElement.setAttribute(
            'width',
            Math.max(
                selectedX -
            boundsStart,
                0
            ).toString()
        );

        /*
     * Update the uncovered region after the selection.
     */
        this.rightUnSelectedElement.setAttribute(
            'x',
            rightPadding.toString()
        );

        this.rightUnSelectedElement.setAttribute(
            'width',
            Math.max(
                boundsEnd -
            rightPadding,
                0
            ).toString()
        );

        /*
     * Move both thumb groups using pixel coordinates.
     */
        this.leftSlider.setAttribute(
            'transform',
            'translate(' +
            (
                startX -
                this.thumpPadding
            ) +
            ', 0)'
        );

        this.rightSlider.setAttribute(
            'transform',
            'translate(' +
            (
                endX -
                this.thumpPadding
            ) +
            ', 0)'
        );

        /*
     * Keep the interaction rectangles synchronized with the
     * visual slider geometry.
     */
        const isLightWeight: boolean =
        control.series.length === 0;

        const svgLeft: number =
        control.svgObject
            .getBoundingClientRect()
            .left -
        control.element
            .getBoundingClientRect()
            .left;

        const leftX: number = startX;

        const rightX: number = endX;

        this.leftRect = {
            x:
            isLightWeight
                ? svgLeft +
                    boundsStart
                : boundsStart,

            y:
            isLightWeight
                ? 0
                : control.bounds.y,

            width:
            Math.max(
                leftX -
                boundsStart,
                0
            ),

            height:
            isLightWeight
                ? this.thumpY
                : control.bounds.height
        };

        this.rightRect = {
            x:
            isLightWeight
                ? svgLeft +
                    rightX
                : rightX,

            y:
            isLightWeight
                ? 0
                : control.bounds.y,

            width:
            Math.max(
                boundsEnd -
                rightX,
                0
            ),

            height:
            isLightWeight
                ? this.thumpY
                : control.bounds.height
        };

        this.midRect = {
            x:
            isLightWeight
                ? svgLeft +
                    selectedX
                : selectedX,

            y:
            isLightWeight
                ? 0
                : control.bounds.y,

            width:
            selectedWidth,

            height:
            isLightWeight
                ? this.thumpY
                : control.bounds.height
        };
    }
    /**
     * Mouse Cancel Handler.
     *
     * @returns {void}
     */
    private mouseCancelHandler(): void {
        if (this.isDrag && this.control.allowSnapping) {
            this.setAllowSnapping(this.control, this.currentStart, this.currentEnd, false, this.control.tooltip.enable);
        }
        this.isDrag = false;
        this.currentSlider = '';
        this.control.startValue = this.currentStart;
        this.control.endValue = this.currentEnd;
    }
    /**
     * Destroy Method Calling here.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.removeEventListener();
    }
}
