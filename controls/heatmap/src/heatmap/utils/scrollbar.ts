/**
 * HeatMap scrollbar support: the `scrollSettings` options and the scrolling behavior.
 */
import { ChildProperty, Property, Complex, EventHandler, isNullOrUndefined, createElement, L10n, remove } from '@syncfusion/ej2-base';
import { HeatMap } from '../heatmap';
import { Rect, Size, removeElement } from './helper';
import { ScrollbarPositionX, ScrollbarPositionY, ScrollSource } from './enum';
import { IScrollEventArgs } from '../model/interface';
import { ScrollAxisSettingsModel, ScrollSettingsModel } from './scrollbar-model';
import { Axis } from '../axis/axis';

/**
 * Sets and gets the scrolling options of one axis of the heatmap.
 */
export class ScrollAxisSettings extends ChildProperty<ScrollAxisSettings> {
    /**
     * Enables or disables scrolling along the axis. It applies only when `scrollSettings.enable` is true.
     *
     * @default true
     */
    @Property(true)
    public enable: boolean;
}

/**
 * Sets and gets the options to scroll the heatmap cells when they do not fit in the plot area.
 */
export class ScrollSettings extends ChildProperty<ScrollSettings> {
    /**
     * Enables or disables scrolling of the HeatMap cells. When enabled, scrollbars appear for axes whose cells overflow the
     * plot area.
     *
     * @default false
     */
    @Property(false)
    public enable: boolean;

    /**
     * Configures the scrolling options for the horizontal (X) axis.
     */
    @Complex<ScrollAxisSettingsModel>({}, ScrollAxisSettings)
    public horizontal: ScrollAxisSettingsModel;

    /**
     * Configures the scrolling options for the vertical (Y) axis.
     */
    @Complex<ScrollAxisSettingsModel>({}, ScrollAxisSettings)
    public vertical: ScrollAxisSettingsModel;

    /**
     * Specifies the width of each cell in pixels. Cells stretch to fill the available plot area when they require less space.
     *
     * @default 40
     */
    @Property(40)
    public cellWidth: number;

    /**
     * Specifies the height of each cell in pixels. Cells stretch to fill the available plot area when they require less space.
     *
     * @default 30
     */
    @Property(30)
    public cellHeight: number;

    /**
     * Specifies the thickness of the scrollbar track in pixels.
     *
     * @default 12
     */
    @Property(12)
    public thickness: number;

    /**
     * Specifies the horizontal scrollbar position.
     * * Top: Places the scrollbar above the plot area and axis labels.
     * * Bottom: Places the scrollbar below the plot area and axis labels.
     *
     * @default 'Bottom'
     */
    @Property('Bottom')
    public positionX: ScrollbarPositionX;

    /**
     * Specifies the vertical scrollbar position.
     * * Left: Places the scrollbar to the left of the plot area and axis labels.
     * * Right: Places the scrollbar to the right of the plot area and axis labels.
     *
     * @default 'Right'
     */
    @Property('Right')
    public positionY: ScrollbarPositionY;

    /**
     * Specifies the minimum length of the scrollbar thumb in pixels. Thumb resizing cannot reduce its length below this value.
     *
     * @default 24
     */
    @Property(24)
    public minThumbSize: number;

    /**
     * Specifies the scrollbar track color. Uses the theme color when not specified.
     *
     * @default ''
     */
    @Property('')
    public trackColor: string;

    /**
     * Specifies the scrollbar thumb color. Uses the theme color when not specified.
     *
     * @default ''
     */
    @Property('')
    public thumbColor: string;
}

/** Orientation of a scrollbar. */
type ScrollOrientation = 'Horizontal' | 'Vertical';

/** Scrolled drawing layers: the cells, the x-axis labels and the y-axis labels. */
type ScrollLayer = 'Plot' | 'XAxis' | 'YAxis';

/** What a press on a scrollbar does: Move drags the thumb, Start and End resize it, Track pages. */
type ScrollAction = 'Move' | 'Start' | 'End' | 'Track';

interface ScrollbarColors {
    track: string;
    thumb: string;
    /** Filter that shades the thumb while the pointer is over the scrollbar. */
    hoverFilter: string;
    /** Filter that shades the thumb while it is dragged. */
    activeFilter: string;
    handle: string;
    handleHover: string;
    handleBorder: string;
    arrow: string;
    grip: string;
    focus: string;
    /** Color of the track border, or null when the track has no border. */
    trackBorderColor: string;
}

/**
 * Default scrollbar colors of a theme, following the chart scrollbar: track (back rectangle), thumb, resize handle
 * (circle), handle hover, handle arrow, grip dots, handle border and an optional track border.
 */
interface ScrollbarThemeStyle {
    track: string;
    thumb: string;
    handle: string;
    handleHover: string;
    arrow: string;
    grip: string;
    handleBorder: string;
    trackBorder?: string;
}

/** Geometry of a drawn scrollbar in track coordinates. */
interface ThumbGeometry {
    /** Length of the track. */
    track: number;
    /** Track length available to the thumb: the track minus one thickness, so the handles stay inside the track. */
    usable: number;
    /** Thumb length between the two handle centers. */
    length: number;
    /** Position of the start handle center. */
    start: number;
    /** Shortest thumb length. */
    minimum: number;
}

interface DragState {
    orientation: ScrollOrientation;
    pointerId: number;
    action: ScrollAction;
    startPointer: number;
    /** Visual offset of the axis when a thumb drag starts. */
    startOffset: number;
    /** Visible range boundaries, as fractions of the content, when a resize starts. */
    startFrom?: number;
    startTo?: number;
    /** Smallest visible fraction a resize may reach. */
    lowest?: number;
    /** Pointer position along the track, for track paging. */
    pointer?: number;
}

/** Cell size set by resizing the thumb. It applies while the configured cell size is `base`. */
interface ThumbZoom {
    base: number;
    size: number;
}

interface TouchState {
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    panning: boolean;
}

/** An input gesture. scrollStart is raised when the gesture first changes the position or the visible range. */
interface GestureState {
    source: ScrollSource;
    started: boolean;
    /** Position when the gesture started, and when scrollStart was raised. */
    startX: number;
    startY: number;
    /** Position reported by the last scrollStart or scrollChanged of the gesture. */
    lastX: number;
    lastY: number;
}

/** Position and visible range last reported by an event. */
interface ReportedState {
    x: number;
    y: number;
    range: number[];
}

/** State that survives `refresh()`. */
interface SavedScrollState {
    logicalX: number;
    logicalY: number;
    zoom: { [orientation: string]: ThumbZoom };
    reported: ReportedState;
}

/** A shape of a scrollbar, drawn into an exported or printed image. */
interface ScrollbarShape {
    kind: 'Rect' | 'Circle' | 'Path';
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    radius?: number;
    points?: number[][];
    fill: string;
    stroke?: string;
}

interface PendingScroll {
    x: number;
    y: number;
    source: ScrollSource;
}

/** Visible range of a resize, as fractions of the content, applied once per animation frame. */
interface PendingResize {
    orientation: ScrollOrientation;
    from: number;
    to: number;
    source: ScrollSource;
}

/** Overflow below this many pixels is not scrolled. */
const OVERFLOW_TOLERANCE: number = 0.01;
/** Distance a touch has to move before it is treated as a pan instead of a tap or selection. */
const PAN_THRESHOLD: number = 8;
/** Space the grip needs between the two handles. */
const GRIP_SPACE: number = 14;
/** Idle time after the last wheel event, or after the last key is released, before `scrollEnd` is raised. */
const GESTURE_END_DELAY: number = 150;
/** Delay before a held track press repeats, and the interval of the repeats. */
const TRACK_REPEAT_DELAY: number = 400;
const TRACK_REPEAT_INTERVAL: number = 60;
const STYLE_ID: string = 'e-heatmap-scrollbar-styles';

// Builds the colors of a theme; the handle border is the handle color unless the theme sets one.
function style(track: string, thumb: string, handle: string, handleHover: string, arrow: string, grip: string,
               handleBorder?: string, trackBorder?: string): ScrollbarThemeStyle {
    return {
        track: track, thumb: thumb, handle: handle, handleHover: handleHover, arrow: arrow, grip: grip,
        handleBorder: handleBorder || handle, trackBorder: trackBorder
    };
}

/**
 * Gets the default scrollbar colors of a theme. Material, MaterialDark, Tailwind, TailwindDark, Bootstrap and
 * BootstrapDark use the chart theme file (scrollbarTrackColor, scrollbarThumbColor, resizeCircleColor,
 * resizeCircleArrowColor and resizeCircleBorderColor). The other themes use the EJ2 Chart scrollbar theme colors
 * (backRect, thumb, circle, circleHover, arrow, grip and backRectBorder), where the handle border is the circle color.
 *
 * @param {string} theme - The heatmap theme.
 * @returns {ScrollbarThemeStyle} - The scrollbar colors.
 * @private
 */
function getScrollbarThemeColor(theme: string): ScrollbarThemeStyle {
    switch ((theme || '').toLowerCase()) {
    case 'material':
        return style('#E0E0E0', '#9E9E9E', '#E6E6E6', '#EEEEEE', '#6E6E6E', '#6E6E6E', '#9E9E9E');
    case 'materialdark':
        return style('#E0E0E0', '#9E9E9E', '#E6E6E6', '#EEEEEE', '#6E6E6E', '#6E6E6E', '#9E9E9E');
    case 'tailwind':
        return style('#E5E7EB', '#D1D5DB', '#FFFFFF', '#EEEEEE', '#6B7280', '#6B7280', '#9E9E9E');
    case 'tailwinddark':
        return style('#6B7280', '#374151', '#4B5563', '#4B5563', '#ADB5BD', '#ADB5BD', '#9E9E9E');
    case 'bootstrap':
        return style('#E5E7EB', '#D1D5DB', '#FFFFFF', '#EEEEEE', '#6B7280', '#6B7280', '#9E9E9E');
    case 'bootstrapdark':
        return style('#E5E7EB', '#D1D5DB', '#FFFFFF', '#EEEEEE', '#6B7280', '#6B7280', '#9E9E9E');
    case 'fabric':
        return style('#f8f8f8', '#eaeaea', '#fff', '#eaeaea', '#a6a6a6', '#a6a6a6');
    case 'fabricdark':
        return style('#282727', '#333232', '#4A4848', '#514F4F', '#ADB5BD', '#DADADA');
    case 'highcontrastlight':
        return style('#333', '#bfbfbf', '#fff', '#685708', '#333', '#333', null, '#969696');
    case 'highcontrast':
        return style('#757575', '#BFBFBF', '#FFFFFF', '#FFFFFF', '#ADB5BD', '#969696');
    case 'tailwind3':
        return style('#E5E7EB', '#D1D5DB', '#FFFFFF', '#eee', '#6B7280', '#6B7280');
    case 'tailwind3dark':
        return style('#282F3C', '#374151', '#111827', '#eee', '#D1D5DB', '#D1D5DB');
    case 'bootstrap5':
        return style('#E9ECEF', '#ADB5BD', '#F8F9FA', '#F8F9FA', '#6E757D', '#6E757D');
    case 'bootstrap5dark':
        return style('#343A40', '#ADB5BD', '#2B3035', '#2B3035', '#ADB5BD', '#ADB5BD');
    case 'fluent':
        return style('#F3F2F1', '#E1DFDD', '#FFFFFF', '#E1DFDD', '#605E5C', '#605E5C');
    case 'fluentdark':
        return style('#252423', '#323130', '#3B3A39', '#3B3A39', '#ADB5BD', '#A19F9D');
    case 'material3':
        return style('rgba(103, 80, 164, 0.05)', 'rgba(103, 80, 164, 0.14)', '#FFFFFF', '#E1DFDD', '#49454E', '#49454E');
    case 'material3dark':
        return style('rgba(208, 188, 255, 0.05)', 'rgba(208, 188, 255, 0.14)', '#FFFFFF', '#E1DFDD', '#CAC4D0', '#CAC4D0');
    case 'fluent2':
        return style('#F5F5F5', '#F0F0F0', '#FAFAFA', '#FAFAFA', '#424242', '#424242');
    case 'fluent2dark':
        return style('#141414', '#0A0A0A', '#1F1F1F', '#1F1F1F', '#D6D6D6', '#D6D6D6');
    case 'fluent2highcontrast':
        return style('#000000', '#333333', '#000000', '#000000', '#FFFFFF', '#FFFFFF');
    default:
        // Bootstrap4, and any theme without its own colors, uses the chart scrollbar default.
        return style('#f5f5f5', '#e0e0e0', '#fff', '#eee', '#9e9e9e', '#9e9e9e');
    }
}

// Whether a value is a CSS color. Other strings are not used, so an option cannot add other style declarations.
function isColor(value: string): boolean {
    if (typeof value !== 'string' || value.trim() === '' || /[;{}<>]|url\s*\(/i.test(value)) {
        return false;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const css: any = typeof window !== 'undefined' ? (window as any).CSS : null;
    return !css || typeof css.supports !== 'function' || css.supports('color', value);
}

// The finite number, or null.
function finite(value: number): number {
    return typeof value === 'number' && isFinite(value) ? value : null;
}

/**
 * Lays out, renders and handles the interactions of the heatmap scrollbars.
 *
 * Offsets are kept as logical positions, measured from the first label of each axis, so that the same data stays in
 * view when an axis is inversed or the heatmap is resized. The visual offsets, reported in the events, are the distance
 * from the left and top edges of the content to the viewport, like scrollLeft and scrollTop.
 *
 * @private
 */
export class HeatMapScrollbar {
    private heatMap: HeatMap;
    /** Whether the last layout used scrolling. */
    private isActive: boolean = false;
    private showHorizontal: boolean = false;
    private showVertical: boolean = false;
    private reserveHorizontal: number = 0;
    private reserveVertical: number = 0;
    private viewport: Rect = null;
    private contentWidth: number = 0;
    private contentHeight: number = 0;
    private maxX: number = 0;
    private maxY: number = 0;
    private logicalX: number = 0;
    private logicalY: number = 0;
    /** Cell sizes the cells were drawn with, used to scale them while a thumb is resized. */
    private renderCellWidth: number = 0;
    private renderCellHeight: number = 0;
    private layers: { [key: string]: Element } = {};
    private templateGroup: HTMLElement = null;
    private canvasLayerDepth: number = 0;
    private layerElement: HTMLElement = null;
    private horizontalElement: HTMLElement = null;
    private verticalElement: HTMLElement = null;
    private gesture: GestureState = null;
    private gestureTimer: number = null;
    private trackTimer: number = null;
    private frameId: number = null;
    private inFrame: boolean = false;
    private pending: PendingScroll = null;
    private pendingResize: PendingResize = null;
    private zoom: { [orientation: string]: ThumbZoom } = {};
    /** First visible logical cell index to keep when the configured cell size of an axis changes. */
    private anchor: { [orientation: string]: number } = {};
    private redrawPending: boolean = false;
    private drag: DragState = null;
    /** Ends a drag when the pointer is released anywhere in the page. Set only while a drag is in progress. */
    private releaseHandler: (e: Event) => void = null;
    private touch: TouchState = null;
    /** Element the current touch started on. */
    private touchTarget: EventTarget = null;
    private pointerFocus: boolean = false;
    private reported: ReportedState = null;
    /** Pointer position over the heatmap, to show the tooltip again when a wheel gesture ends. */
    private lastPointer: { clientX: number, clientY: number } = null;
    /** Label sizes of the resized axis, measured when an SVG resize starts. */
    private resizeLabelExtent: number = 0;
    private isWired: boolean = false;
    private l10n: L10n;
    private wheelHandler: (e: WheelEvent) => void;
    private touchStartHandler: (e: TouchEvent) => void;
    private touchMoveHandler: (e: TouchEvent) => void;
    private touchEndHandler: (e: TouchEvent) => void;
    private elementScrollHandler: () => void;
    private focusInHandler: (e: FocusEvent) => void;
    private pointerFocusHandler: () => void;
    private pointerTrackHandler: (e: MouseEvent) => void;
    /**
     * Whether the heatmap is drawn again only to show a new scroll position. The cells keep the values that `cellRender`
     * gave them, and the event is not raised again.
     *
     * @private
     */
    public isScrollRedraw: boolean = false;

    constructor(heatMap: HeatMap, saved?: SavedScrollState) {
        this.heatMap = heatMap;
        this.l10n = new L10n('heatmap', {
            ScrollbarColumns: 'Columns',
            ScrollbarRows: 'Rows',
            ScrollbarValueText: '{0} to {1} of {2}'
        }, heatMap.locale);
        if (saved) {
            this.logicalX = saved.logicalX;
            this.logicalY = saved.logicalY;
            this.zoom = saved.zoom;
            this.reported = saved.reported;
        }
    }

    /**
     * Gets the state kept when the heatmap is refreshed: the logical offsets, the cell sizes set by resizing and the last
     * reported position.
     *
     * @returns {SavedScrollState} - The state.
     * @private
     */
    public getState(): SavedScrollState {
        return { logicalX: this.logicalX, logicalY: this.logicalY, zoom: this.zoom, reported: this.reported };
    }

    // ---------------------------------------------------------------- settings

    private get settings(): ScrollSettingsModel {
        return this.heatMap.scrollSettings;
    }

    /**
     * Whether the next layout uses scrolling.
     *
     * @returns {boolean} - true when scrolling is enabled for at least one axis.
     * @private
     */
    public isEnabled(): boolean {
        const settings: ScrollSettingsModel = this.settings;
        return !isNullOrUndefined(settings) && settings.enable === true &&
            (this.isAxisEnabled('Horizontal') || this.isAxisEnabled('Vertical'));
    }

    private isAxisEnabled(orientation: ScrollOrientation): boolean {
        const settings: ScrollSettingsModel = this.settings;
        if (isNullOrUndefined(settings) || settings.enable !== true) {
            return false;
        }
        const axisSettings: ScrollAxisSettingsModel = orientation === 'Horizontal' ? settings.horizontal : settings.vertical;
        return isNullOrUndefined(axisSettings) || axisSettings.enable !== false;
    }

    /**
     * Whether the current layout uses scrolling.
     *
     * @returns {boolean} - true when the cells are laid out for scrolling.
     * @private
     */
    public get active(): boolean {
        return this.isActive;
    }

    // Track thickness: 4 to 32 pixels; other values use 12.
    private get thickness(): number {
        const thickness: number = finite(this.settings.thickness);
        return thickness === null ? 12 : Math.min(32, Math.max(4, thickness));
    }

    // Gap between a track and the content beside it, so that a 24 pixel target centered on the thumb does not reach it.
    private get gap(): number {
        return Math.max(4, Math.ceil((24 - this.thickness) / 2));
    }

    private get minThumbSize(): number {
        const size: number = finite(this.settings.minThumbSize);
        return size === null ? 24 : Math.max(8, size);
    }

    private get positionX(): ScrollbarPositionX {
        return this.settings.positionX === 'Top' ? 'Top' : 'Bottom';
    }

    private get positionY(): ScrollbarPositionY {
        return this.settings.positionY === 'Left' ? 'Left' : 'Right';
    }

    // Configured cell size: at least 1 pixel; invalid values use the default.
    private getCellSize(orientation: ScrollOrientation): number {
        const size: number = finite(orientation === 'Horizontal' ? this.settings.cellWidth : this.settings.cellHeight);
        if (size === null || size <= 0) {
            return orientation === 'Horizontal' ? 40 : 30;
        }
        return Math.max(1, size);
    }

    private getCellCount(orientation: ScrollOrientation): number {
        const axes: Axis[] = this.heatMap.axisCollections;
        if (isNullOrUndefined(axes)) {
            return 0;
        }
        const size: number = axes[orientation === 'Horizontal' ? 0 : 1].axisLabelSize;
        return size > 0 ? size : 0;
    }

    private getBorderOffset(): number {
        const width: number = this.heatMap.cellSettings.border.width;
        return isNullOrUndefined(width) ? 0 : (parseFloat(width.toString()) / 2);
    }

    // Size the cells of an axis need at the configured cell size. It decides whether the axis overflows.
    private getRequiredSize(orientation: ScrollOrientation): number {
        const count: number = this.getCellCount(orientation);
        return count === 0 ? 0 : (count * this.getCellSize(orientation)) + this.getBorderOffset();
    }

    // Cell size of the scrolled content: the size set by resizing the thumb, or the configured size.
    private getContentCellSize(orientation: ScrollOrientation): number {
        const base: number = this.getCellSize(orientation);
        const zoom: ThumbZoom = this.zoom[orientation as string];
        return zoom && zoom.base === base ? zoom.size : base;
    }

    // Size of the scrolled content of an axis. A resized cell size applies only while the axis shows its scrollbar.
    private getContentSize(orientation: ScrollOrientation): number {
        const isShown: boolean = orientation === 'Horizontal' ? this.showHorizontal : this.showVertical;
        const count: number = this.getCellCount(orientation);
        if (!isShown || count === 0) {
            return this.getRequiredSize(orientation);
        }
        return (count * this.getContentCellSize(orientation)) + this.getBorderOffset();
    }

    // Effective cell size of the drawn content.
    private getEffectiveCellSize(orientation: ScrollOrientation): number {
        const count: number = Math.max(1, this.getCellCount(orientation));
        const content: number = orientation === 'Horizontal' ? this.contentWidth : this.contentHeight;
        return Math.max(1e-6, (content - this.getBorderOffset()) / count);
    }

    /**
     * Handles a change of `scrollSettings`.
     *
     * @param {ScrollSettingsModel} newProp - The changed settings.
     * @returns {boolean} - true when the heatmap has to be laid out again; false when only the colors changed.
     * @private
     */
    public onSettingsChanged(newProp: ScrollSettingsModel): boolean {
        const keys: string[] = Object.keys(newProp || {});
        if (keys.length > 0 && keys.every((key: string) => key === 'trackColor' || key === 'thumbColor')) {
            this.updateScrollbars();
            return false;
        }
        if (keys.indexOf('enable') > -1) {
            // Turning scrolling on starts at the logical start; any resized cell size is discarded.
            this.endGesture();
            this.logicalX = this.logicalY = 0;
            this.zoom = {};
            this.anchor = {};
            this.reported = null;
            this.updateEvents();
            return true;
        }
        if (keys.indexOf('horizontal') > -1 || keys.indexOf('vertical') > -1) {
            // Enabling the first axis, or disabling the last one, turns scrolling on or off.
            this.updateEvents();
        }
        // A new cell size keeps the first visible cell in view and discards the size set by resizing on that axis.
        if (keys.indexOf('cellWidth') > -1) {
            this.anchor['Horizontal'] = this.getVisibleRange('Horizontal')[0];
            delete this.zoom['Horizontal'];
        }
        if (keys.indexOf('cellHeight') > -1) {
            this.anchor['Vertical'] = this.getVisibleRange('Vertical')[0];
            delete this.zoom['Vertical'];
        }
        return true;
    }

    // ------------------------------------------------------------------ layout

    /**
     * Calculates the bounds of the heatmap. The overflow of one axis can reduce the space of the other axis, so the
     * layout is repeated until the visible scrollbars no longer change.
     *
     * @param {Function} computeBounds - Calculates the bounds of the title, legend, axes and plot area.
     * @returns {void}
     * @private
     */
    public calculateBounds(computeBounds: () => void): void {
        if (!this.isEnabled()) {
            this.useFittedLayout(computeBounds);
            return;
        }
        // A track only ever gets added, so this ends after at most three passes.
        let showHorizontal: boolean = false;
        let showVertical: boolean = false;
        for (;;) {
            this.setTracks(showHorizontal, showVertical);
            computeBounds();
            const needHorizontal: boolean = showHorizontal || this.isOverflow('Horizontal');
            const needVertical: boolean = showVertical || this.isOverflow('Vertical');
            if (needHorizontal === showHorizontal && needVertical === showVertical) {
                break;
            }
            showHorizontal = needHorizontal;
            showVertical = needVertical;
        }
        const rect: Rect = this.heatMap.initialClipRect;
        if ((showHorizontal || showVertical) && (rect.width < 1 || rect.height < 1)) {
            // The viewport would be too small: no scrollbars, and both axes are fitted.
            this.useFittedLayout(computeBounds);
            return;
        }
        // A size set by resizing is discarded when its axis no longer overflows.
        if (!showHorizontal) {
            delete this.zoom['Horizontal'];
            this.logicalX = 0;
        }
        if (!showVertical) {
            delete this.zoom['Vertical'];
            this.logicalY = 0;
        }
        this.applyLayout();
    }

    private useFittedLayout(computeBounds: () => void): void {
        this.isActive = false;
        this.setTracks(false, false);
        this.maxX = this.maxY = 0;
        computeBounds();
    }

    private setTracks(showHorizontal: boolean, showVertical: boolean): void {
        this.showHorizontal = showHorizontal;
        this.showVertical = showVertical;
        const size: number = this.thickness + this.gap;
        this.reserveHorizontal = showHorizontal ? size : 0;
        this.reserveVertical = showVertical ? size : 0;
    }

    private isOverflow(orientation: ScrollOrientation): boolean {
        if (!this.isAxisEnabled(orientation)) {
            return false;
        }
        const rect: Rect = this.heatMap.initialClipRect;
        const available: number = orientation === 'Horizontal' ? rect.width : rect.height;
        return this.getRequiredSize(orientation) > Math.max(0, available) + OVERFLOW_TOLERANCE;
    }

    /**
     * Reserves the space of the scrollbar tracks. It is called after the legend space is removed and before the axes are
     * measured, so the tracks are placed between the axis labels and the legend.
     *
     * @param {Rect} rect - The area that is left for the axes and the plot area.
     * @returns {void}
     * @private
     */
    public reserveTrackSpace(rect: Rect): void {
        if (!this.isEnabled()) {
            return;
        }
        if (this.reserveHorizontal) {
            if (this.positionX === 'Top') {
                rect.y += this.reserveHorizontal;
            }
            rect.height = Math.max(0, rect.height - this.reserveHorizontal);
        }
        if (this.reserveVertical) {
            if (this.positionY === 'Left') {
                rect.x += this.reserveVertical;
            }
            rect.width = Math.max(0, rect.width - this.reserveVertical);
        }
    }

    /**
     * Gets the space taken by a scrollbar on one side of the plot area, so that a legend on that side is moved past it.
     *
     * @param {string} side - The side of the plot area: Bottom or Right.
     * @returns {number} - The reserved size in pixels.
     * @private
     */
    public getReservedSpace(side: string): number {
        if (!this.isEnabled()) {
            return 0;
        }
        if (side === 'Bottom') {
            return this.positionX !== 'Top' ? this.reserveHorizontal : 0;
        }
        if (side === 'Right') {
            return this.positionY !== 'Left' ? this.reserveVertical : 0;
        }
        return 0;
    }

    /**
     * Makes the axis labels be measured with the size of the scrolled content, so that the label bands are sized from all
     * labels at their full cell size.
     *
     * @param {Axis} axis - The axis to be measured.
     * @param {Rect} rect - The area used to measure the axis.
     * @returns {number} - The size to restore after measuring, or null when nothing changed.
     * @private
     */
    public expandForMeasure(axis: Axis, rect: Rect): number {
        const orientation: ScrollOrientation = axis.orientation === 'Horizontal' ? 'Horizontal' : 'Vertical';
        if (!this.isEnabled() || !this.isAxisEnabled(orientation)) {
            return null;
        }
        const required: number = this.getContentSize(orientation);
        if (orientation === 'Horizontal') {
            const width: number = rect.width;
            rect.width = Math.max(rect.width, required);
            return width;
        }
        const height: number = rect.height;
        rect.height = Math.max(rect.height, required);
        return height;
    }

    /**
     * Restores the area changed by `expandForMeasure`.
     *
     * @param {Axis} axis - The measured axis.
     * @param {Rect} rect - The area used to measure the axis.
     * @param {number} size - The value returned by `expandForMeasure`.
     * @returns {void}
     * @private
     */
    public restoreAfterMeasure(axis: Axis, rect: Rect, size: number): void {
        if (isNullOrUndefined(size)) {
            return;
        }
        if (axis.orientation === 'Horizontal') {
            rect.width = size;
        } else {
            rect.height = size;
        }
    }

    // Turns the plot area into the scrolled content area and keeps the visible part as the viewport.
    private applyLayout(): void {
        const heatMap: HeatMap = this.heatMap;
        const rect: Rect = heatMap.initialClipRect;
        rect.width = Math.max(0, rect.width);
        rect.height = Math.max(0, rect.height);
        this.viewport = new Rect(rect.x, rect.y, rect.width, rect.height);
        this.clampZoom('Horizontal');
        this.clampZoom('Vertical');
        const requiredWidth: number = this.isAxisEnabled('Horizontal') ? this.getContentSize('Horizontal') : 0;
        const requiredHeight: number = this.isAxisEnabled('Vertical') ? this.getContentSize('Vertical') : 0;
        this.contentWidth = Math.max(rect.width, requiredWidth);
        this.contentHeight = Math.max(rect.height, requiredHeight);
        this.maxX = this.contentWidth - rect.width < OVERFLOW_TOLERANCE ? 0 : this.contentWidth - rect.width;
        this.maxY = this.contentHeight - rect.height < OVERFLOW_TOLERANCE ? 0 : this.contentHeight - rect.height;
        if (this.maxX === 0) {
            this.contentWidth = rect.width;
        }
        if (this.maxY === 0) {
            this.contentHeight = rect.height;
        }
        // A new cell size keeps the first visible cell.
        if (!isNullOrUndefined(this.anchor['Horizontal'])) {
            this.logicalX = Math.max(0, this.anchor['Horizontal']) * this.getEffectiveCellSize('Horizontal');
        }
        if (!isNullOrUndefined(this.anchor['Vertical'])) {
            this.logicalY = Math.max(0, this.anchor['Vertical']) * this.getEffectiveCellSize('Vertical');
        }
        this.anchor = {};
        this.logicalX = Math.min(Math.max(0, this.logicalX), this.maxX);
        this.logicalY = Math.min(Math.max(0, this.logicalY), this.maxY);
        this.renderCellWidth = this.getEffectiveCellSize('Horizontal');
        this.renderCellHeight = this.getEffectiveCellSize('Vertical');
        rect.width = this.contentWidth;
        rect.height = this.contentHeight;
        for (const axis of heatMap.axisCollections) {
            if (axis.orientation === 'Horizontal') {
                axis.rect.width = this.contentWidth;
            } else {
                axis.rect.height = this.contentHeight;
            }
            axis.multiLevelPosition = [];
            for (let i: number = 0; i < axis.multiLevelLabels.length; i++) {
                axis.multiLevelPosition.push(axis.multiPosition(axis, i));
            }
        }
        this.isActive = true;
    }

    // Keeps a resized cell size between the fitted size and the larger of the viewport and the configured size.
    private clampZoom(orientation: ScrollOrientation): void {
        const zoom: ThumbZoom = this.zoom[orientation as string];
        const count: number = this.getCellCount(orientation);
        if (!zoom || count === 0) {
            return;
        }
        const viewport: number = orientation === 'Horizontal' ? this.viewport.width : this.viewport.height;
        const fitted: number = (viewport - this.getBorderOffset()) / count;
        zoom.size = Math.min(Math.max(viewport, this.getCellSize(orientation)), Math.max(fitted, zoom.size));
    }

    /**
     * Gets the visible part of the plot area.
     *
     * @returns {Rect} - The viewport, or the plot area when scrolling is not used.
     * @private
     */
    public getViewport(): Rect {
        return this.isActive && this.viewport ? this.viewport : this.heatMap.initialClipRect;
    }

    // Whether the labels of an axis are on the side of its scrollbar.
    private isLabelSide(orientation: ScrollOrientation): boolean {
        const axis: Axis = this.heatMap.axisCollections[orientation === 'Horizontal' ? 0 : 1];
        return orientation === 'Horizontal' ? axis.opposedPosition === (this.positionX === 'Top') :
            axis.opposedPosition === (this.positionY === 'Right');
    }

    // Size of the label band of an axis, from the plot edge to the axis title (axis labels and multi-level labels).
    private getLabelBand(orientation: ScrollOrientation): number {
        const axis: Axis = this.heatMap.axisCollections[orientation === 'Horizontal' ? 0 : 1];
        const sizes: number[] = (axis.opposedPosition ? axis.farSizes : axis.nearSizes) || [];
        let band: number = 0;
        for (let i: number = 0; i < sizes.length; i++) {
            band += sizes[i as number];
        }
        if (axis.title && axis.title.text && axis.titleSize) {
            band -= axis.titleSize.height;
        }
        const padding: number = axis.textStyle.size === '0px' ? 0 : 10;
        return Math.max(0, band + padding);
    }

    /**
     * Gets the area used to place an axis title. The title stays centered on the viewport, and a title on the side of a
     * scrollbar is placed outside the scrollbar.
     *
     * @param {Axis} axis - The axis.
     * @returns {Rect} - The title area.
     * @private
     */
    public getAxisTitleRect(axis: Axis): Rect {
        if (!this.isActive) {
            return axis.rect;
        }
        const rect: Rect = new Rect(axis.rect.x, axis.rect.y, axis.rect.width, axis.rect.height);
        if (axis.orientation === 'Horizontal') {
            rect.width = this.viewport.width;
            if (this.showHorizontal && this.isLabelSide('Horizontal')) {
                rect.y += axis.opposedPosition ? -this.reserveHorizontal : this.reserveHorizontal;
            }
        } else {
            rect.height = this.viewport.height;
            if (this.showVertical && this.isLabelSide('Vertical')) {
                rect.x += axis.opposedPosition ? this.reserveVertical : -this.reserveVertical;
            }
        }
        return rect;
    }

    // Track rectangle of a scrollbar in heatmap coordinates.
    private getTrackRect(orientation: ScrollOrientation): Rect {
        const viewport: Rect = this.viewport;
        const thickness: number = this.thickness;
        const gap: number = this.gap;
        if (orientation === 'Horizontal') {
            const band: number = this.isLabelSide('Horizontal') ? this.getLabelBand('Horizontal') : 0;
            const top: number = this.positionX === 'Top' ? viewport.y - band - gap - thickness : viewport.y + viewport.height + band + gap;
            return new Rect(viewport.x, top, viewport.width, thickness);
        }
        const band: number = this.isLabelSide('Vertical') ? this.getLabelBand('Vertical') : 0;
        const left: number = this.positionY === 'Left' ? viewport.x - band - gap - thickness : viewport.x + viewport.width + band + gap;
        return new Rect(left, viewport.y, thickness, viewport.height);
    }

    // Rectangle of the label band of an axis in heatmap coordinates, used to decide where the wheel scrolls.
    private getLabelBandRect(orientation: ScrollOrientation): Rect {
        const viewport: Rect = this.viewport;
        const axis: Axis = this.heatMap.axisCollections[orientation === 'Horizontal' ? 0 : 1];
        const band: number = this.getLabelBand(orientation);
        if (orientation === 'Horizontal') {
            return new Rect(viewport.x, axis.opposedPosition ? viewport.y - band : viewport.y + viewport.height, viewport.width, band);
        }
        return new Rect(axis.opposedPosition ? viewport.x + viewport.width : viewport.x - band, viewport.y, band, viewport.height);
    }

    // --------------------------------------------------------- offsets/mapping

    private isXReversed(): boolean {
        return this.heatMap.xAxis.isInversed;
    }

    private isYReversed(): boolean {
        // The first y-axis label is drawn at the bottom unless the axis is inversed.
        return !this.heatMap.yAxis.isInversed;
    }

    /**
     * The distance in pixels from the left edge of the content to the left edge of the viewport.
     *
     * @returns {number} - The horizontal visual offset.
     * @private
     */
    public get offsetX(): number {
        if (!this.isActive) {
            return 0;
        }
        return this.isXReversed() ? this.maxX - this.logicalX : this.logicalX;
    }

    /**
     * The distance in pixels from the top edge of the content to the top edge of the viewport.
     *
     * @returns {number} - The vertical visual offset.
     * @private
     */
    public get offsetY(): number {
        if (!this.isActive) {
            return 0;
        }
        return this.isYReversed() ? this.maxY - this.logicalY : this.logicalY;
    }

    private toLogical(orientation: ScrollOrientation, visual: number, max: number): number {
        const isReversed: boolean = orientation === 'Horizontal' ? this.isXReversed() : this.isYReversed();
        return isReversed ? max - visual : visual;
    }

    /**
     * Converts a horizontal position in the plot area to a position in the scrolled content.
     *
     * @param {number} x - The position relative to the heatmap.
     * @returns {number} - The position in the content.
     * @private
     */
    public toContentX(x: number): number {
        return x + this.offsetX;
    }

    /**
     * Converts a vertical position in the plot area to a position in the scrolled content.
     *
     * @param {number} y - The position relative to the heatmap.
     * @returns {number} - The position in the content.
     * @private
     */
    public toContentY(y: number): number {
        return y + this.offsetY;
    }

    /**
     * Converts a horizontal position in the scrolled content to a position in the heatmap.
     *
     * @param {number} x - The position in the content.
     * @returns {number} - The position relative to the heatmap.
     * @private
     */
    public toVisualX(x: number): number {
        return x - this.offsetX;
    }

    /**
     * Converts a vertical position in the scrolled content to a position in the heatmap.
     *
     * @param {number} y - The position in the content.
     * @returns {number} - The position relative to the heatmap.
     * @private
     */
    public toVisualY(y: number): number {
        return y - this.offsetY;
    }

    /**
     * Whether a point is in the visible part of the plot area. Always true when scrolling is not used.
     *
     * @param {number} x - The horizontal position relative to the heatmap.
     * @param {number} y - The vertical position relative to the heatmap.
     * @returns {boolean} - true when the point is in the viewport.
     * @private
     */
    public isInViewport(x: number, y: number): boolean {
        if (!this.isActive) {
            return true;
        }
        return this.contains(this.viewport, x, y);
    }

    private contains(rect: Rect, x: number, y: number): boolean {
        return !!rect && x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
    }

    /**
     * Maps a point over an axis label to the position the label was drawn at, so that the tooltip of a trimmed label
     * is found after scrolling.
     *
     * @param {number} x - The horizontal position relative to the heatmap.
     * @param {number} y - The vertical position relative to the heatmap.
     * @returns {number[]} - The mapped position.
     * @private
     */
    public mapAxisLabelPoint(x: number, y: number): number[] {
        if (!this.isActive) {
            return [x, y];
        }
        const rect: Rect = this.viewport;
        const inX: boolean = x >= rect.x && x <= rect.x + rect.width;
        const inY: boolean = y >= rect.y && y <= rect.y + rect.height;
        if (inX && !inY) {
            return [x + this.offsetX, y];
        }
        if (inY && !inX) {
            return [x, y + this.offsetY];
        }
        return [x, y];
    }

    /**
     * Whether a cell has to be drawn. In canvas mode only the cells that intersect the viewport are drawn.
     *
     * @param {number} x - The horizontal position of the cell in the content.
     * @param {number} y - The vertical position of the cell in the content.
     * @param {number} width - The width of the cell.
     * @param {number} height - The height of the cell.
     * @returns {boolean} - true when the cell has to be drawn.
     * @private
     */
    public isCellDrawn(x: number, y: number, width: number, height: number): boolean {
        if (!this.isActive || !this.heatMap.enableCanvasRendering) {
            return true;
        }
        const left: number = x - this.offsetX;
        const top: number = y - this.offsetY;
        const rect: Rect = this.viewport;
        return left < rect.x + rect.width && left + width > rect.x && top < rect.y + rect.height && top + height > rect.y;
    }

    // ---------------------------------------------------------- render layers

    /**
     * Starts drawing a scrolled layer. In SVG mode it creates a clipped group, moved by the scroll offset, and returns
     * it as the parent of the layer. In canvas mode it clips and moves the drawing context.
     *
     * @param {string} layer - The layer: Plot, XAxis or YAxis.
     * @param {Element} parent - The element the layer is added to.
     * @returns {Element} - The element to draw the layer into.
     * @private
     */
    public beginLayer(layer: string, parent: Element): Element {
        if (!this.isActive) {
            return parent;
        }
        const heatMap: HeatMap = this.heatMap;
        const clip: Rect = this.getLayerClip(layer as ScrollLayer);
        if (heatMap.enableCanvasRendering) {
            const ctx: CanvasRenderingContext2D = heatMap.canvasRenderer.ctx;
            const translate: number[] = this.getLayerTranslate(layer as ScrollLayer);
            ctx.save();
            ctx.beginPath();
            ctx.rect(clip.x, clip.y, clip.width, clip.height);
            ctx.clip();
            ctx.translate(translate[0], translate[1]);
            this.canvasLayerDepth++;
            return parent;
        }
        const id: string = heatMap.element.id + '_Scroll' + layer;
        const svgNs: string = 'http://www.w3.org/2000/svg';
        const outer: Element = heatMap.renderer.createGroup({ id: id + '_Clip' });
        const defs: Element = document.createElementNS(svgNs, 'defs');
        const clipPath: Element = document.createElementNS(svgNs, 'clipPath');
        clipPath.setAttribute('id', id + '_ClipPath');
        const clipRect: Element = document.createElementNS(svgNs, 'rect');
        clipRect.setAttribute('x', clip.x.toString());
        clipRect.setAttribute('y', clip.y.toString());
        clipRect.setAttribute('width', Math.max(0, clip.width).toString());
        clipRect.setAttribute('height', Math.max(0, clip.height).toString());
        clipPath.appendChild(clipRect);
        defs.appendChild(clipPath);
        outer.appendChild(defs);
        outer.setAttribute('clip-path', 'url(#' + id + '_ClipPath)');
        const content: Element = heatMap.renderer.createGroup({ id: id + '_Content' });
        content.setAttribute('transform', this.getLayerTransform(layer as ScrollLayer));
        outer.appendChild(content);
        parent.appendChild(outer);
        this.layers[layer as string] = content;
        return content;
    }

    /**
     * Ends drawing a layer started with `beginLayer`.
     *
     * @returns {void}
     * @private
     */
    public endLayer(): void {
        if (this.canvasLayerDepth > 0 && this.heatMap.canvasRenderer && this.heatMap.canvasRenderer.ctx) {
            this.heatMap.canvasRenderer.ctx.restore();
            this.canvasLayerDepth--;
        }
    }

    /**
     * Places the HTML cell label templates in a container clipped to the viewport, so they scroll with the cells.
     *
     * @param {HTMLElement} templateGroup - The element that holds the label templates.
     * @returns {void}
     * @private
     */
    public wrapTemplateGroup(templateGroup: HTMLElement): void {
        if (!this.isActive || isNullOrUndefined(templateGroup) || isNullOrUndefined(templateGroup.parentElement)) {
            this.templateGroup = null;
            return;
        }
        const rect: Rect = this.viewport;
        const container: HTMLElement = createElement('div', { id: this.heatMap.element.id + '_LabelTemplate_Viewport' });
        container.style.cssText = 'position:absolute; overflow:hidden; pointer-events:none; z-index:2; left:' + rect.x + 'px; top:' +
            rect.y + 'px; width:' + rect.width + 'px; height:' + rect.height + 'px;';
        templateGroup.parentElement.insertBefore(container, templateGroup);
        container.appendChild(templateGroup);
        templateGroup.style.position = 'absolute';
        templateGroup.style.left = '0px';
        templateGroup.style.top = '0px';
        this.templateGroup = templateGroup;
        this.updateTemplateTransform();
    }

    private updateTemplateTransform(): void {
        if (this.templateGroup && this.viewport) {
            this.templateGroup.style.transform = 'translate(' + (-this.viewport.x - this.offsetX) + 'px,' +
                (-this.viewport.y - this.offsetY) + 'px)';
        }
    }

    private getLayerClip(layer: ScrollLayer): Rect {
        const rect: Rect = this.viewport;
        const size: Size = this.heatMap.availableSize;
        if (layer === 'XAxis') {
            return new Rect(rect.x, 0, rect.width, size.height);
        }
        if (layer === 'YAxis') {
            return new Rect(0, rect.y, size.width, rect.height);
        }
        return rect;
    }

    private getLayerTranslate(layer: ScrollLayer): number[] {
        return [layer === 'YAxis' ? 0 : -this.offsetX, layer === 'XAxis' ? 0 : -this.offsetY];
    }

    // Transform of a layer. While a thumb is resized in SVG mode, the cells are scaled along the resized axis.
    private getLayerTransform(layer: ScrollLayer): string {
        const translate: number[] = this.getLayerTranslate(layer);
        const scaleX: number = this.renderCellWidth > 0 ? this.getEffectiveCellSize('Horizontal') / this.renderCellWidth : 1;
        const scaleY: number = this.renderCellHeight > 0 ? this.getEffectiveCellSize('Vertical') / this.renderCellHeight : 1;
        if (layer !== 'Plot' || (Math.abs(scaleX - 1) < 1e-6 && Math.abs(scaleY - 1) < 1e-6) || !this.viewport) {
            return 'translate(' + translate[0] + ',' + translate[1] + ')';
        }
        const vx: number = this.viewport.x;
        const vy: number = this.viewport.y;
        return 'translate(' + (vx + translate[0]) + ',' + (vy + translate[1]) + ') scale(' + scaleX + ',' + scaleY + ') translate(' +
            (-vx) + ',' + (-vy) + ')';
    }

    // Moves the drawn layers to the current scroll position.
    private applyOffsets(): void {
        if (this.heatMap.enableCanvasRendering) {
            this.redrawPending = true;
            this.requestFrame();
            return;
        }
        const keys: string[] = Object.keys(this.layers);
        for (let i: number = 0; i < keys.length; i++) {
            this.layers[keys[i as number]].setAttribute('transform', this.getLayerTransform(keys[i as number] as ScrollLayer));
        }
        this.updateTemplateTransform();
    }

    /**
     * Clears the references to the drawn layers before the heatmap is drawn again.
     *
     * @returns {void}
     * @private
     */
    public clearLayers(): void {
        this.layers = {};
        this.templateGroup = null;
        this.canvasLayerDepth = 0;
    }

    // ------------------------------------------------------------- scrollbars

    /**
     * Creates, updates or removes the scrollbar elements after the heatmap is drawn, and reports a position or visible
     * range changed by the layout.
     *
     * @returns {void}
     * @private
     */
    public renderScrollbars(): void {
        const heatMap: HeatMap = this.heatMap;
        if (!this.isActive || !heatMap.element) {
            this.removeScrollbar('Horizontal');
            this.removeScrollbar('Vertical');
            this.removeLayer();
            this.setTouchAction();
            return;
        }
        this.addStyles();
        if (this.showHorizontal) {
            this.horizontalElement = this.createScrollbar('Horizontal', this.horizontalElement);
            this.updateScrollbar('Horizontal');
        } else {
            this.removeScrollbar('Horizontal');
        }
        if (this.showVertical) {
            this.verticalElement = this.createScrollbar('Vertical', this.verticalElement);
            this.updateScrollbar('Vertical');
        } else {
            this.removeScrollbar('Vertical');
        }
        if (!this.horizontalElement && !this.verticalElement) {
            this.removeLayer();
        }
        this.setTouchAction();
        if (!this.isScrollRedraw) {
            this.reportLayout();
        }
    }

    // The page keeps scrolling along an axis that does not scroll in the heatmap.
    private setTouchAction(): void {
        const surface: HTMLElement = this.heatMap.svgObject as HTMLElement;
        if (!surface || !surface.style) {
            return;
        }
        const scrollsX: boolean = this.isActive && this.maxX > 0;
        const scrollsY: boolean = this.isActive && this.maxY > 0;
        surface.style.touchAction = scrollsX && scrollsY ? 'none' : scrollsX ? 'pan-y' : scrollsY ? 'pan-x' : '';
    }

    // Raises scrollChanged with source Layout when a layout moved the position or changed the visible range.
    private reportLayout(): void {
        const state: ReportedState = this.getReportedState();
        if (isNullOrUndefined(this.reported)) {
            this.reported = state;
            return;
        }
        if (this.isSameState(state, this.reported)) {
            return;
        }
        const previous: ReportedState = this.reported;
        this.reported = state;
        this.heatMap.trigger('scrollChanged', this.getEventArgs('scrollChanged', previous.x, previous.y, 'Layout'));
    }

    private getReportedState(): ReportedState {
        const columns: number[] = this.getVisibleRange('Horizontal');
        const rows: number[] = this.getVisibleRange('Vertical');
        return { x: this.offsetX, y: this.offsetY, range: [columns[0], columns[1], rows[0], rows[1]] };
    }

    private isSameState(a: ReportedState, b: ReportedState): boolean {
        return Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01 && a.range.join() === b.range.join();
    }

    private addStyles(): void {
        if (document.getElementById(STYLE_ID)) {
            return;
        }
        const element: HTMLElement = createElement('style', { id: STYLE_ID });
        element.textContent = '.e-heatmap-scrollbar:focus { outline: none; }' +
            '.e-heatmap-scrollbar:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }' +
            '.e-heatmap-scrollbar-handle:hover { background: var(--e-heatmap-scrollbar-handle-hover) !important; }' +
            '@media (forced-colors: active) {' +
            ' .e-heatmap-scrollbar { background: Canvas !important; border: 1px solid CanvasText !important; }' +
            ' .e-heatmap-scrollbar:focus-visible { outline-color: Highlight; }' +
            ' .e-heatmap-scrollbar-thumb { background: CanvasText !important; }' +
            ' .e-heatmap-scrollbar-handle { background: Canvas !important; border: 1px solid CanvasText !important; }' +
            ' .e-heatmap-scrollbar-arrow { border-color: transparent !important; border-left-color: CanvasText !important; }' +
            ' .e-heatmap-scrollbar-grip-dot { background: Canvas !important; } }';
        document.head.appendChild(element);
    }

    private getColors(): ScrollbarColors {
        const theme: string = (this.heatMap.theme || '').toLowerCase();
        const isHighContrast: boolean = theme.indexOf('highcontrast') > -1;
        const isDark: boolean = isHighContrast || theme.indexOf('dark') > -1;
        const settings: ScrollSettingsModel = this.settings;
        const colors: ScrollbarThemeStyle = getScrollbarThemeColor(theme);
        const isCustomThumb: boolean = isColor(settings.thumbColor);
        // The hover and pressed thumbs shade the rest color: darker in light themes, lighter in dark themes.
        const isLightShade: boolean = isCustomThumb || !isDark;
        return {
            track: isColor(settings.trackColor) ? settings.trackColor : colors.track,
            thumb: isCustomThumb ? settings.thumbColor : colors.thumb,
            hoverFilter: isLightShade ? 'brightness(0.92)' : 'brightness(1.2)',
            activeFilter: isLightShade ? 'brightness(0.85)' : 'brightness(1.4)',
            focus: isHighContrast ? '#FFD939' : isDark ? '#8AB4F8' : '#0B57D0',
            handle: colors.handle,
            handleHover: colors.handleHover,
            handleBorder: colors.handleBorder,
            arrow: colors.arrow,
            grip: colors.grip,
            trackBorderColor: colors.trackBorder || null
        };
    }

    private getScrollbarId(orientation: ScrollOrientation): string {
        return this.heatMap.element.id + '_' + orientation + 'Scrollbar';
    }

    // The layer that holds the scrollbars. It is the first child of the heatmap element, so the scrollbars come first in
    // the tab order, before the cells and the legend.
    private getLayer(): HTMLElement {
        const element: HTMLElement = this.heatMap.element;
        if (!this.layerElement || this.layerElement.parentElement !== element) {
            this.layerElement = document.getElementById(element.id + '_ScrollbarLayer') ||
                createElement('div', { id: element.id + '_ScrollbarLayer', className: 'e-heatmap-scrollbar-layer' });
            this.layerElement.style.cssText = 'position:absolute; left:0; top:0; width:0; height:0; overflow:visible; ' +
                'pointer-events:none; z-index:2;';
        }
        if (element.firstChild !== this.layerElement) {
            element.insertBefore(this.layerElement, element.firstChild);
        }
        return this.layerElement;
    }

    private removeLayer(): void {
        if (this.layerElement && this.layerElement.parentElement) {
            remove(this.layerElement);
        }
        this.layerElement = null;
    }

    private createScrollbar(orientation: ScrollOrientation, existing: HTMLElement): HTMLElement {
        const layer: HTMLElement = this.getLayer();
        if (existing && existing.parentElement === layer) {
            this.orderScrollbars(layer);
            return existing;
        }
        const id: string = this.getScrollbarId(orientation);
        const track: HTMLElement = createElement('div', {
            id: id,
            className: 'e-heatmap-scrollbar ' + (orientation === 'Horizontal' ? 'e-heatmap-hscrollbar' : 'e-heatmap-vscrollbar'),
            attrs: {
                'role': 'scrollbar',
                'aria-orientation': orientation.toLowerCase(),
                'aria-valuemin': '0',
                'aria-keyshortcuts': orientation === 'Horizontal' ? 'Shift+ArrowLeft Shift+ArrowRight' : 'Shift+ArrowUp Shift+ArrowDown'
            }
        });
        const hidden: { [key: string]: string } = { 'aria-hidden': 'true' };
        track.appendChild(createElement('div', { id: id + '_Thumb', className: 'e-heatmap-scrollbar-thumb', attrs: hidden }));
        for (const edge of ['Start', 'End']) {
            const handle: HTMLElement = createElement('div', {
                id: id + '_' + edge + 'Handle', className: 'e-heatmap-scrollbar-handle', attrs: hidden
            });
            handle.appendChild(createElement('div', { className: 'e-heatmap-scrollbar-arrow', attrs: hidden }));
            track.appendChild(handle);
        }
        const grip: HTMLElement = createElement('div', { id: id + '_Grip', className: 'e-heatmap-scrollbar-grip', attrs: hidden });
        for (let i: number = 0; i < 6; i++) {
            grip.appendChild(createElement('div', { className: 'e-heatmap-scrollbar-grip-dot' }));
        }
        track.appendChild(grip);
        layer.appendChild(track);
        this.orderScrollbars(layer);
        EventHandler.add(track, 'pointerdown', this.onPointerDown, this);
        EventHandler.add(track, 'pointermove', this.onPointerMove, this);
        EventHandler.add(track, 'pointerup', this.onPointerUp, this);
        EventHandler.add(track, 'pointercancel', this.onPointerUp, this);
        EventHandler.add(track, 'lostpointercapture', this.onPointerUp, this);
        EventHandler.add(track, 'pointerenter', this.onTrackEnter, this);
        EventHandler.add(track, 'pointerleave', this.onTrackLeave, this);
        EventHandler.add(track, 'mousedown', this.onTrackMouseDown, this);
        EventHandler.add(track, 'keydown', this.onKeyDown, this);
        EventHandler.add(track, 'keyup', this.onKeyUp, this);
        EventHandler.add(track, 'blur', this.onTrackBlur, this);
        return track;
    }

    // Keeps the horizontal scrollbar before the vertical one in the tab order.
    private orderScrollbars(layer: HTMLElement): void {
        if (this.horizontalElement && this.verticalElement && this.horizontalElement.parentElement === layer &&
            this.verticalElement.parentElement === layer && this.verticalElement.nextSibling === this.horizontalElement) {
            layer.insertBefore(this.horizontalElement, this.verticalElement);
        }
    }

    private removeScrollbar(orientation: ScrollOrientation): void {
        const element: HTMLElement = orientation === 'Horizontal' ? this.horizontalElement : this.verticalElement;
        if (isNullOrUndefined(element)) {
            return;
        }
        const hadFocus: boolean = document.activeElement === element;
        if (this.drag && this.drag.orientation === orientation) {
            this.stopTrackRepeat();
            this.drag = null;
            this.unWireRelease();
            this.endGesture();
        }
        EventHandler.clearEvents(element);
        if (element.parentElement) {
            remove(element);
        }
        if (orientation === 'Horizontal') {
            this.horizontalElement = null;
        } else {
            this.verticalElement = null;
        }
        if (hadFocus) {
            this.restoreFocus();
        }
    }

    // Moves the focus to a stable element when the focused scrollbar is removed.
    private restoreFocus(): void {
        const other: HTMLElement = this.horizontalElement || this.verticalElement;
        const target: HTMLElement = other || this.heatMap.element;
        if (!target) {
            return;
        }
        if (!other && !target.hasAttribute('tabindex')) {
            target.setAttribute('tabindex', '-1');
        }
        target.focus({ preventScroll: true } as FocusOptions);
    }

    private canScroll(orientation: ScrollOrientation): boolean {
        return this.isActive && (orientation === 'Horizontal' ? this.maxX > 0 && this.showHorizontal :
            this.maxY > 0 && this.showVertical);
    }

    // A drawn scrollbar can always be resized, also when its thumb fills the track.
    private canResize(orientation: ScrollOrientation): boolean {
        return this.isActive && !isNullOrUndefined(this.viewport) &&
            (orientation === 'Horizontal' ? this.showHorizontal : this.showVertical) && this.getGeometry(orientation).usable > 0;
    }

    // Visible part of the content as fractions [from, to], in screen order.
    private getFractions(orientation: ScrollOrientation): number[] {
        const isHorizontal: boolean = orientation === 'Horizontal';
        const content: number = isHorizontal ? this.contentWidth : this.contentHeight;
        const viewport: number = isHorizontal ? this.viewport.width : this.viewport.height;
        if (content <= 0) {
            return [0, 1];
        }
        const from: number = (isHorizontal ? this.offsetX : this.offsetY) / content;
        return [from, Math.min(1, from + (viewport / content))];
    }

    /**
     * Gets the thumb geometry. The resize handles are circles centered on the thumb ends, so the thumb travels in the
     * track inset by half the thickness at each end.
     *
     * @param {ScrollOrientation} orientation - The scrollbar.
     * @returns {ThumbGeometry} - The geometry.
     */
    private getGeometry(orientation: ScrollOrientation): ThumbGeometry {
        const isHorizontal: boolean = orientation === 'Horizontal';
        const thickness: number = this.thickness;
        const track: number = Math.max(0, isHorizontal ? this.viewport.width : this.viewport.height);
        const usable: number = Math.max(0, track - thickness);
        const minimum: number = Math.min(usable, Math.max(this.minThumbSize, 2 * thickness));
        const fractions: number[] = this.getFractions(orientation);
        const length: number = Math.min(usable, Math.max(minimum, usable * (fractions[1] - fractions[0])));
        const max: number = isHorizontal ? this.maxX : this.maxY;
        const offset: number = isHorizontal ? this.offsetX : this.offsetY;
        const start: number = (thickness / 2) + (max > 0 ? (offset / max) * (usable - length) : 0);
        return { track: track, usable: usable, length: length, start: start, minimum: minimum };
    }

    private updateScrollbar(orientation: ScrollOrientation): void {
        const track: HTMLElement = orientation === 'Horizontal' ? this.horizontalElement : this.verticalElement;
        if (isNullOrUndefined(track)) {
            return;
        }
        const isHorizontal: boolean = orientation === 'Horizontal';
        const colors: ScrollbarColors = this.getColors();
        const thickness: number = this.thickness;
        const rect: Rect = this.getTrackRect(orientation);
        const geometry: ThumbGeometry = this.getGeometry(orientation);
        track.style.cssText = 'position:absolute; box-sizing:border-box; touch-action:none; direction:ltr; pointer-events:auto; ' +
            'left:' + rect.x + 'px; top:' + rect.y + 'px; width:' + rect.width + 'px; height:' + rect.height + 'px; ' +
            'border-radius:' + (thickness / 2) + 'px; background:' + colors.track + '; ' +
            'border:' + (colors.trackBorderColor ? '1px solid ' + colors.trackBorderColor : 'none') + '; ' +
            'color:' + colors.focus + '; cursor:default;';
        track.style.setProperty('--e-heatmap-scrollbar-handle-hover', colors.handleHover);
        const border: number = colors.trackBorderColor ? 1 : 0;
        const inner: number = thickness - (2 * border);
        // The thumb body spans the two handle centers; the handles round off its ends.
        const thumbStart: number = geometry.start - (thickness / 2);
        const thumbLength: number = geometry.length + thickness;
        const isDragging: boolean = !!this.drag && this.drag.orientation === orientation && this.drag.action !== 'Track';
        const isHovered: boolean = track.getAttribute('data-hover') === 'true';
        const thumb: HTMLElement = track.children[0] as HTMLElement;
        thumb.style.cssText = 'position:absolute; box-sizing:border-box; border-radius:' + (inner / 2) + 'px; ' +
            this.placeAlong(isHorizontal, thumbStart - border, thumbLength, 0, inner) +
            'background:' + colors.thumb + '; cursor:' + (isDragging && this.drag.action === 'Move' ? 'grabbing' : 'grab') + ';' +
            (isDragging ? 'filter:' + colors.activeFilter + ';' : isHovered ? 'filter:' + colors.hoverFilter + ';' : '');
        this.updateHandles(track, orientation, geometry, colors, border);
        const max: number = isHorizontal ? this.maxX : this.maxY;
        const offset: number = isHorizontal ? this.offsetX : this.offsetY;
        track.setAttribute('aria-valuemax', Math.round(max).toString());
        track.setAttribute('aria-valuenow', Math.round(offset).toString());
        track.setAttribute('aria-controls', this.heatMap.element.id + (this.heatMap.enableCanvasRendering ? '_canvas' : '_Container_RectGroup'));
        track.setAttribute('aria-label', this.getLabel(orientation));
        const range: number[] = this.getVisibleRange(orientation);
        const count: number = this.getCellCount(orientation);
        if (count > 0) {
            track.setAttribute('aria-valuetext', this.formatValueText(range[0] + 1, range[1] + 1, count));
        } else {
            track.removeAttribute('aria-valuetext');
        }
        track.setAttribute('tabindex', '0');
    }

    private placeAlong(isHorizontal: boolean, start: number, length: number, across: number, size: number): string {
        return isHorizontal ? 'left:' + start + 'px; width:' + length + 'px; top:' + across + 'px; height:' + size + 'px;' :
            'top:' + start + 'px; height:' + length + 'px; left:' + across + 'px; width:' + size + 'px;';
    }

    // Places the resize handles on the thumb ends and the grip in the middle of the thumb.
    private updateHandles(track: HTMLElement, orientation: ScrollOrientation, geometry: ThumbGeometry, colors: ScrollbarColors,
                          border: number): void {
        const isHorizontal: boolean = orientation === 'Horizontal';
        const thickness: number = this.thickness;
        const inner: number = thickness - (2 * border);
        const arrow: number = Math.max(2, thickness / 4);
        const cursor: string = isHorizontal ? 'ew-resize' : 'ns-resize';
        for (let i: number = 0; i < 2; i++) {
            const isStart: boolean = i === 0;
            const handle: HTMLElement = track.children[i + 1] as HTMLElement;
            const center: number = isStart ? geometry.start : geometry.start + geometry.length;
            const isPressed: boolean = !!this.drag && this.drag.orientation === orientation &&
                this.drag.action === (isStart ? 'Start' : 'End');
            handle.style.cssText = 'position:absolute; box-sizing:border-box; border-radius:50%; ' +
                this.placeAlong(isHorizontal, center - (thickness / 2) - border, thickness, (inner - thickness) / 2, thickness) +
                'background:' + (isPressed ? colors.handleHover : colors.handle) + '; border:1px solid ' + colors.handleBorder + '; ' +
                'box-shadow:0 1px 3px rgba(0,0,0,0.16); cursor:' + cursor + ';';
            // A triangle that points out of the thumb, like the arrows of the chart scrollbar.
            const pointer: HTMLElement = handle.firstElementChild as HTMLElement;
            const side: string = isHorizontal ? (isStart ? 'right' : 'left') : (isStart ? 'bottom' : 'top');
            const across: string[] = isHorizontal ? ['top', 'bottom'] : ['left', 'right'];
            pointer.style.cssText = 'position:absolute; width:0; height:0; pointer-events:none; ' +
                'left:50%; top:50%; transform:translate(-50%,-50%); ' +
                'border-' + across[0] + ':' + arrow + 'px solid transparent; border-' + across[1] + ':' + arrow + 'px solid transparent; ' +
                'border-' + side + ':' + arrow + 'px solid ' + colors.arrow + ';';
        }
        const grip: HTMLElement = track.children[3] as HTMLElement;
        const showGrip: boolean = thickness >= 12 && geometry.length - thickness >= GRIP_SPACE;
        const middle: number = geometry.start + (geometry.length / 2) - border;
        grip.style.cssText = 'position:absolute; pointer-events:none; transform:translate(-50%,-50%); ' +
            (isHorizontal ? 'left:' + middle + 'px; top:' + (inner / 2) + 'px;' : 'top:' + middle + 'px; left:' + (inner / 2) + 'px;') +
            'display:' + (showGrip ? 'grid' : 'none') + '; gap:3px; grid-template-columns:repeat(' + (isHorizontal ? 3 : 2) + ', 2px);';
        for (let i: number = 0; i < grip.children.length; i++) {
            (grip.children[i as number] as HTMLElement).style.cssText = 'width:2px; height:2px; border-radius:50%; background:' +
                colors.grip + ';';
        }
    }

    // Accessible name: the axis title, or the localized "Columns" or "Rows".
    private getLabel(orientation: ScrollOrientation): string {
        const axis: Axis = this.heatMap.axisCollections[orientation === 'Horizontal' ? 0 : 1];
        if (axis && axis.title && axis.title.text) {
            return axis.title.text;
        }
        return this.l10n.getConstant(orientation === 'Horizontal' ? 'ScrollbarColumns' : 'ScrollbarRows');
    }

    private formatValueText(first: number, last: number, count: number): string {
        const format: (value: number) => string = (value: number): string => this.heatMap.intl ?
            this.heatMap.intl.formatNumber(value, { useGrouping: true }) : value.toString();
        return this.l10n.getConstant('ScrollbarValueText').replace('{0}', format(first)).replace('{1}', format(last))
            .replace('{2}', format(count));
    }

    private updateScrollbars(): void {
        this.updateScrollbar('Horizontal');
        this.updateScrollbar('Vertical');
    }

    private getOrientation(element: Element): ScrollOrientation {
        let target: Element = element;
        while (target) {
            if (target === this.horizontalElement) {
                return 'Horizontal';
            }
            if (target === this.verticalElement) {
                return 'Vertical';
            }
            target = target.parentElement;
        }
        return null;
    }

    // ------------------------------------------------------------ pointer

    private onTrackEnter(e: PointerEvent): void {
        const orientation: ScrollOrientation = this.getOrientation(e.target as Element);
        if (orientation) {
            const track: HTMLElement = orientation === 'Horizontal' ? this.horizontalElement : this.verticalElement;
            track.setAttribute('data-hover', 'true');
            this.updateScrollbar(orientation);
        }
    }

    private onTrackLeave(e: PointerEvent): void {
        const orientation: ScrollOrientation = this.getOrientation(e.target as Element);
        if (orientation) {
            const track: HTMLElement = orientation === 'Horizontal' ? this.horizontalElement : this.verticalElement;
            track.removeAttribute('data-hover');
            this.updateScrollbar(orientation);
        }
    }

    // Pressing a scrollbar does not move the keyboard focus, so a focused cell keeps its focus.
    private onTrackMouseDown(e: MouseEvent): void {
        e.preventDefault();
    }

    // Position of a pointer along and across a track, in track coordinates.
    private getTrackPoint(orientation: ScrollOrientation, e: PointerEvent): number[] {
        const track: HTMLElement = orientation === 'Horizontal' ? this.horizontalElement : this.verticalElement;
        const bounds: ClientRect = track.getBoundingClientRect();
        return orientation === 'Horizontal' ? [e.clientX - bounds.left, e.clientY - bounds.top] :
            [e.clientY - bounds.top, e.clientX - bounds.left];
    }

    // What a press at a point of a track does. A press inside a handle circle resizes; the nearer end wins when the circles
    // overlap.
    private getAction(orientation: ScrollOrientation, along: number, across: number): ScrollAction {
        const geometry: ThumbGeometry = this.getGeometry(orientation);
        const radius: number = this.thickness / 2;
        const toStart: number = Math.sqrt(Math.pow(along - geometry.start, 2) + Math.pow(across - radius, 2));
        const toEnd: number = Math.sqrt(Math.pow(along - geometry.start - geometry.length, 2) + Math.pow(across - radius, 2));
        if (toStart <= radius || toEnd <= radius) {
            return toStart <= toEnd ? 'Start' : 'End';
        }
        if (along >= geometry.start && along <= geometry.start + geometry.length) {
            return 'Move';
        }
        return 'Track';
    }

    private onPointerDown(e: PointerEvent): void {
        const orientation: ScrollOrientation = this.getOrientation(e.target as Element);
        if (!orientation || (e.button !== 0 && e.pointerType === 'mouse') || !this.canResize(orientation)) {
            return;
        }
        const point: number[] = this.getTrackPoint(orientation, e);
        const action: ScrollAction = this.getAction(orientation, point[0], point[1]);
        if (action !== 'Start' && action !== 'End' && !this.canScroll(orientation)) {
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        this.endGesture();
        const isHorizontal: boolean = orientation === 'Horizontal';
        const fractions: number[] = this.getFractions(orientation);
        const geometry: ThumbGeometry = this.getGeometry(orientation);
        const visible: number = fractions[1] - fractions[0];
        this.drag = {
            orientation: orientation,
            pointerId: e.pointerId,
            action: action,
            startPointer: isHorizontal ? e.clientX : e.clientY,
            startOffset: isHorizontal ? this.offsetX : this.offsetY,
            startFrom: fractions[0],
            startTo: fractions[1],
            // A thumb drawn at its minimum length cannot be made shorter.
            lowest: Math.min(visible, geometry.usable > 0 ? geometry.minimum / geometry.usable : visible),
            pointer: point[0]
        };
        this.wireRelease();
        const track: HTMLElement = isHorizontal ? this.horizontalElement : this.verticalElement;
        if (track.setPointerCapture) {
            try {
                track.setPointerCapture(e.pointerId);
            } catch (error) {
                // Pointer capture is not available for synthetic pointers.
            }
        }
        if (action === 'Track') {
            this.beginGesture('Track');
            this.pageTowardPointer();
            this.trackTimer = window.setTimeout((): void => {
                this.trackTimer = window.setInterval((): void => {
                    if (!this.pageTowardPointer()) {
                        this.stopTrackRepeat();
                    }
                }, TRACK_REPEAT_INTERVAL);
            }, TRACK_REPEAT_DELAY);
        } else {
            this.beginGesture(action === 'Move' ? 'Drag' : 'Resize');
            if (action !== 'Move' && !this.heatMap.enableCanvasRendering) {
                this.prepareSvgResize(orientation);
            }
        }
        this.hideTooltips();
        this.updateScrollbar(orientation);
    }

    // Pages one viewport, in whole cells, toward the pointer. Returns false when the thumb has reached the pointer.
    private pageTowardPointer(): boolean {
        const drag: DragState = this.drag;
        if (!drag || drag.action !== 'Track' || !this.heatMap || this.heatMap.isDestroyed) {
            return false;
        }
        const geometry: ThumbGeometry = this.getGeometry(drag.orientation);
        let direction: number = 0;
        if (drag.pointer < geometry.start - (this.thickness / 2)) {
            direction = -1;
        } else if (drag.pointer > geometry.start + geometry.length + (this.thickness / 2)) {
            direction = 1;
        }
        if (direction === 0) {
            return false;
        }
        const isHorizontal: boolean = drag.orientation === 'Horizontal';
        const page: number = this.getPage(drag.orientation) * direction;
        return isHorizontal ? this.scrollTo(this.offsetX + page, this.offsetY, 'Track') :
            this.scrollTo(this.offsetX, this.offsetY + page, 'Track');
    }

    // One page: the viewport rounded down to whole cells, at least one cell.
    private getPage(orientation: ScrollOrientation): number {
        const cell: number = this.getEffectiveCellSize(orientation);
        const viewport: number = orientation === 'Horizontal' ? this.viewport.width : this.viewport.height;
        return Math.max(1, Math.floor((viewport + 0.01) / cell)) * cell;
    }

    private stopTrackRepeat(): void {
        if (this.trackTimer !== null) {
            window.clearTimeout(this.trackTimer);
            window.clearInterval(this.trackTimer);
            this.trackTimer = null;
        }
    }

    private onPointerMove(e: PointerEvent): void {
        const drag: DragState = this.drag;
        if (!drag || drag.pointerId !== e.pointerId) {
            return;
        }
        e.preventDefault();
        const orientation: ScrollOrientation = drag.orientation;
        const isHorizontal: boolean = orientation === 'Horizontal';
        const delta: number = (isHorizontal ? e.clientX : e.clientY) - drag.startPointer;
        if (drag.action === 'Track') {
            drag.pointer = this.getTrackPoint(orientation, e)[0];
            return;
        }
        const geometry: ThumbGeometry = this.getGeometry(orientation);
        if (drag.action === 'Move') {
            const space: number = geometry.usable - geometry.length;
            const max: number = isHorizontal ? this.maxX : this.maxY;
            if (space <= 0) {
                return;
            }
            const target: number = drag.startOffset + (delta * max / space);
            this.queueScroll(isHorizontal ? target : this.offsetX, isHorizontal ? this.offsetY : target, 'Drag', orientation);
            return;
        }
        // A handle moves its boundary by the same share of the content as of the usable track.
        const shift: number = geometry.usable > 0 ? delta / geometry.usable : 0;
        this.queueResize(orientation, drag.action === 'Start' ? drag.startFrom + shift : drag.startFrom,
                         drag.action === 'End' ? drag.startTo + shift : drag.startTo, drag.action, drag.lowest, 'Resize');
    }

    // The scrollbar normally captures the pointer and gets its release. The page listeners also end the drag when the
    // capture is not available or is lost.
    private wireRelease(): void {
        this.unWireRelease();
        this.releaseHandler = (e: Event): void => {
            if (e.type !== 'mouseup') {
                this.onPointerUp(e as PointerEvent);
            } else if ((e as MouseEvent).button === 0) {
                this.endDrag();
            }
        };
        document.addEventListener('pointerup', this.releaseHandler, true);
        document.addEventListener('pointercancel', this.releaseHandler, true);
        document.addEventListener('mouseup', this.releaseHandler, true);
    }

    private unWireRelease(): void {
        if (this.releaseHandler) {
            document.removeEventListener('pointerup', this.releaseHandler, true);
            document.removeEventListener('pointercancel', this.releaseHandler, true);
            document.removeEventListener('mouseup', this.releaseHandler, true);
            this.releaseHandler = null;
        }
    }

    private onPointerUp(e: PointerEvent): void {
        if (this.drag && this.drag.pointerId === e.pointerId) {
            this.endDrag();
        }
    }

    private endDrag(): void {
        const drag: DragState = this.drag;
        if (!drag) {
            return;
        }
        this.drag = null;
        this.unWireRelease();
        this.stopTrackRepeat();
        const track: HTMLElement = drag.orientation === 'Horizontal' ? this.horizontalElement : this.verticalElement;
        if (track && track.releasePointerCapture && track.hasPointerCapture && track.hasPointerCapture(drag.pointerId)) {
            track.releasePointerCapture(drag.pointerId);
        }
        this.flushPending();
        this.flushResize();
        if (drag.action === 'Start' || drag.action === 'End') {
            this.finishResize();
        }
        this.endGesture();
        if (track) {
            this.updateScrollbar(drag.orientation);
        }
    }

    // ------------------------------------------------------------ resize

    /**
     * Limits a resize. The boundaries stay in the content, at least one cell and at most all cells are visible, the thumb
     * keeps its minimum length and the cells keep the limits of a resized cell size.
     *
     * @param {ScrollOrientation} orientation - The scrollbar.
     * @param {number} from - The requested start boundary, as a fraction of the content.
     * @param {number} to - The requested end boundary.
     * @param {string} moved - The boundary that moves: Start or End.
     * @param {number} lowest - The smallest visible fraction.
     * @returns {number[]} - The limited boundaries.
     */
    private limitResize(orientation: ScrollOrientation, from: number, to: number, moved: string, lowest: number): number[] {
        const count: number = Math.max(1, this.getCellCount(orientation));
        const viewport: number = orientation === 'Horizontal' ? this.viewport.width : this.viewport.height;
        const largest: number = Math.max(viewport, this.getCellSize(orientation));
        // At least one cell, no cell larger than the larger of the viewport and the configured size, and the minimum thumb.
        const smallest: number = Math.max(lowest, 1 / count, Math.min(1, (viewport / largest) / count));
        if (moved === 'Start') {
            from = Math.min(Math.max(0, from), to - smallest);
        } else {
            to = Math.max(Math.min(1, to), from + smallest);
        }
        return [Math.max(0, from), Math.min(1, to)];
    }

    private queueResize(orientation: ScrollOrientation, from: number, to: number, moved: string, lowest: number,
                        source: ScrollSource): void {
        const limited: number[] = this.limitResize(orientation, from, to, moved, lowest);
        this.pendingResize = { orientation: orientation, from: limited[0], to: limited[1], source: source };
        this.requestFrame();
    }

    private flushResize(): void {
        if (this.pendingResize) {
            const resize: PendingResize = this.pendingResize;
            this.pendingResize = null;
            this.resizeThumb(resize.orientation, resize.from, resize.to, resize.source);
        }
    }

    /**
     * Shows the visible range [from, to] of an axis: the cell size becomes viewport / visible cells and the offset
     * from × content. The other axis does not change. The layout is not recomputed: SVG mode scales the drawn cells and
     * moves the labels until the resize ends, canvas mode draws the visible cells again.
     *
     * @param {ScrollOrientation} orientation - The scrollbar.
     * @param {number} from - The start boundary, as a fraction of the content.
     * @param {number} to - The end boundary.
     * @param {ScrollSource} source - The input that resizes.
     * @returns {boolean} - true when the visible cells changed.
     */
    private resizeThumb(orientation: ScrollOrientation, from: number, to: number, source: ScrollSource): boolean {
        const isHorizontal: boolean = orientation === 'Horizontal';
        const count: number = this.getCellCount(orientation);
        if (!this.canResize(orientation) || count === 0 || to - from <= 0) {
            return false;
        }
        const viewport: number = isHorizontal ? this.viewport.width : this.viewport.height;
        const border: number = this.getBorderOffset();
        const cellSize: number = (viewport - border) / ((to - from) * count);
        const content: number = (count * cellSize) + border;
        const max: number = content - viewport < OVERFLOW_TOLERANCE ? 0 : content - viewport;
        const visual: number = Math.min(max, Math.max(0, from * content));
        const logical: number = this.toLogical(orientation, visual, max);
        if (Math.abs(cellSize - this.getEffectiveCellSize(orientation)) < 1e-6 &&
            Math.abs(logical - (isHorizontal ? this.logicalX : this.logicalY)) < 0.01) {
            return false;
        }
        this.beginGesture(source);
        this.zoom[orientation as string] = { base: this.getCellSize(orientation), size: cellSize };
        if (isHorizontal) {
            this.contentWidth = max === 0 ? viewport : content;
            this.maxX = max;
            this.logicalX = logical;
        } else {
            this.contentHeight = max === 0 ? viewport : content;
            this.maxY = max;
            this.logicalY = logical;
        }
        this.hideTooltips();
        if (this.heatMap.enableCanvasRendering || source !== 'Resize') {
            this.isScrollRedraw = true;
            try {
                this.heatMap.refreshScrollLayout();
            } finally {
                this.isScrollRedraw = false;
            }
        } else {
            this.applyOffsets();
            this.updateResizeLabels(orientation);
        }
        this.updateScrollbars();
        this.reportChange(source);
        return true;
    }

    // Measures the labels of the resized axis and hides the parts that cannot follow a scale: multi-level labels, label
    // borders and cell templates.
    private prepareSvgResize(orientation: ScrollOrientation): void {
        const layer: Element = this.layers[orientation === 'Horizontal' ? 'XAxis' : 'YAxis'];
        this.resizeLabelExtent = 0;
        if (!layer) {
            return;
        }
        const labels: Element[] = this.getAxisLabels(orientation);
        for (const label of labels) {
            const bounds: ClientRect = label.getBoundingClientRect();
            this.resizeLabelExtent = Math.max(this.resizeLabelExtent, orientation === 'Horizontal' ? bounds.width : bounds.height);
        }
        const groups: Element[] = [].slice.call(layer.children);
        for (const group of groups) {
            if (group.id.indexOf('Labels') === -1) {
                group.setAttribute('visibility', 'hidden');
            }
        }
        if (this.templateGroup) {
            this.templateGroup.style.visibility = 'hidden';
        }
    }

    private getAxisLabels(orientation: ScrollOrientation): Element[] {
        const layer: Element = this.layers[orientation === 'Horizontal' ? 'XAxis' : 'YAxis'];
        if (!layer) {
            return [];
        }
        const prefix: string = this.heatMap.element.id + (orientation === 'Horizontal' ? '_XAxis_Label' : '_YAxis_Label');
        return [].slice.call(layer.querySelectorAll('text')).filter((text: Element) => text.id.indexOf(prefix) === 0 &&
            !isNaN(parseInt(text.id.slice(prefix.length), 10)));
    }

    // Moves the labels of the resized axis to the scaled cells, and shows only every n-th label so that they do not overlap.
    private updateResizeLabels(orientation: ScrollOrientation): void {
        const isHorizontal: boolean = orientation === 'Horizontal';
        const prefix: string = this.heatMap.element.id + (isHorizontal ? '_XAxis_Label' : '_YAxis_Label');
        const rendered: number = isHorizontal ? this.renderCellWidth : this.renderCellHeight;
        const current: number = this.getEffectiveCellSize(orientation);
        const scale: number = rendered > 0 ? current / rendered : 1;
        const step: number = Math.max(1, Math.ceil((this.resizeLabelExtent + 2) / Math.max(1e-6, current)));
        const origin: number = isHorizontal ? this.viewport.x : this.viewport.y;
        const count: number = this.getCellCount(orientation);
        const isReversed: boolean = isHorizontal ? this.isXReversed() : this.isYReversed();
        const renderedContent: number = (count * rendered) + this.getBorderOffset();
        for (const label of this.getAxisLabels(orientation)) {
            const index: number = parseInt(label.id.slice(prefix.length), 10);
            const center: number = origin + (isReversed ? renderedContent - ((index + 0.5) * rendered) : (index + 0.5) * rendered);
            const shift: number = (center - origin) * (scale - 1);
            if (!label.hasAttribute('data-transform')) {
                label.setAttribute('data-transform', label.getAttribute('transform') || '');
            }
            label.setAttribute('transform', (isHorizontal ? 'translate(' + shift + ',0) ' : 'translate(0,' + shift + ') ') +
                label.getAttribute('data-transform'));
            label.setAttribute('visibility', index % step === 0 ? 'visible' : 'hidden');
        }
    }

    // Draws the cells once at the new size when a resize ends.
    private finishResize(): void {
        this.flushResize();
        if (!this.heatMap || this.heatMap.isDestroyed) {
            return;
        }
        this.heatMap.refreshScrollLayout();
    }

    // ------------------------------------------------------------ keyboard

    private onKeyDown(e: KeyboardEvent): void {
        const orientation: ScrollOrientation = this.getOrientation(e.target as Element);
        if (!orientation || !this.canResize(orientation)) {
            return;
        }
        const isHorizontal: boolean = orientation === 'Horizontal';
        const key: string = e.key;
        const along: string[] = isHorizontal ? ['ArrowLeft', 'ArrowRight', 'Left', 'Right'] : ['ArrowUp', 'ArrowDown', 'Up', 'Down'];
        const backKeys: string[] = isHorizontal ? ['ArrowLeft', 'Left'] : ['ArrowUp', 'Up'];
        const isArrow: boolean = along.indexOf(key) > -1;
        const isOther: boolean = ['PageUp', 'PageDown', 'Home', 'End'].indexOf(key) > -1;
        if ((!isArrow && !isOther) || e.ctrlKey || e.altKey || e.metaKey || (e.shiftKey && !isArrow)) {
            return;
        }
        // A key handled by this scrollbar never scrolls the page, also at a boundary.
        e.preventDefault();
        const isBack: boolean = backKeys.indexOf(key) > -1;
        if (e.shiftKey) {
            this.resizeByKey(orientation, !isBack);
            this.scheduleGestureEnd();
            return;
        }
        if (!this.canScroll(orientation)) {
            return;
        }
        const offset: number = isHorizontal ? this.offsetX : this.offsetY;
        const max: number = isHorizontal ? this.maxX : this.maxY;
        const cell: number = this.getEffectiveCellSize(orientation);
        let target: number;
        switch (key) {
        case 'PageUp':
            target = offset - this.getPage(orientation);
            break;
        case 'PageDown':
            target = offset + this.getPage(orientation);
            break;
        case 'Home':
            target = 0;
            break;
        case 'End':
            target = max;
            break;
        default:
            // Arrows move to the next cell edge.
            target = isBack ? (Math.ceil((offset / cell) - 0.001) - 1) * cell : (Math.floor((offset / cell) + 0.001) + 1) * cell;
            break;
        }
        const changed: boolean = isHorizontal ? this.scrollTo(target, this.offsetY, 'Keyboard') :
            this.scrollTo(this.offsetX, target, 'Keyboard');
        if (changed) {
            this.scheduleGestureEnd();
        }
    }

    // Shift+Arrow moves the right or bottom boundary of the visible range out or in by one cell. At the end of the content,
    // lengthening extends the range backwards instead.
    private resizeByKey(orientation: ScrollOrientation, isOut: boolean): void {
        const fractions: number[] = this.getFractions(orientation);
        const count: number = Math.max(1, this.getCellCount(orientation));
        const visible: number = fractions[1] - fractions[0];
        const cells: number = visible * count;
        const step: number = 1 / count;
        const geometry: ThumbGeometry = this.getGeometry(orientation);
        const lowest: number = Math.min(visible, geometry.usable > 0 ? geometry.minimum / geometry.usable : visible);
        if (isOut) {
            if (fractions[1] >= 1 - 1e-6) {
                const limited: number[] = this.limitResize(orientation, Math.max(0, 1 - ((cells + 1) * step)), 1, 'Start', lowest);
                this.resizeThumb(orientation, limited[0], limited[1], 'Keyboard');
            } else {
                const limited: number[] = this.limitResize(orientation, fractions[0], fractions[0] + ((cells + 1) * step), 'End', lowest);
                this.resizeThumb(orientation, limited[0], limited[1], 'Keyboard');
            }
        } else {
            const limited: number[] = this.limitResize(orientation, fractions[0], fractions[0] + ((cells - 1) * step), 'End', lowest);
            this.resizeThumb(orientation, limited[0], limited[1], 'Keyboard');
        }
    }

    private onKeyUp(): void {
        if (this.gesture && this.gesture.source === 'Keyboard') {
            this.scheduleGestureEnd();
        }
    }

    private onTrackBlur(): void {
        if (this.gesture && this.gesture.source === 'Keyboard') {
            this.endGesture();
        }
    }

    // ---------------------------------------------------------- wheel / touch

    // Adds or removes the listeners, depending on whether scrolling is enabled for at least one axis.
    private updateEvents(): void {
        if (this.isEnabled()) {
            this.wireEvents();
        } else {
            this.endGesture();
            this.unWireEvents();
        }
    }

    /**
     * Adds the wheel, touch and focus listeners of the heatmap element. They are added only while scrolling is enabled.
     *
     * @returns {void}
     * @private
     */
    public wireEvents(): void {
        const element: HTMLElement = this.heatMap.element;
        if (this.isWired || !element || !this.isEnabled()) {
            return;
        }
        this.isWired = true;
        this.wheelHandler = this.onWheel.bind(this);
        this.touchStartHandler = this.onTouchStart.bind(this);
        this.touchMoveHandler = this.onTouchMove.bind(this);
        this.touchEndHandler = this.onTouchEnd.bind(this);
        this.elementScrollHandler = this.onElementScroll.bind(this);
        this.focusInHandler = this.onFocusIn.bind(this);
        this.pointerFocusHandler = (): void => {
            this.pointerFocus = true;
        };
        this.pointerTrackHandler = (e: MouseEvent): void => {
            this.lastPointer = { clientX: e.clientX, clientY: e.clientY };
        };
        element.addEventListener('wheel', this.wheelHandler, { passive: false } as AddEventListenerOptions);
        element.addEventListener('touchstart', this.touchStartHandler, { capture: true, passive: true } as AddEventListenerOptions);
        element.addEventListener('scroll', this.elementScrollHandler);
        element.addEventListener('focusin', this.focusInHandler);
        element.addEventListener('mousedown', this.pointerFocusHandler, true);
        element.addEventListener('touchstart', this.pointerFocusHandler, { capture: true, passive: true } as AddEventListenerOptions);
        element.addEventListener('mousemove', this.pointerTrackHandler, true);
    }

    /**
     * Removes the listeners added by `wireEvents`.
     *
     * @returns {void}
     * @private
     */
    public unWireEvents(): void {
        const element: HTMLElement = this.heatMap ? this.heatMap.element : null;
        if (!element || !this.isWired) {
            return;
        }
        element.removeEventListener('wheel', this.wheelHandler);
        element.removeEventListener('touchstart', this.touchStartHandler, true);
        this.releaseTouchTarget();
        this.touch = null;
        element.removeEventListener('scroll', this.elementScrollHandler);
        element.removeEventListener('focusin', this.focusInHandler);
        element.removeEventListener('mousedown', this.pointerFocusHandler, true);
        element.removeEventListener('touchstart', this.pointerFocusHandler, true);
        element.removeEventListener('mousemove', this.pointerTrackHandler, true);
        this.wheelHandler = this.touchStartHandler = this.touchMoveHandler = this.touchEndHandler = null;
        this.elementScrollHandler = null;
        this.focusInHandler = null;
        this.pointerFocusHandler = null;
        this.pointerTrackHandler = null;
        this.isWired = false;
    }

    // Gets a client position relative to the heatmap drawing surface.
    private getLocalPoint(clientX: number, clientY: number): number[] {
        const heatMap: HeatMap = this.heatMap;
        const surface: Element = heatMap.svgObject && heatMap.svgObject.parentElement ? heatMap.svgObject : heatMap.element;
        const bounds: ClientRect = surface.getBoundingClientRect();
        return [clientX - bounds.left, clientY - bounds.top];
    }

    private onWheel(e: WheelEvent): void {
        if (!this.isActive || (this.maxX <= 0 && this.maxY <= 0) || e.ctrlKey || this.heatMap.multiSelection) {
            return;
        }
        this.lastPointer = { clientX: e.clientX, clientY: e.clientY };
        const orientation: ScrollOrientation = this.getOrientation(e.target as Element);
        const point: number[] = this.getLocalPoint(e.clientX, e.clientY);
        const overXLabels: boolean = this.contains(this.getLabelBandRect('Horizontal'), point[0], point[1]);
        const overYLabels: boolean = this.contains(this.getLabelBandRect('Vertical'), point[0], point[1]);
        if (!orientation && !overXLabels && !overYLabels && !this.isInViewport(point[0], point[1])) {
            // The title, axis titles, legend and margins do not scroll the cells.
            return;
        }
        const scaleX: number = e.deltaMode === 1 ? this.getEffectiveCellSize('Horizontal') : e.deltaMode === 2 ?
            this.getPage('Horizontal') : 1;
        const scaleY: number = e.deltaMode === 1 ? this.getEffectiveCellSize('Vertical') : e.deltaMode === 2 ?
            this.getPage('Vertical') : 1;
        let deltaX: number = e.deltaX * scaleX;
        let deltaY: number = e.deltaY * scaleY;
        if (deltaX === 0 && (e.shiftKey || ((orientation === 'Horizontal' || overXLabels) && this.maxX > 0))) {
            // Shift+wheel, or a vertical wheel over the x-axis labels or the horizontal scrollbar, scrolls horizontally.
            deltaX = e.deltaY * scaleX;
            deltaY = 0;
        }
        if (this.maxX <= 0) {
            deltaX = 0;
        }
        if (this.maxY <= 0) {
            deltaY = 0;
        }
        const baseX: number = this.pending ? this.pending.x : this.offsetX;
        const baseY: number = this.pending ? this.pending.y : this.offsetY;
        const targetX: number = this.clamp(baseX + deltaX, this.maxX);
        const targetY: number = this.clamp(baseY + deltaY, this.maxY);
        if (Math.abs(targetX - baseX) < 0.01 && Math.abs(targetY - baseY) < 0.01) {
            // At the boundary the event is not consumed, so the page or a parent element can scroll.
            return;
        }
        e.preventDefault();
        this.beginGesture('Wheel');
        this.queueScroll(targetX, targetY, 'Wheel');
        this.scheduleGestureEnd();
    }

    // Follows a touch on the element it started on. The browser keeps sending the events of a touch to that element, also
    // after a canvas redraw has replaced it, and then they no longer reach the heatmap element.
    private trackTouchTarget(target: EventTarget): void {
        this.touchTarget = target;
        target.addEventListener('touchmove', this.touchMoveHandler, { capture: true, passive: false } as AddEventListenerOptions);
        target.addEventListener('touchend', this.touchEndHandler, true);
        target.addEventListener('touchcancel', this.touchEndHandler, true);
    }

    private releaseTouchTarget(): void {
        if (this.touchTarget) {
            this.touchTarget.removeEventListener('touchmove', this.touchMoveHandler, true);
            this.touchTarget.removeEventListener('touchend', this.touchEndHandler, true);
            this.touchTarget.removeEventListener('touchcancel', this.touchEndHandler, true);
            this.touchTarget = null;
        }
    }

    private onTouchStart(e: TouchEvent): void {
        // Another finger ends a pan that is in progress.
        this.onTouchEnd();
        if (!this.isActive || (this.maxX <= 0 && this.maxY <= 0) || e.touches.length !== 1 || this.getOrientation(e.target as Element)) {
            return;
        }
        const touch: Touch = e.touches[0];
        const point: number[] = this.getLocalPoint(touch.clientX, touch.clientY);
        if (this.isInViewport(point[0], point[1])) {
            this.touch = { startX: touch.clientX, startY: touch.clientY, lastX: touch.clientX, lastY: touch.clientY, panning: false };
            this.trackTouchTarget(e.target);
        }
    }

    private onTouchMove(e: TouchEvent): void {
        const state: TouchState = this.touch;
        if (!state || e.touches.length !== 1) {
            return;
        }
        const touch: Touch = e.touches[0];
        if (!state.panning) {
            if (Math.sqrt(Math.pow(touch.clientX - state.startX, 2) + Math.pow(touch.clientY - state.startY, 2)) < PAN_THRESHOLD) {
                return;
            }
            state.panning = true;
            this.cancelCellInteraction();
            this.beginGesture('Touch');
        }
        const deltaX: number = this.maxX > 0 ? state.lastX - touch.clientX : 0;
        const deltaY: number = this.maxY > 0 ? state.lastY - touch.clientY : 0;
        state.lastX = touch.clientX;
        state.lastY = touch.clientY;
        const baseX: number = this.pending ? this.pending.x : this.offsetX;
        const baseY: number = this.pending ? this.pending.y : this.offsetY;
        const targetX: number = this.clamp(baseX + deltaX, this.maxX);
        const targetY: number = this.clamp(baseY + deltaY, this.maxY);
        if (Math.abs(targetX - baseX) < 0.01 && Math.abs(targetY - baseY) < 0.01) {
            return;
        }
        if (e.cancelable) {
            e.preventDefault();
        }
        this.queueScroll(targetX, targetY, 'Touch');
    }

    private onTouchEnd(): void {
        const state: TouchState = this.touch;
        this.touch = null;
        this.releaseTouchTarget();
        if (state && state.panning) {
            this.flushPending();
            this.endGesture();
            this.cancelCellInteraction();
        }
    }

    /**
     * Whether a touch pan over the cells is in progress. Cell selection and tooltip are suppressed while panning.
     *
     * @returns {boolean} - true while panning.
     * @private
     */
    public isPanning(): boolean {
        return !isNullOrUndefined(this.touch) && this.touch.panning;
    }

    // Stops a cell selection or tooltip that a touch started before it turned into a pan.
    private cancelCellInteraction(): void {
        const heatMap: HeatMap = this.heatMap;
        heatMap.multiSelection = false;
        heatMap.isCellTapHold = false;
        removeElement(heatMap.element.id + '_selectedCells');
        this.hideTooltips();
    }

    // The heatmap element hides its overflow, but the browser can still scroll it to show a focused cell.
    private onElementScroll(): void {
        const element: HTMLElement = this.heatMap.element;
        if (element.scrollLeft !== 0 || element.scrollTop !== 0) {
            element.scrollLeft = 0;
            element.scrollTop = 0;
        }
    }

    // Scrolls a cell that receives the keyboard focus into view, by the smallest amount.
    private onFocusIn(e: FocusEvent): void {
        const fromPointer: boolean = this.pointerFocus;
        this.pointerFocus = false;
        const target: Element = e.target as Element;
        if (fromPointer || !this.isActive || !target || !target.id) {
            return;
        }
        const prefix: string = this.heatMap.element.id + '_HeatMapRect_';
        if (target.id.indexOf(prefix) !== 0) {
            return;
        }
        this.onElementScroll();
        const index: number = parseInt(target.id.slice(prefix.length), 10);
        const collection: { x: number, y: number, width: number, height: number }[][] = this.heatMap.heatMapSeries.rectPositionCollection;
        const xLength: number = this.heatMap.xLength;
        if (isNaN(index) || !collection || !xLength) {
            return;
        }
        const row: { x: number, y: number, width: number, height: number }[] = collection[Math.floor(index / xLength)];
        const cell: { x: number, y: number, width: number, height: number } = row ? row[index % xLength] : null;
        if (!cell) {
            return;
        }
        const viewport: Rect = this.viewport;
        let targetX: number = this.offsetX;
        let targetY: number = this.offsetY;
        if (cell.x - targetX < viewport.x || cell.width > viewport.width) {
            targetX = cell.x - viewport.x;
        } else if (cell.x + cell.width - targetX > viewport.x + viewport.width) {
            targetX = cell.x + cell.width - viewport.x - viewport.width;
        }
        if (cell.y - targetY < viewport.y || cell.height > viewport.height) {
            targetY = cell.y - viewport.y;
        } else if (cell.y + cell.height - targetY > viewport.y + viewport.height) {
            targetY = cell.y + cell.height - viewport.y - viewport.height;
        }
        this.endGesture();
        if (this.scrollTo(targetX, targetY, 'Focus')) {
            this.endGesture();
        }
    }

    // ------------------------------------------------------- scroll/gestures

    private clamp(value: number, max: number): number {
        return Math.min(Math.max(0, value), max);
    }

    private queueScroll(x: number, y: number, source: ScrollSource, orientation?: ScrollOrientation): void {
        let targetX: number = x;
        let targetY: number = y;
        if (orientation === 'Horizontal') {
            targetY = this.pending ? this.pending.y : this.offsetY;
        } else if (orientation === 'Vertical') {
            targetX = this.pending ? this.pending.x : this.offsetX;
        }
        this.pending = { x: this.clamp(targetX, this.maxX), y: this.clamp(targetY, this.maxY), source: source };
        this.requestFrame();
    }

    private flushPending(): void {
        if (this.pending) {
            const pending: PendingScroll = this.pending;
            this.pending = null;
            this.scrollTo(pending.x, pending.y, pending.source);
        }
    }

    private requestFrame(): void {
        if (this.frameId !== null || this.inFrame) {
            return;
        }
        this.frameId = window.requestAnimationFrame(this.onFrame.bind(this));
    }

    private onFrame(): void {
        this.frameId = null;
        if (!this.heatMap || this.heatMap.isDestroyed) {
            return;
        }
        this.inFrame = true;
        try {
            this.flushPending();
            this.flushResize();
            if (this.redrawPending) {
                this.redrawPending = false;
                this.isScrollRedraw = true;
                try {
                    this.heatMap.refreshScrollView();
                } finally {
                    this.isScrollRedraw = false;
                }
            }
        } finally {
            this.inFrame = false;
        }
    }

    /**
     * Scrolls to a visual position. The position is clamped to the scrollable range.
     *
     * @param {number} visualX - The distance from the left edge of the content to the viewport.
     * @param {number} visualY - The distance from the top edge of the content to the viewport.
     * @param {ScrollSource} source - The input that scrolls.
     * @returns {boolean} - true when the position changed.
     */
    private scrollTo(visualX: number, visualY: number, source: ScrollSource): boolean {
        if (!this.isActive) {
            return false;
        }
        const x: number = this.maxX > 0 ? this.clamp(visualX, this.maxX) : this.offsetX;
        const y: number = this.maxY > 0 ? this.clamp(visualY, this.maxY) : this.offsetY;
        const logicalX: number = this.toLogical('Horizontal', x, this.maxX);
        const logicalY: number = this.toLogical('Vertical', y, this.maxY);
        if (Math.abs(logicalX - this.logicalX) < 0.01 && Math.abs(logicalY - this.logicalY) < 0.01) {
            return false;
        }
        this.beginGesture(source);
        this.logicalX = logicalX;
        this.logicalY = logicalY;
        this.hideTooltips();
        this.applyOffsets();
        this.updateScrollbars();
        this.reportChange(source);
        return true;
    }

    private hideTooltips(): void {
        const heatMap: HeatMap = this.heatMap;
        if (heatMap.tooltipModule && heatMap.showTooltip) {
            heatMap.tooltipModule.showHideTooltip(false);
        }
        heatMap.tempTooltipRectId = '';
        removeElement(heatMap.element.id + '_axis_Tooltip');
        removeElement(heatMap.element.id + '_canvas_Tooltip');
    }

    // Starts a gesture. Input from a different source ends the current gesture first. scrollStart is raised later, when
    // the gesture first changes the position.
    private beginGesture(source: ScrollSource): void {
        if (this.gesture && this.gesture.source === source) {
            return;
        }
        if (this.gesture) {
            this.endGesture();
        }
        this.gesture = { source: source, started: false, startX: this.offsetX, startY: this.offsetY, lastX: this.offsetX,
            lastY: this.offsetY };
    }

    // Raises scrollStart for the first change of a gesture, then scrollChanged.
    private reportChange(source: ScrollSource): void {
        if (!this.gesture) {
            this.beginGesture(source);
        }
        const gesture: GestureState = this.gesture;
        if (!gesture.started) {
            gesture.started = true;
            this.heatMap.trigger('scrollStart', this.getEventArgs('scrollStart', gesture.startX, gesture.startY, source,
                                                                  gesture.startX, gesture.startY));
        }
        const previousX: number = gesture.lastX;
        const previousY: number = gesture.lastY;
        this.reported = this.getReportedState();
        gesture.lastX = this.reported.x;
        gesture.lastY = this.reported.y;
        this.heatMap.trigger('scrollChanged', this.getEventArgs('scrollChanged', previousX, previousY, source));
    }

    private scheduleGestureEnd(): void {
        if (this.gestureTimer !== null) {
            window.clearTimeout(this.gestureTimer);
        }
        this.gestureTimer = window.setTimeout((): void => {
            this.gestureTimer = null;
            if (this.heatMap && !this.heatMap.isDestroyed) {
                this.flushPending();
                const source: ScrollSource = this.gesture ? this.gesture.source : null;
                this.endGesture();
                if (source === 'Wheel') {
                    this.showTooltipAtPointer();
                }
            }
        }, GESTURE_END_DELAY);
    }

    private endGesture(): void {
        if (this.gestureTimer !== null) {
            window.clearTimeout(this.gestureTimer);
            this.gestureTimer = null;
        }
        const gesture: GestureState = this.gesture;
        this.gesture = null;
        if (!gesture || !gesture.started || !this.heatMap) {
            return;
        }
        this.heatMap.trigger('scrollEnd', this.getEventArgs('scrollEnd', gesture.startX, gesture.startY, gesture.source));
    }

    // Shows the tooltip of the cell under the pointer when a wheel gesture ends over the cells.
    private showTooltipAtPointer(): void {
        const heatMap: HeatMap = this.heatMap;
        const pointer: { clientX: number, clientY: number } = this.lastPointer;
        if (!pointer || !heatMap.showTooltip || !heatMap.svgObject) {
            return;
        }
        const point: number[] = this.getLocalPoint(pointer.clientX, pointer.clientY);
        if (!this.isInViewport(point[0], point[1])) {
            return;
        }
        const type: string = typeof PointerEvent !== 'undefined' && 'onpointermove' in window ? 'pointermove' : 'mousemove';
        const init: MouseEventInit = { bubbles: true, cancelable: true, clientX: pointer.clientX, clientY: pointer.clientY };
        const event: Event = type === 'pointermove' ? new PointerEvent(type, init) : new MouseEvent(type, init);
        heatMap.svgObject.dispatchEvent(event);
    }

    private getVisibleRange(orientation: ScrollOrientation): number[] {
        const count: number = this.getCellCount(orientation);
        if (count === 0 || !this.viewport || !this.isActive) {
            return count === 0 ? [-1, -1] : [0, count - 1];
        }
        const isHorizontal: boolean = orientation === 'Horizontal';
        const content: number = (isHorizontal ? this.contentWidth : this.contentHeight) - this.getBorderOffset();
        const size: number = content / count;
        const start: number = isHorizontal ? this.logicalX : this.logicalY;
        const extent: number = isHorizontal ? this.viewport.width : this.viewport.height;
        if (size <= 0) {
            return [0, count - 1];
        }
        const first: number = Math.min(count - 1, Math.max(0, Math.floor((start + 0.01) / size)));
        const last: number = Math.min(count - 1, Math.max(first, Math.ceil((start + extent - 0.01) / size) - 1));
        return [first, last];
    }

    private getEventArgs(name: string, previousX: number, previousY: number, source: ScrollSource, x?: number,
                         y?: number): IScrollEventArgs {
        const columns: number[] = this.getVisibleRange('Horizontal');
        const rows: number[] = this.getVisibleRange('Vertical');
        return {
            name: name,
            cancel: false,
            heatmap: this.heatMap,
            x: isNullOrUndefined(x) ? this.offsetX : x,
            y: isNullOrUndefined(y) ? this.offsetY : y,
            previousX: previousX,
            previousY: previousY,
            firstVisibleColumn: columns[0],
            lastVisibleColumn: columns[1],
            firstVisibleRow: rows[0],
            lastVisibleRow: rows[1],
            source: source
        };
    }

    // ----------------------------------------------------------- export/print

    /**
     * Gets the shapes of the drawn scrollbars at their current position, in heatmap coordinates: the track, the thumb in
     * its rest color, the resize handles with their arrows and the grip. A scrollbar that is not drawn has no shapes.
     *
     * @returns {ScrollbarShape[]} - The shapes, in drawing order.
     */
    private getScrollbarShapes(): ScrollbarShape[] {
        const shapes: ScrollbarShape[] = [];
        if (!this.isActive || !this.heatMap) {
            return shapes;
        }
        const colors: ScrollbarColors = this.getColors();
        const thickness: number = this.thickness;
        const orientations: ScrollOrientation[] = ['Horizontal', 'Vertical'];
        for (const orientation of orientations) {
            const track: HTMLElement = orientation === 'Horizontal' ? this.horizontalElement : this.verticalElement;
            if (!track || !track.parentElement || track.style.display === 'none') {
                continue;
            }
            const isHorizontal: boolean = orientation === 'Horizontal';
            const rect: Rect = this.getTrackRect(orientation);
            const geometry: ThumbGeometry = this.getGeometry(orientation);
            shapes.push({
                kind: 'Rect', x: rect.x, y: rect.y, width: rect.width, height: rect.height, radius: thickness / 2,
                fill: colors.track, stroke: colors.trackBorderColor
            });
            const origin: number = isHorizontal ? rect.x : rect.y;
            const across: number = (isHorizontal ? rect.y : rect.x) + (thickness / 2);
            const thumbStart: number = origin + geometry.start - (thickness / 2);
            const thumbLength: number = geometry.length + thickness;
            shapes.push({
                kind: 'Rect', x: isHorizontal ? thumbStart : rect.x, y: isHorizontal ? rect.y : thumbStart,
                width: isHorizontal ? thumbLength : thickness, height: isHorizontal ? thickness : thumbLength, radius: thickness / 2,
                fill: colors.thumb
            });
            const arrow: number = Math.max(2, thickness / 4);
            for (let i: number = 0; i < 2; i++) {
                const isStart: boolean = i === 0;
                const along: number = origin + (isStart ? geometry.start : geometry.start + geometry.length);
                const cx: number = isHorizontal ? along : across;
                const cy: number = isHorizontal ? across : along;
                shapes.push({ kind: 'Circle', x: cx, y: cy, radius: Math.max(0, (thickness / 2) - 0.5), fill: colors.handle,
                    stroke: colors.handleBorder });
                const tip: number = isStart ? -1 : 1;
                shapes.push({
                    kind: 'Path', fill: colors.arrow,
                    points: isHorizontal ?
                        [[cx + (tip * arrow / 2), cy], [cx - (tip * arrow / 2), cy - arrow], [cx - (tip * arrow / 2), cy + arrow]] :
                        [[cx, cy + (tip * arrow / 2)], [cx - arrow, cy - (tip * arrow / 2)], [cx + arrow, cy - (tip * arrow / 2)]]
                });
            }
            if (thickness >= 12 && geometry.length - thickness >= GRIP_SPACE) {
                const center: number = origin + geometry.start + (geometry.length / 2);
                for (let i: number = 0; i < 6; i++) {
                    const along: number = center + (((i % 3) - 1) * 5);
                    const side: number = across + (i < 3 ? -2.5 : 2.5);
                    shapes.push({
                        kind: 'Circle', x: isHorizontal ? along : side, y: isHorizontal ? side : along, radius: 1, fill: colors.grip
                    });
                }
            }
        }
        return shapes;
    }

    /**
     * Adds the drawn scrollbars to a copy of the heatmap svg that is exported or printed, at the position, size and
     * colors they have in the page. Nothing is added when no scrollbar is drawn.
     *
     * @param {Element} svg - The copy of the heatmap svg.
     * @returns {void}
     * @private
     */
    public appendScrollbarsToSvg(svg: Element): void {
        const shapes: ScrollbarShape[] = this.getScrollbarShapes();
        if (shapes.length === 0 || isNullOrUndefined(svg)) {
            return;
        }
        const svgNs: string = 'http://www.w3.org/2000/svg';
        const group: Element = document.createElementNS(svgNs, 'g');
        group.setAttribute('id', this.heatMap.element.id + '_ScrollbarExport');
        for (const shape of shapes) {
            let element: Element;
            if (shape.kind === 'Rect') {
                element = document.createElementNS(svgNs, 'rect');
                element.setAttribute('x', shape.x.toString());
                element.setAttribute('y', shape.y.toString());
                element.setAttribute('width', Math.max(0, shape.width).toString());
                element.setAttribute('height', Math.max(0, shape.height).toString());
                element.setAttribute('rx', shape.radius.toString());
                element.setAttribute('ry', shape.radius.toString());
            } else if (shape.kind === 'Circle') {
                element = document.createElementNS(svgNs, 'circle');
                element.setAttribute('cx', shape.x.toString());
                element.setAttribute('cy', shape.y.toString());
                element.setAttribute('r', shape.radius.toString());
            } else {
                element = document.createElementNS(svgNs, 'path');
                element.setAttribute('d', 'M ' + shape.points.map((point: number[]) => point[0] + ' ' + point[1]).join(' L ') + ' Z');
            }
            element.setAttribute('fill', shape.fill);
            if (shape.stroke) {
                element.setAttribute('stroke', shape.stroke);
                element.setAttribute('stroke-width', '1');
            }
            group.appendChild(element);
        }
        svg.appendChild(group);
    }

    /**
     * Gets the canvas to export or print in canvas mode: a copy of the heatmap canvas with the drawn scrollbars, or the
     * heatmap canvas itself when no scrollbar is drawn.
     *
     * @param {HTMLCanvasElement} canvas - The heatmap canvas.
     * @returns {HTMLCanvasElement} - The canvas to export.
     * @private
     */
    public getExportCanvas(canvas: HTMLCanvasElement): HTMLCanvasElement {
        const shapes: ScrollbarShape[] = this.getScrollbarShapes();
        if (shapes.length === 0 || isNullOrUndefined(canvas)) {
            return canvas;
        }
        const copy: HTMLCanvasElement = createElement('canvas', {
            id: this.heatMap.element.id + '_ScrollbarExportCanvas',
            attrs: { 'width': canvas.width.toString(), 'height': canvas.height.toString() }
        }) as HTMLCanvasElement;
        const ctx: CanvasRenderingContext2D = copy.getContext('2d');
        ctx.drawImage(canvas, 0, 0);
        // The canvas can be larger than the heatmap on high density screens.
        const scale: number = canvas.width / Math.max(1, this.heatMap.availableSize.width);
        ctx.save();
        ctx.scale(scale, scale);
        for (const shape of shapes) {
            ctx.beginPath();
            if (shape.kind === 'Rect') {
                const r: number = Math.min(shape.radius, shape.width / 2, shape.height / 2);
                ctx.moveTo(shape.x + r, shape.y);
                ctx.arcTo(shape.x + shape.width, shape.y, shape.x + shape.width, shape.y + shape.height, r);
                ctx.arcTo(shape.x + shape.width, shape.y + shape.height, shape.x, shape.y + shape.height, r);
                ctx.arcTo(shape.x, shape.y + shape.height, shape.x, shape.y, r);
                ctx.arcTo(shape.x, shape.y, shape.x + shape.width, shape.y, r);
                ctx.closePath();
            } else if (shape.kind === 'Circle') {
                ctx.arc(shape.x, shape.y, shape.radius, 0, 2 * Math.PI);
            } else {
                ctx.moveTo(shape.points[0][0], shape.points[0][1]);
                for (let i: number = 1; i < shape.points.length; i++) {
                    ctx.lineTo(shape.points[i as number][0], shape.points[i as number][1]);
                }
                ctx.closePath();
            }
            ctx.fillStyle = shape.fill;
            ctx.fill();
            if (shape.stroke) {
                ctx.strokeStyle = shape.stroke;
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        }
        ctx.restore();
        return copy;
    }

    // ---------------------------------------------------------------- destroy

    /**
     * Ends an active gesture and removes the scrollbars, listeners and timers.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        this.endGesture();
        this.unWireEvents();
        if (this.frameId !== null) {
            window.cancelAnimationFrame(this.frameId);
            this.frameId = null;
        }
        this.stopTrackRepeat();
        this.pending = null;
        this.pendingResize = null;
        this.drag = null;
        this.unWireRelease();
        this.touch = null;
        this.removeScrollbar('Horizontal');
        this.removeScrollbar('Vertical');
        this.removeLayer();
        this.clearLayers();
        this.viewport = null;
        this.l10n = null;
        this.heatMap = null;
    }
}
