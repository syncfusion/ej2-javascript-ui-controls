import { EventHandler, Browser, removeClass, closest, isNullOrUndefined, formatUnit, createElement } from '@syncfusion/ej2-base';
import { IOverlayHost, IOverlayCompleteEventArgs } from '../integrations/overlay-host';

/**
 * Minimal contract of the chart manager used by the overlay service.
 */
interface IChartManagerAdapter {
    setActiveChart?: (id: string) => void;
    onOverlayAction?: (action: string, id: string, bounds: { width?: number; height?: number; top?: number; left?: number }) => void;
}

const ACTIVE_CLASS: string = 'e-ss-overlay-active';
/**
 * Fallback top boundary (px) used while dragging / resizing with frozen panes, when the host cannot give the header height.
 */
const DEFAULT_FREEZE_TOP_OFFSET: number = 29;
/**
 * Gap (px) kept between the host column header height and the top boundary. (31px header -> 29px boundary.)
 */
const FREEZE_TOP_GAP: number = 2;

/**
 * Returns pointerdown or mousedown event string.
 *
 * @returns {string} The start event string.
 */
function getStartEvent(): string {
    return (Browser.isPointer ? 'pointerdown' : 'mousedown touchstart');
}

/**
 * Returns pointermove or mousemove event string.
 *
 * @returns {string} The move event string.
 */
function getMoveEvent(): string {
    return (Browser.isPointer ? 'pointermove' : 'mousemove touchmove');
}

/**
 * Returns pointerup or mouseup event string.
 *
 * @returns {string} The end event string.
 */
function getEndEvent(): string {
    return (Browser.isPointer ? 'pointerup' : 'mouseup touchend');
}

/**
 * Checks if the event is a touch move event.
 *
 * @param {Event} e - The event to check.
 * @returns {boolean} True if touch move, false otherwise.
 */
function isTouchMove(e: Event): boolean {
    return e.type === 'touchmove' || (e.type === 'pointermove' && (e as PointerEvent).pointerType === 'touch');
}

/**
 * Gets the client X coordinate from mouse or touch event.
 *
 * @param {MouseEvent | TouchEvent} e - Specifies the mouse or touch event.
 * @returns {number} - Returns the client X position in pixels.
 * @hidden
 */
function getClientX(e: TouchEvent & MouseEvent): number {
    return (!isNullOrUndefined(e.changedTouches) && e.changedTouches.length > 0) ? e.changedTouches[0].clientX : e.clientX;
}

/**
 * Gets the client Y coordinate from mouse or touch event.
 *
 * @param {MouseEvent | TouchEvent} e - Specifies the mouse or touch event.
 * @returns {number} - Returns the client Y position in pixels.
 * @hidden
 */
function getClientY(e: MouseEvent & TouchEvent): number {
    return (!isNullOrUndefined(e.changedTouches) && e.changedTouches.length > 0) ? e.changedTouches[0].clientY : e.clientY;
}

/**
 * Gets the page X coordinate from mouse or touch event.
 *
 * @param {MouseEvent | TouchEvent} e - Specifies the mouse or touch event.
 * @returns {number} - Returns the page X position in pixels.
 * @hidden
 */
function getPageX(e: TouchEvent & MouseEvent): number {
    return (!isNullOrUndefined(e.changedTouches) && e.changedTouches.length > 0) ? e.changedTouches[0].pageX : e.pageX;
}

/**
 * Gets the page Y coordinate from mouse or touch event.
 *
 * @param {MouseEvent | TouchEvent} e - Specifies the mouse or touch event.
 * @returns {number} - Returns the page Y position in pixels.
 * @hidden
 */
function getPageY(e: MouseEvent & TouchEvent): number {
    return (!isNullOrUndefined(e.changedTouches) && e.changedTouches.length > 0) ? e.changedTouches[0].pageY : e.pageY;
}

/**
 * Service to manage overlay creation, selection, resize handles, dragging, and resizing across Office components.
 */
export class OverlayService {
    private handleMode: 4 | 8 = 4;
    private host: IOverlayHost;
    private minHeight: string = '300px';
    private minWidth: string = '400px';
    private isChartManagerActionsEnabled: boolean = true;
    public isOverlayClicked: boolean = false;
    public isResizerClicked: boolean = false;
    private originalMouseX: number;
    private originalMouseY: number;
    public originalWidth: number;
    public originalHeight: number;
    public currentWidth: number = 400;
    public currenHeight: number = 300;
    private originalResizeLeft: number;
    private originalResizeTop: number;
    private originalReorderLeft: number;
    private originalReorderTop: number;
    private resizedReorderLeft: number;
    private resizedReorderTop: number;
    private resizer: string;
    private diffX: number;
    private diffY: number;
    private prevX: number;
    private prevY: number;
    private isMouseUpBound: boolean = false;
    private moveRoot: HTMLElement;
    private lastMoveEvent: Event;
    private boundClick: (e: TouchEvent & MouseEvent) => void;
    private boundMove: (e: MouseEvent & TouchEvent) => void;
    private boundUp: (e: MouseEvent & TouchEvent) => void;

    private chartManager: Object;
    private chartRibbon: Object;

    constructor(host?: IOverlayHost, chartManager?: Object, chartRibbon?: Object) {
        this.boundClick = this.overlayClickHandler.bind(this);
        this.boundMove = this.overlayMouseMoveHandler.bind(this);
        this.boundUp = this.overlayMouseUpHandler.bind(this);
        if (host) {
            this.host = host;
        }
        if (chartManager) {
            this.chartManager = chartManager;
        }
        if (chartRibbon) {
            this.chartRibbon = chartRibbon;
        }
    }

    public setAdapters(chartManager: Object, chartRibbon?: Object): void {
        this.chartManager = chartManager;
        this.chartRibbon = chartRibbon || null;
    }

    public setHost(host: IOverlayHost): void {
        if (this.host && this.host !== host) {
            this.removeEventListener();
        }
        this.host = host;
    }

    public getHost(): IOverlayHost {
        return this.host;
    }

    public setHandleMode(mode: 4 | 8): void {
        this.handleMode = mode;
    }

    public getHandleMode(): 4 | 8 {
        return this.handleMode;
    }

    /**
     * Enables or disables the 'resizeProgress', 'resize' and 'move' notifications sent to the chart manager (onOverlayAction).
     * Disable it when the host already refreshes the chart itself in onOverlayComplete / onOverlayResizeProgress,
     * otherwise the chart is refreshed twice.
     *
     * @param {boolean} enabled - True to notify the chart manager, false to skip it.
     * @returns {void}
     */
    public setChartManagerActions(enabled: boolean): void {
        this.isChartManagerActionsEnabled = enabled;
    }

    public getChartManagerActions(): boolean {
        return this.isChartManagerActionsEnabled;
    }

    /**
     * Gets the root element of the host, or the document body when no host is available.
     *
     * @returns {HTMLElement} - Root element.
     */
    private getRoot(): HTMLElement {
        return (this.host && this.host.getRootElement()) || document.body;
    }

    /**
     * Gets the boundary offsets [topOffset, leftOffset] used while dragging / resizing in frozen panes.
     * The host returns the raw column header height and row header width, the gap and the fallback are handled here.
     * [-1, -1] is returned when the host has no frozen panes.
     *
     * @returns {number[]} - Boundary offsets.
     */
    private getBoundaryOffset(): number[] {
        const offset: number[] = (this.host && this.host.getCheckOffset) ? this.host.getCheckOffset() : [-1, -1];
        if (offset[0] === -1) {
            return [-1, -1];
        }
        return [offset[0] > 0 ? offset[0] - FREEZE_TOP_GAP : DEFAULT_FREEZE_TOP_OFFSET, offset[1]];
    }

    /**
     * Gets the chart manager adapter.
     *
     * @returns {IChartManagerAdapter} - Chart manager adapter.
     */
    private getChartManager(): IChartManagerAdapter {
        return this.chartManager as IChartManagerAdapter;
    }

    /**
     * Creates or initializes the overlay element container.
     *
     * @param {string} id - Unique ID for overlay element.
     * @param {boolean} [active=true] - Whether the overlay should be initialized as active.
     * @param {HTMLElement} [target] - Target container to append to.
     * @param {object} [dimensions] - Optional dimensions.
     * @param {string | number} [dimensions.width] - Optional width.
     * @param {string | number} [dimensions.height] - Optional height.
     * @param {string | number} [dimensions.top] - Optional top coordinate.
     * @param {string | number} [dimensions.left] - Optional left coordinate.
     * @returns {HTMLElement} The created overlay container element.
     */
    public createOverlayElement(
        id: string, active: boolean = true, target?: HTMLElement,
        dimensions?: { width?: string | number, height?: string | number, top?: string | number, left?: string | number }
    ): HTMLElement {
        const div: HTMLElement = createElement('div', { id: id, className: 'e-ss-overlay e-office-overlay' });
        div.style.width = dimensions && !isNullOrUndefined(dimensions.width) ? formatUnit(dimensions.width) : this.minWidth;
        div.style.height = dimensions && !isNullOrUndefined(dimensions.height) ? formatUnit(dimensions.height) : this.minHeight;
        div.style.top = dimensions && !isNullOrUndefined(dimensions.top) ? formatUnit(dimensions.top) : '0px';
        div.style.left = dimensions && !isNullOrUndefined(dimensions.left) ? formatUnit(dimensions.left) : '0px';
        if (active) {
            const root: HTMLElement = this.host ? this.getRoot() : (target || document.body);
            const actOverlayElems: HTMLElement[] = Array.from(root.getElementsByClassName(ACTIVE_CLASS) as HTMLCollectionOf<HTMLElement>);
            for (let i: number = 0; i < actOverlayElems.length; i++) {
                removeClass([actOverlayElems[i as number]], ACTIVE_CLASS);
            }
            div.classList.add(ACTIVE_CLASS);
        }
        if (target) {
            target.appendChild(div);
        }
        return div;
    }

    /**
     * Alias method to create an overlay element.
     *
     * @param {string} id - Unique ID for overlay element.
     * @param {boolean} [active=true] - Whether the overlay should be initialized as active.
     * @param {HTMLElement} [target] - Target container to append to.
     * @param {object} [dimensions] - Optional dimensions.
     * @param {string | number} [dimensions.width] - Optional width.
     * @param {string | number} [dimensions.height] - Optional height.
     * @param {string | number} [dimensions.top] - Optional top coordinate.
     * @param {string | number} [dimensions.left] - Optional left coordinate.
     * @returns {HTMLElement} The created overlay container element.
     */
    public createOverlay(
        id: string, active: boolean = true, target?: HTMLElement,
        dimensions?: { width?: string | number, height?: string | number, top?: string | number, left?: string | number }
    ): HTMLElement {
        return this.createOverlayElement(id, active, target, dimensions);
    }

    /**
     * Inserts an overlay element and attaches handlers matching Office component requirements.
     *
     * @param {string} id - Element ID.
     * @param {number} top - Top coordinate in pixels.
     * @param {number} left - Left coordinate in pixels.
     * @param {HTMLElement} [parentElement] - Parent container to append to.
     * @param {string} [width] - Optional width override.
     * @param {string} [height] - Optional height override.
     * @param {4 | 8} [handleMode] - Optional handle configuration (4 or 8 handles).
     * @param {boolean} [active=true] - Whether the inserted overlay should be active (false when editing is not allowed).
     * @returns {object} Object containing the element, top, and left coordinates.
     */
    public insertOverlayElement(
        id: string, top: number, left: number, parentElement?: HTMLElement, width?: string, height?: string, handleMode?: 4 | 8,
        active: boolean = true
    ): { element: HTMLElement, top: number, left: number } {
        const mode: 4 | 8 = handleMode || this.handleMode;
        const target: HTMLElement = parentElement || (this.host ? this.host.getParentElement() : document.body);
        const div: HTMLElement = this.createOverlayElement(id, active, target, {
            top: top,
            left: left,
            width: width || this.minWidth,
            height: height || this.minHeight
        });
        this.renderResizeHandler(div, mode);
        this.addEventListener(div);
        const computedStyle: CSSStyleDeclaration = getComputedStyle(div, null);
        this.originalWidth = parseFloat(computedStyle.getPropertyValue('width').replace('px', '')) || parseFloat(div.style.width) || 400;
        this.originalHeight = parseFloat(computedStyle.getPropertyValue('height').replace('px', '')) || parseFloat(div.style.height) || 300;
        return { element: div, top: top, left: left };
    }

    /**
     * Renders either 4 standard handles or 8 handles.
     *
     * @param {HTMLElement} overlay - Overlay element to append handles to.
     * @param {4 | 8} [handleMode] - Number of resize handles (4 or 8).
     * @returns {void}
     */
    public renderResizeHandler(overlay: HTMLElement, handleMode?: 4 | 8): void {
        const existing: NodeListOf<Element> = overlay.querySelectorAll('.e-office-resizer, .e-ss-resizer');
        for (let i: number = 0; i < existing.length; i++) {
            existing[i as number].remove();
        }
        const mode: 4 | 8 = handleMode || this.handleMode;
        const handles: string[] = mode === 8
            ? ['e-ss-overlay-t', 'e-ss-overlay-r', 'e-ss-overlay-b', 'e-ss-overlay-l',
                'e-ss-overlay-tl', 'e-ss-overlay-tr', 'e-ss-overlay-br', 'e-ss-overlay-bl']
            : ['e-ss-overlay-t', 'e-ss-overlay-r', 'e-ss-overlay-b', 'e-ss-overlay-l'];
        let idx: number = 0;
        let handleElem: HTMLElement;
        while (idx < handles.length) {
            const handle: string = handles[idx as number];
            handleElem = createElement('div');
            handleElem.className = handle + ' e-ss-resizer e-office-resizer' + (Browser.isDevice ? ' e-ss-resizer-touch' : '');
            handleElem.style.width = '8px';
            handleElem.style.height = '8px';
            handleElem.style.borderRadius = '4px';
            overlay.appendChild(handleElem);
            idx++;
        }
    }

    /**
     * Attaches event listeners to an overlay element.
     *
     * @param {HTMLElement} div - Overlay element to attach events to.
     * @returns {void}
     */
    public addEventListener(div: HTMLElement): void {
        const overlayElem: Element = div;
        EventHandler.add(overlayElem, getStartEvent(), this.boundClick);
        EventHandler.add(overlayElem, getMoveEvent(), this.boundMove);
        const root: HTMLElement = this.getRoot();
        if (root && this.moveRoot !== root) {
            if (this.moveRoot) {
                EventHandler.remove(this.moveRoot, getMoveEvent(), this.boundMove);
            }
            EventHandler.add(root, getMoveEvent(), this.boundMove);
            this.moveRoot = root;
        }
        if (!this.isMouseUpBound) {
            EventHandler.add(document, getEndEvent(), this.boundUp);
            this.isMouseUpBound = true;
        }
    }

    public setOriginalSize(args: { height: number, width: number }): void {
        this.originalHeight = args.height;
        this.originalWidth = args.width;
    }

    /**
     * Gets the bound mouse up handler attached to the document.
     *
     * @returns {Function} - Bound mouse up handler.
     */
    public getMouseUpHandler(): (e: MouseEvent & TouchEvent) => void {
        return this.boundUp;
    }

    public getMinDimensions(): { height: string, width: string } {
        return { height: this.minHeight, width: this.minWidth };
    }

    public getOriginalDimensions(): { height: number, width: number } {
        return { height: this.originalHeight, width: this.originalWidth };
    }

    public overlayClickHandler(e: TouchEvent & MouseEvent): void {
        if (e.button && e.button !== 0) {
            return;
        }
        if (this.host) {
            if (this.host.isProtected && this.host.isProtected()) {
                return;
            }
            if (this.host.isAllowEditing && !this.host.isAllowEditing()) {
                return;
            }
        }
        this.isResizerClicked = false;
        this.resizer = undefined;
        this.isOverlayClicked = true;
        const target: HTMLElement = e.target as HTMLElement;
        if (!target) {
            this.isOverlayClicked = false;
            return;
        }
        let overlayElem: HTMLElement = target;
        if (!target.classList || (!target.classList.contains('e-ss-overlay') && !target.classList.contains('e-office-overlay'))) {
            const matched: HTMLElement = (closest(e.target as Element, '.e-datavisualization-chart') ||
                closest(e.target as Element, '.e-ss-overlay') || closest(e.target as Element, '.e-office-overlay')) as HTMLElement;
            overlayElem = !isNullOrUndefined(matched) ? matched : target.parentElement;
        }
        if (!overlayElem) {
            this.isOverlayClicked = false;
            return;
        }
        if (this.host && this.host.onFreezePaneClick) {
            this.host.onFreezePaneClick(overlayElem);
        }
        this.originalWidth = this.currentWidth = parseFloat(overlayElem.style.width);
        this.originalHeight = this.currenHeight = parseFloat(overlayElem.style.height);
        this.originalReorderLeft = parseFloat(overlayElem.style.left);
        this.originalReorderTop = parseFloat(overlayElem.style.top);
        this.resizedReorderLeft = parseFloat(overlayElem.style.left);
        this.resizedReorderTop = parseFloat(overlayElem.style.top);
        this.originalResizeTop = this.originalReorderTop;
        this.originalResizeLeft = this.originalReorderLeft;
        this.originalMouseX = getClientX(e);
        this.originalMouseY = getClientY(e);
        this.diffX = this.originalMouseX - this.originalReorderLeft;
        this.diffY = this.originalMouseY - this.originalReorderTop;
        const root: HTMLElement = this.getRoot();
        const actOverlayElems: HTMLElement[] =
            Array.from(root.getElementsByClassName(ACTIVE_CLASS) as HTMLCollectionOf<HTMLElement>);
        let prevActiveId: string;
        if (actOverlayElems.length > 0) {
            prevActiveId = actOverlayElems[0].id;
        }
        for (let i: number = 0; i < actOverlayElems.length; i++) {
            removeClass([actOverlayElems[i as number]], ACTIVE_CLASS);
        }
        const activeTarget: HTMLElement = document.getElementById(overlayElem.id) || overlayElem;
        if (activeTarget && activeTarget.classList) {
            activeTarget.classList.add(ACTIVE_CLASS);
        }
        if (target.classList.contains('e-ss-resizer') || target.classList.contains('e-office-resizer')) {
            const handleClass: string = Array.from(target.classList).find(
                (c: string) => c.indexOf('e-ss-overlay-') === 0 && c !== 'e-ss-overlay-active');
            this.resizer = handleClass || target.classList[0];
            this.isResizerClicked = true;
        }
        const isChart: boolean = overlayElem.classList.contains('e-datavisualization-chart');
        if (isChart) {
            const chartId: string = overlayElem.id.split('_overlay')[0];
            const chartManager: IChartManagerAdapter = this.getChartManager();
            if (chartManager && chartManager.setActiveChart) {
                chartManager.setActiveChart(chartId);
            }
        } else {
            const chartManager: IChartManagerAdapter = this.getChartManager();
            if (chartManager && chartManager.setActiveChart) {
                chartManager.setActiveChart(null);
            }
        }
        if (this.host && this.host.onOverlaySelect) {
            this.host.onOverlaySelect(overlayElem.id, isChart, this.isResizerClicked, prevActiveId);
        }
        const clientRect: ClientRect = overlayElem.getBoundingClientRect();
        this.prevX = clientRect.left;
        this.prevY = clientRect.top;
    }

    public overlayMouseMoveHandler(e: MouseEvent & TouchEvent): void {
        if (this.lastMoveEvent === e) {
            return;
        }
        this.lastMoveEvent = e;
        const target: HTMLElement = e.target as HTMLElement;
        const root: HTMLElement = this.getRoot();
        const overlayElem: HTMLElement = root.getElementsByClassName(ACTIVE_CLASS)[0] as HTMLElement;
        if (!overlayElem) {
            return;
        }
        const checkOffset: number[] = this.getBoundaryOffset();
        let height1: number;
        let top: number;
        let width1: number;
        let height2: number;
        let width2: number;
        let left: number;
        if (this.isOverlayClicked && this.isResizerClicked) {
            if (isTouchMove(e)) {
                e.preventDefault();
            }
            switch (this.resizer) {
            case 'e-ss-overlay-t':
                height1 = Math.max(this.originalMouseY - getClientY(e) + this.originalHeight, 20);
                top = getClientY(e) - (this.originalMouseY - this.originalResizeTop);
                if (height1 > 20 && top > checkOffset[0]) {
                    overlayElem.style.height = height1 + 'px';
                    overlayElem.style.top = top + 'px';
                    this.resizedReorderTop = top; // resized divTop
                    this.currenHeight = height1;
                    this.triggerResizeProgress(overlayElem);
                }
                break;
            case 'e-ss-overlay-r':
                width1 = this.originalWidth + (getPageX(e) - this.originalMouseX);
                if (width1 > 20) {
                    overlayElem.style.width = width1 + 'px';
                    this.currentWidth = width1;
                    this.triggerResizeProgress(overlayElem);
                }
                break;
            case 'e-ss-overlay-b':
                height2 = this.originalHeight + (getPageY(e) - this.originalMouseY);
                if (height2 > 20) {
                    overlayElem.style.height = height2 + 'px';
                    this.currenHeight = height2;
                    this.triggerResizeProgress(overlayElem);
                }
                break;
            case 'e-ss-overlay-l':
                width2 = Math.max(this.originalMouseX - getClientX(e) + this.originalWidth, 20);
                left = getClientX(e) - (this.originalMouseX - this.originalResizeLeft);
                if (width2 > 20 && left > checkOffset[1]) {
                    overlayElem.style.width = width2 + 'px';
                    overlayElem.style.left = left + 'px';
                    this.resizedReorderLeft = left; // resized divLeft
                    this.currentWidth = width2;
                    this.triggerResizeProgress(overlayElem);
                }
                break;
            case 'e-ss-overlay-tl':
                height1 = Math.max(this.originalMouseY - getClientY(e) + this.originalHeight, 20);
                top = getClientY(e) - (this.originalMouseY - this.originalResizeTop);
                width2 = Math.max(this.originalMouseX - getClientX(e) + this.originalWidth, 20);
                left = getClientX(e) - (this.originalMouseX - this.originalResizeLeft);
                if (height1 > 20 && top > checkOffset[0]) {
                    overlayElem.style.height = height1 + 'px';
                    overlayElem.style.top = top + 'px';
                    this.resizedReorderTop = top;
                    this.currenHeight = height1;
                }
                if (width2 > 20 && left > checkOffset[1]) {
                    overlayElem.style.width = width2 + 'px';
                    overlayElem.style.left = left + 'px';
                    this.resizedReorderLeft = left;
                    this.currentWidth = width2;
                }
                this.triggerResizeProgress(overlayElem);
                break;
            case 'e-ss-overlay-tr':
                height1 = Math.max(this.originalMouseY - getClientY(e) + this.originalHeight, 20);
                top = getClientY(e) - (this.originalMouseY - this.originalResizeTop);
                width1 = this.originalWidth + (getPageX(e) - this.originalMouseX);
                if (height1 > 20 && top > checkOffset[0]) {
                    overlayElem.style.height = height1 + 'px';
                    overlayElem.style.top = top + 'px';
                    this.resizedReorderTop = top;
                    this.currenHeight = height1;
                }
                if (width1 > 20) {
                    overlayElem.style.width = width1 + 'px';
                    this.currentWidth = width1;
                }
                this.triggerResizeProgress(overlayElem);
                break;
            case 'e-ss-overlay-br':
                height2 = this.originalHeight + (getPageY(e) - this.originalMouseY);
                width1 = this.originalWidth + (getPageX(e) - this.originalMouseX);
                if (height2 > 20) {
                    overlayElem.style.height = height2 + 'px';
                    this.currenHeight = height2;
                }
                if (width1 > 20) {
                    overlayElem.style.width = width1 + 'px';
                    this.currentWidth = width1;
                }
                this.triggerResizeProgress(overlayElem);
                break;
            case 'e-ss-overlay-bl':
                height2 = this.originalHeight + (getPageY(e) - this.originalMouseY);
                width2 = Math.max(this.originalMouseX - getClientX(e) + this.originalWidth, 20);
                left = getClientX(e) - (this.originalMouseX - this.originalResizeLeft);
                if (height2 > 20) {
                    overlayElem.style.height = height2 + 'px';
                    this.currenHeight = height2;
                }
                if (width2 > 20 && left > checkOffset[1]) {
                    overlayElem.style.width = width2 + 'px';
                    overlayElem.style.left = left + 'px';
                    this.resizedReorderLeft = left;
                    this.currentWidth = width2;
                }
                this.triggerResizeProgress(overlayElem);
                break;
            }
        } else if (this.isOverlayClicked) {
            if (isTouchMove(e)) {
                e.preventDefault();
            }
            const isInsideContainer: boolean = (this.host && this.host.isValidDragTarget)
                ? this.host.isValidDragTarget(target)
                : (root.contains(target) || (target.parentElement && (target.parentElement.classList.contains('e-ss-overlay') ||
                    target.parentElement.classList.contains('e-office-overlay'))));
            if (isInsideContainer) {
                const aX: number = getClientX(e) - this.diffX;
                const aY: number = getClientY(e) - this.diffY;
                if (aX > checkOffset[1]) {
                    overlayElem.style.left = aX + 'px';
                }
                if (aY > checkOffset[0]) {
                    overlayElem.style.top = aY + 'px';
                }
                this.resizedReorderLeft = aX < 0 ? 0 : aX; // resized divLeft
                this.resizedReorderTop = aY < 0 ? 0 : aY; // resized divTop
            } else {
                this.overlayMouseUpHandler(e, true);
            }
        }
    }

    private triggerResizeProgress(overlayElem: HTMLElement): void {
        const chartManager: IChartManagerAdapter = this.getChartManager();
        if (this.isChartManagerActionsEnabled && chartManager && chartManager.onOverlayAction) {
            chartManager.onOverlayAction('resizeProgress', overlayElem.id, {
                width: parseFloat(overlayElem.style.width),
                height: parseFloat(overlayElem.style.height)
            });
        }
        if (this.host && this.host.onOverlayResizeProgress) {
            this.host.onOverlayResizeProgress(overlayElem.id, overlayElem.style.width, overlayElem.style.height, overlayElem);
        }
    }

    public overlayMouseUpHandler(e: MouseEvent & TouchEvent, isMouseUp?: boolean): void {
        let elem: HTMLElement = (e.target as HTMLElement);
        if (!elem || !elem.classList) {
            elem = undefined;
        }
        const usedResizer: string = this.resizer;
        this.isResizerClicked = false;
        this.resizer = undefined;
        if (this.host) {
            if (this.host.isProtected && this.host.isProtected()) {
                return;
            }
            if (this.host.isAllowEditing && !this.host.isAllowEditing()) {
                return;
            }
        }
        const root: HTMLElement = this.getRoot();
        const overlayElems: HTMLCollectionOf<Element> =
            root.getElementsByClassName('e-datavisualization-chart e-ss-overlay-active') as HTMLCollectionOf<Element>;
        if (elem && !elem.classList.contains('e-ss-overlay') && !elem.classList.contains('e-office-overlay')) {
            const matched: HTMLElement = (closest(e.target as Element, '.e-datavisualization-chart') ||
                closest(e.target as Element, '.e-ss-overlay') || closest(e.target as Element, '.e-office-overlay')) as HTMLElement;
            elem = !isNullOrUndefined(matched) ? matched : elem;
        }
        const overlayEle: HTMLElement = root.getElementsByClassName(ACTIVE_CLASS)[0] as HTMLElement;
        const targetElement: HTMLElement = overlayEle || elem;
        const targetId: string = targetElement ? targetElement.id : '';
        const isFreezeAvailable: boolean = this.getBoundaryOffset()[0] !== -1;
        const isChartOverlay: boolean = !!(overlayElems && overlayElems[0]);
        const targetTop: number = targetElement ? parseFloat(targetElement.style.top) : this.resizedReorderTop;
        const targetLeft: number = targetElement ? parseFloat(targetElement.style.left) : this.resizedReorderLeft;
        const eventArgs: IOverlayCompleteEventArgs = {
            prevTop: isFreezeAvailable ? this.prevY : this.originalReorderTop,
            prevLeft: isFreezeAvailable ? this.prevX : this.originalReorderLeft,
            currentTop: !isNaN(targetTop) ? parseInt(targetTop.toString(), 10) : this.originalReorderTop,
            currentLeft: !isNaN(targetLeft) ? parseInt(targetLeft.toString(), 10) : this.originalReorderLeft,
            id: targetId,
            currentHeight: this.currenHeight,
            currentWidth: this.currentWidth,
            prevHeight: this.originalHeight,
            prevWidth: this.originalWidth,
            element: targetElement,
            resizerHandle: usedResizer,
            actionType: 'none',
            isChart: isChartOverlay || !!(targetElement && targetElement.classList.contains('e-datavisualization-chart'))
        };
        if (this.isOverlayClicked || isMouseUp) {
            if (isChartOverlay && overlayElems[0].querySelector('.e-control')) {
                eventArgs.id = overlayElems[0].id;
            }
            const isResize: boolean = !isNullOrUndefined(usedResizer) &&
                (this.currenHeight !== this.originalHeight || this.originalWidth !== this.currentWidth);
            const isMove: boolean = (this.originalReorderTop !== this.resizedReorderTop ||
                this.originalReorderLeft !== this.resizedReorderLeft);
            if (isResize) {
                eventArgs.actionType = 'resize';
                eventArgs.requestType = isChartOverlay ? 'chartRefresh' : 'imageRefresh';
                const chartManager: IChartManagerAdapter = this.getChartManager();
                if (this.isChartManagerActionsEnabled && chartManager && chartManager.onOverlayAction) {
                    chartManager.onOverlayAction('resize', eventArgs.id, {
                        width: eventArgs.currentWidth,
                        height: eventArgs.currentHeight,
                        top: eventArgs.currentTop,
                        left: eventArgs.currentLeft
                    });
                }
                if (this.host && this.host.onOverlayComplete) {
                    this.host.onOverlayComplete(eventArgs);
                } else if (this.host && this.host.onOverlayResized) {
                    this.host.onOverlayResized(eventArgs);
                }
                this.originalHeight = this.currenHeight;
                this.originalWidth = this.currentWidth;
                this.originalReorderTop = this.resizedReorderTop;
                this.originalReorderLeft = this.resizedReorderLeft;
            } else if (isMove) {
                eventArgs.actionType = 'move';
                const chartManager: IChartManagerAdapter = this.getChartManager();
                if (this.isChartManagerActionsEnabled && chartManager && chartManager.onOverlayAction) {
                    chartManager.onOverlayAction('move', eventArgs.id, {
                        top: eventArgs.currentTop,
                        left: eventArgs.currentLeft
                    });
                }
                if (this.host && this.host.onOverlayComplete) {
                    this.host.onOverlayComplete(eventArgs);
                } else if (this.host && this.host.onOverlayMoved) {
                    this.host.onOverlayMoved(eventArgs);
                }
                this.originalReorderTop = this.resizedReorderTop;
                this.originalReorderLeft = this.resizedReorderLeft;
            } else if (this.host && this.host.onOverlayComplete) {
                this.host.onOverlayComplete(eventArgs);
            }
        }
        this.isOverlayClicked = false;
    }

    /**
     * Removes the active state from the overlay elements.
     *
     * @param {string} [selector] - Optional extra selector appended to the active overlay class.
     * @returns {void}
     */
    public refreshOverlayElem(selector?: string): void {
        const root: HTMLElement = this.getRoot();
        if (selector) {
            const fullSelector: string = '.' + ACTIVE_CLASS + selector;
            const overlayElem: HTMLElement = root.querySelector(fullSelector);
            if (overlayElem) {
                removeClass([overlayElem], ACTIVE_CLASS);
            }
        } else {
            const overlayElems: HTMLElement[] =
                Array.from(root.getElementsByClassName(ACTIVE_CLASS) as HTMLCollectionOf<HTMLElement>);
            for (let i: number = 0; i < overlayElems.length; i++) {
                const element: HTMLElement = overlayElems[i as number];
                if (element) {
                    removeClass([element], ACTIVE_CLASS);
                }
            }
        }
        const chartManager: IChartManagerAdapter = this.getChartManager();
        if (chartManager && chartManager.setActiveChart) {
            chartManager.setActiveChart(null);
        }
    }

    public destroyOverlay(host?: IOverlayHost, id?: string): void {
        void host;
        if (id) {
            const el: HTMLElement = document.getElementById(id + '_overlay') || document.getElementById(id);
            if (el) {
                el.remove();
            }
        }
    }

    public removeEventListener(): void {
        const root: HTMLElement = this.getRoot();
        if (root) {
            const overlays: NodeList = root.querySelectorAll('.e-ss-overlay, .e-office-overlay');
            for (let idx: number = 0; idx < overlays.length; idx++) {
                EventHandler.remove(<Element>overlays[idx as number], getStartEvent(), this.boundClick);
                EventHandler.remove(<Element>overlays[idx as number], getMoveEvent(), this.boundMove);
            }
        }
        if (this.moveRoot) {
            EventHandler.remove(this.moveRoot, getMoveEvent(), this.boundMove);
            this.moveRoot = null;
        }
        if (this.isMouseUpBound) {
            EventHandler.remove(document, getEndEvent(), this.boundUp);
            this.isMouseUpBound = false;
        }
    }

    public destroy(): void {
        this.removeEventListener();
        this.currentWidth = null;
        this.currenHeight = null;
        this.minHeight = null;
        this.minWidth = null;
        this.isOverlayClicked = null;
        this.isResizerClicked = null;
        this.resizer = null;
        this.originalMouseX = null;
        this.originalMouseY = null;
        this.originalWidth = null;
        this.originalHeight = null;
        this.originalResizeLeft = null;
        this.originalResizeTop = null;
        this.originalReorderLeft = null;
        this.originalReorderTop = null;
        this.resizedReorderLeft = null;
        this.resizedReorderTop = null;
        this.diffX = null;
        this.diffY = null;
        this.prevX = null;
        this.prevY = null;
        this.boundClick = null;
        this.boundMove = null;
        this.boundUp = null;
        this.lastMoveEvent = null;
        this.host = null;
        this.chartManager = null;
        this.chartRibbon = null;
    }
}
