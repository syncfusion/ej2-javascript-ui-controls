/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable security/detect-object-injection */
/* eslint-disable valid-jsdoc */
import { isNullOrUndefined, EventHandler } from '@syncfusion/ej2-base';
import { Schedule } from '../base/schedule';
import {
    ScrollPosition, ScrollChangeEventArgs, SetScrollPositionOptions,
    ScrollToTargetOptions
} from '../base/interface';
import { ScrollRegion, ScrollCause } from '../base/type';
import * as events from '../base/constant';
import * as cls from '../base/css-constant';
import * as util from '../base/util';

/**
 * The equality tolerance for scroll positions in CSS pixels. Two positions
 * whose top and left differ by less than this are considered equal, which
 * prevents echo loops between synchronized Schedule instances.
 */
const SCROLL_TOLERANCE: number = 0.5;

/**
 * Fallback settle timeout in milliseconds when the browser does not
 * support the native `scrollend` event.
 */
const SETTLE_TIMEOUT_MS: number = 100;

/**
 * Injectable module that tracks scroll position, raises the `scrollChange`
 * event and provides the `getScrollPosition`, `setScrollPosition` and
 * `scrollToTarget` APIs.
 *
 * Load it with `Schedule.Inject(ScrollTracker)`.
 */
export class ScrollTracker {
    private parent: Schedule;

    /** Content area scroll listener attached flag */
    private contentListenerAttached: boolean = false;

    /** Fixed region (resource column wrap) scroll listener attached flag */
    private fixedListenerAttached: boolean = false;

    /** Agenda list scroll listener attached flag */
    private agendaListenerAttached: boolean = false;

    /** Last reported position per region */
    private lastReported: { [key in ScrollRegion]?: ScrollPosition } = {};

    /** Pending cause for the next scrollChange event. Reset after each fire. */
    private pendingCause: ScrollCause | null = null;

    /** The `requestAnimationFrame` id for the per-frame throttle */
    private rafId: number | null = null;

    /** Settle timer id (used as fallback when `scrollend` is unavailable) */
    private settleTimerId: ReturnType<typeof setTimeout> | null = null;

    /** Dirty flag: true when a native scroll event arrived but hasn't been processed */
    private isDirty: boolean = false;

    /** Last known raw DOM scroll offsets for the Content region */
    private rawTop: number = 0;
    private rawLeft: number = 0;

    /** Pending setScrollPosition request before first render */
    private pendingRequest: SetScrollPositionOptions | null = null;

    /** Whether the first contentReady has fired */
    private isInitialRender: boolean = true;

    /** Whether native scrollend is supported in this browser */
    private supportsScrollEnd: boolean;

    /** Whether destroy() has already run (idempotent teardown) */
    private isDestroyed: boolean = false;

    constructor(parent: Schedule) {
        this.parent = parent;
        this.supportsScrollEnd = typeof window !== 'undefined' && 'onscrollend' in window;
        this.addEventListener();
    }

    /**
     * For internal use only - Get the module name.
     *
     * @returns {string} Returns the module name.
     * @private
     */
    protected getModuleName(): string {
        return 'scrollTracker';
    }

    // -----------------------------------------------------------------------
    // Event wiring
    // -----------------------------------------------------------------------

    private addEventListener(): void {
        if (this.parent.isDestroyed) { return; }
        this.parent.on(events.contentReady, this.onContentReady, this);
        this.parent.on(events.scrollUiUpdate, this.onScrollUiUpdate, this);
    }

    private removeEventListener(): void {
        if (this.parent && !this.parent.isDestroyed) {
            this.parent.off(events.contentReady, this.onContentReady);
            this.parent.off(events.scrollUiUpdate, this.onScrollUiUpdate);
        }
    }

    /**
     * Attach native scroll listeners to the content area (and fixed region /
     * Agenda list when present).
     */
    private attachScrollListeners(): void {
        if (this.contentListenerAttached) { return; }
        const contentWrap: HTMLElement = this.getContentWrap();
        if (!isNullOrUndefined(contentWrap)) {
            EventHandler.add(contentWrap, 'scroll', this.onNativeScroll, this);
            if (this.supportsScrollEnd) {
                EventHandler.add(contentWrap, 'scrollend', this.onScrollEnd, this);
            }
            this.contentListenerAttached = true;
        }

        // Fixed region — the resource column wrap used in timeline views
        const fixedWrap: HTMLElement = this.getFixedWrap();
        if (!isNullOrUndefined(fixedWrap) && !this.fixedListenerAttached) {
            EventHandler.add(fixedWrap, 'scroll', this.onFixedScroll, this);
            this.fixedListenerAttached = true;
        }

        // Agenda list in MonthAgenda — the first child of the content area
        const contentArea: HTMLElement = this.getContentWrap();
        if (!isNullOrUndefined(contentArea) && !this.agendaListenerAttached) {
            const agendaChild: HTMLElement = contentArea.firstElementChild as HTMLElement;
            if (!isNullOrUndefined(agendaChild) && agendaChild.classList.contains(cls.WRAPPER_CONTAINER_CLASS)) {
                EventHandler.add(agendaChild, 'scroll', this.onAgendaScroll, this);
                this.agendaListenerAttached = true;
            }
        }
    }

    /**
     * Detach native scroll listeners.
     */
    private detachScrollListeners(): void {
        const contentWrap: HTMLElement = this.getContentWrap();
        if (!isNullOrUndefined(contentWrap)) {
            EventHandler.remove(contentWrap, 'scroll', this.onNativeScroll);
            if (this.supportsScrollEnd) {
                EventHandler.remove(contentWrap, 'scrollend', this.onScrollEnd);
            }
        }
        const fixedWrap: HTMLElement = this.getFixedWrap();
        if (!isNullOrUndefined(fixedWrap)) {
            EventHandler.remove(fixedWrap, 'scroll', this.onFixedScroll);
        }
        const contentArea: HTMLElement = this.getContentWrap();
        if (!isNullOrUndefined(contentArea)) {
            const agendaChild: HTMLElement = contentArea.firstElementChild as HTMLElement;
            if (!isNullOrUndefined(agendaChild) && agendaChild.classList.contains(cls.WRAPPER_CONTAINER_CLASS)) {
                EventHandler.remove(agendaChild, 'scroll', this.onAgendaScroll);
            }
        }
        this.contentListenerAttached = false;
        this.fixedListenerAttached = false;
        this.agendaListenerAttached = false;
    }

    // -----------------------------------------------------------------------
    // Native scroll handlers
    // -----------------------------------------------------------------------

    private onNativeScroll = (): void => {
        const contentWrap: HTMLElement = this.getContentWrap();
        if (isNullOrUndefined(contentWrap)) { return; }
        this.rawTop = contentWrap.scrollTop;
        this.rawLeft = this.parent.enableRtl ? -contentWrap.scrollLeft : contentWrap.scrollLeft;
        this.isDirty = true;
        if (this.rafId === null) {
            this.rafId = requestAnimationFrame(this.onAnimationFrame);
        }
        if (!this.supportsScrollEnd) {
            this.resetSettleTimer();
        }
    }

    private onFixedScroll = (): void => {
        const fixedWrap: HTMLElement = this.getFixedWrap();
        if (isNullOrUndefined(fixedWrap)) { return; }
        const pos: ScrollPosition = {
            top: fixedWrap.scrollTop,
            left: this.parent.enableRtl ? -fixedWrap.scrollLeft : fixedWrap.scrollLeft
        };
        this.maybeFireScrollChange(pos, 'Fixed');
    }

    private onAgendaScroll = (): void => {
        const agendaList: HTMLElement = this.getAgendaScrollElement();
        if (isNullOrUndefined(agendaList)) { return; }
        const pos: ScrollPosition = {
            top: agendaList.scrollTop,
            left: this.parent.enableRtl ? -agendaList.scrollLeft : agendaList.scrollLeft
        };
        this.maybeFireScrollChange(pos, 'AgendaList');
    }

    // -----------------------------------------------------------------------
    // Per-frame throttle
    // -----------------------------------------------------------------------

    private onAnimationFrame = (): void => {
        this.rafId = null;
        if (!this.isDirty) { return; }
        this.isDirty = false;
        const pos: ScrollPosition = { top: this.rawTop, left: this.rawLeft };
        this.maybeFireScrollChange(pos, 'Content');
    }

    // -----------------------------------------------------------------------
    // Settle detection
    // -----------------------------------------------------------------------

    private onScrollEnd = (): void => {
        this.fireSettled();
    }

    private resetSettleTimer(): void {
        if (this.settleTimerId !== null) {
            clearTimeout(this.settleTimerId);
        }
        this.settleTimerId = setTimeout(() => {
            this.settleTimerId = null;
            this.fireSettled();
        }, SETTLE_TIMEOUT_MS);
    }

    private fireSettled(): void {
        const contentWrap: HTMLElement = this.getContentWrap();
        if (isNullOrUndefined(contentWrap)) { return; }
        const pos: ScrollPosition = {
            top: contentWrap.scrollTop,
            left: this.parent.enableRtl ? -contentWrap.scrollLeft : contentWrap.scrollLeft
        };
        this.maybeFireScrollChange(pos, 'Content', true);
    }

    // -----------------------------------------------------------------------
    // Core event firing
    // -----------------------------------------------------------------------

    private maybeFireScrollChange(
        pos: ScrollPosition,
        region: ScrollRegion,
        forceSettled?: boolean
    ): void {
        // Round for tolerance comparison
        const rPos: ScrollPosition = { top: this.roundPos(pos.top), left: this.roundPos(pos.left) };
        const last: ScrollPosition | undefined = this.lastReported[region];
        if (last && !this.isNewPosition(last, rPos) && !forceSettled) {
            return;
        }
        // Determine cause
        const cause: ScrollCause = this.pendingCause || 'User';
        this.pendingCause = null;

        const previousPosition: ScrollPosition = last || { top: 0, left: 0 };
        const isSettled: boolean = !!forceSettled;

        const args: ScrollChangeEventArgs = {
            name: 'scrollChange',
            position: rPos,
            previousPosition: previousPosition,
            region: region,
            isSettled: isSettled,
            cause: cause
        };

        this.lastReported[region] = rPos;

        // Trigger the scrollChange event
        this.parent.trigger(events.scrollChange, args as any);
    }

    private isNewPosition(last: ScrollPosition, current: ScrollPosition): boolean {
        return Math.abs(last.top - current.top) >= SCROLL_TOLERANCE ||
            Math.abs(last.left - current.left) >= SCROLL_TOLERANCE;
    }

    private roundPos(val: number): number {
        return Math.round(val * 100) / 100;
    }

    // -----------------------------------------------------------------------
    // Lifecycle callbacks
    // -----------------------------------------------------------------------

    private onContentReady(): void {
        // On a view change every renderer creates a new content-wrap element
        // (and possibly a new resource column wrap / agenda list), so the
        // listeners bound to the previous elements must be detached and
        // re-attached to the new ones. Skipping this breaks synchronized
        // scrolling after a dynamic view change.
        this.detachScrollListeners();
        this.attachScrollListeners();
        // The new elements start scrolled to 0; keep the raw offsets in sync.
        const contentWrap: HTMLElement = this.getContentWrap();
        if (!isNullOrUndefined(contentWrap)) {
            this.rawTop = contentWrap.scrollTop;
            this.rawLeft = this.parent.enableRtl ? -contentWrap.scrollLeft : contentWrap.scrollLeft;
            this.isDirty = false;
        }
        if (this.isInitialRender) {
            this.isInitialRender = false;
            // Apply any pending request from before the first render
            if (this.pendingRequest) {
                this.applySetScrollPosition(this.pendingRequest);
                this.pendingRequest = null;
            }
        }
    }

    private onScrollUiUpdate(): void {
        // After a layout update, ensure our last known position is still accurate
        const contentWrap: HTMLElement = this.getContentWrap();
        if (!isNullOrUndefined(contentWrap)) {
            this.rawTop = contentWrap.scrollTop;
            this.rawLeft = this.parent.enableRtl ? -contentWrap.scrollLeft : contentWrap.scrollLeft;
        }
    }

    // -----------------------------------------------------------------------
    // Public API: getScrollPosition
    // -----------------------------------------------------------------------

    /**
     * Returns the current scroll offsets of a region.
     *
     * @param {ScrollRegion} region - The region to query. Default `'Content'`.
     * @returns {ScrollPosition} The current position in CSS pixels.
     */
    public getScrollPosition(region: ScrollRegion = 'Content'): ScrollPosition {
        if (region === 'Content') {
            const contentWrap: HTMLElement = this.getContentWrap();
            if (!isNullOrUndefined(contentWrap)) {
                return {
                    top: contentWrap.scrollTop,
                    left: this.parent.enableRtl ? -contentWrap.scrollLeft : contentWrap.scrollLeft
                };
            }
            return { top: 0, left: 0 };
        }
        if (region === 'Fixed') {
            const fixedWrap: HTMLElement = this.getFixedWrap();
            if (!isNullOrUndefined(fixedWrap)) {
                return {
                    top: fixedWrap.scrollTop,
                    left: this.parent.enableRtl ? -fixedWrap.scrollLeft : fixedWrap.scrollLeft
                };
            }
            return { top: 0, left: 0 };
        }
        // AgendaList
        const agendaList: HTMLElement = this.getAgendaScrollElement();
        if (!isNullOrUndefined(agendaList)) {
            return {
                top: agendaList.scrollTop,
                left: this.parent.enableRtl ? -agendaList.scrollLeft : agendaList.scrollLeft
            };
        }
        return { top: 0, left: 0 };
    }

    // -----------------------------------------------------------------------
    // Public API: setScrollPosition
    // -----------------------------------------------------------------------

    /**
     * Sets the scroll offsets of a region.
     *
     * @param {SetScrollPositionOptions} options - The target position and options.
     */
    public setScrollPosition(options: SetScrollPositionOptions): void {
        if (!this.isContentReady()) {
            this.pendingRequest = options;
            return;
        }
        this.applySetScrollPosition(options);
    }

    private applySetScrollPosition(options: SetScrollPositionOptions): void {
        const region: ScrollRegion = options.region || 'Content';
        let el: HTMLElement | null = null;

        if (region === 'Content') {
            el = this.getContentWrap();
        } else if (region === 'Fixed') {
            el = this.getFixedWrap();
        } else {
            el = this.getAgendaScrollElement();
        }

        if (isNullOrUndefined(el)) { return; }

        const target: HTMLElement = el as HTMLElement;

        if (typeof options.left === 'number' && isFinite(options.left)) {
            const maxLeft: number = Math.max(0, target.scrollWidth - target.clientWidth);
            const clampedLeft: number = this.clampValue(options.left, maxLeft, 0);
            const domLeft: number = this.parent.enableRtl ? -clampedLeft : clampedLeft;
            if (Math.abs(target.scrollLeft - domLeft) >= SCROLL_TOLERANCE) {
                try { target.scrollLeft = domLeft; } catch (e) { /* ignore */ }
            }
        }

        if (typeof options.top === 'number' && isFinite(options.top)) {
            const maxTop: number = Math.max(0, target.scrollHeight - target.clientHeight);
            const clampedTop: number = this.clampValue(options.top, maxTop, 0);
            if (Math.abs(target.scrollTop - clampedTop) >= SCROLL_TOLERANCE) {
                try { target.scrollTop = clampedTop; } catch (e) { /* ignore */ }
            }
        }

        // Fire the event with cause = Programmatic
        const newPos: ScrollPosition = this.getScrollPosition(region);
        const cached: ScrollPosition | undefined = this.lastReported[region];
        if (!cached || this.isNewPosition(cached, newPos)) {
            this.pendingCause = 'Programmatic';
            this.maybeFireScrollChange(newPos, region);
        }
    }

    private clampValue(value: number, max: number, min: number): number {
        if (value < min) { return min; }
        if (value > max) { return max; }
        return value;
    }

    // -----------------------------------------------------------------------
    // Public API: scrollToTarget
    // -----------------------------------------------------------------------

    /**
     * Scrolls to a target date, resource, or event.
     *
     * @param {ScrollToTargetOptions} options - Target options.
     */
    public scrollToTarget(options: ScrollToTargetOptions): void {
        if (options.eventId) {
            this.scrollToEvent(options);
            return;
        }
        if (options.resourceId) {
            this.scrollToResourceTarget(options);
            return;
        }
        if (options.date) {
            this.scrollToDateTarget(options);
            return;
        }
    }

    // -----------------------------------------------------------------------
    // scrollToTarget: Date
    // -----------------------------------------------------------------------

    private scrollToDateTarget(options: ScrollToTargetOptions): void {
        const date: Date = options.date as Date;

        // Handle navigation if out of range
        if (options.navigate !== false && this.parent.activeView) {
            const startDate: Date = this.parent.activeView.getStartDate
                ? this.parent.activeView.getStartDate() : this.parent.activeView.renderDates[0];
            const endDate: Date = this.parent.activeView.getEndDate
                ? this.parent.activeView.getEndDate()
                : util.addDays(this.parent.activeView.renderDates[this.parent.activeView.renderDates.length - 1], 1);
            if (date < startDate || date >= endDate) {
                this.pendingCause = 'Programmatic';
                this.parent.setProperties({ selectedDate: new Date(date.getTime()) }, true);
                return;
            }
        }

        // Use existing scrollTo for date/time
        this.pendingCause = 'Programmatic';
        const hour: string | null = this.getHourString(date);
        this.parent.scrollTo(hour as string, date);
    }

    private getHourString(date: Date): string | null {
        const view: string = this.parent.currentView;
        if (view === 'Year' || view === 'TimelineYear' || view === 'Agenda' || view === 'MonthAgenda') {
            return null;
        }
        const h: number = date.getHours();
        const m: number = date.getMinutes();
        const hStr: string = (h < 10 ? '0' : '') + h.toString();
        const mStr: string = (m < 10 ? '0' : '') + m.toString();
        return hStr + ':' + mStr;
    }

    // -----------------------------------------------------------------------
    // scrollToTarget: Resource
    // -----------------------------------------------------------------------

    private scrollToResourceTarget(options: ScrollToTargetOptions): void {
        if (this.parent.resourceBase && options.resourceId) {
            this.pendingCause = 'Programmatic';
            this.parent.scrollToResource(options.resourceId, options.groupName);
        }
    }

    // -----------------------------------------------------------------------
    // scrollToTarget: Event
    // -----------------------------------------------------------------------

    private scrollToEvent(options: ScrollToTargetOptions): void {
        const eventId: string | number = options.eventId as string | number;
        let eventData: Record<string, any> | null = null;

        // Search in processed events
        if (this.parent.eventsProcessed) {
            eventData = this.parent.eventsProcessed.find(
                (e: Record<string, any>) => e[this.parent.eventFields.id] === eventId
            ) || null;
        }

        // Search in block data
        if (!eventData && this.parent.blockData) {
            eventData = this.parent.blockData.find(
                (e: Record<string, any>) => e[this.parent.eventFields.id] === eventId
            ) || null;
        }

        if (!eventData) {
            if (options.eventStart) {
                // Navigate to the event's start date
                this.pendingCause = 'Programmatic';
                this.parent.setProperties({ selectedDate: new Date(options.eventStart.getTime()) }, true);
                return;
            }
            return;
        }

        // Find the event's start time and scroll to it
        const startTime: Date = new Date(eventData[this.parent.eventFields.startTime]);
        this.pendingCause = 'Programmatic';
        const hourStr: string | null = this.getHourString(startTime);
        this.parent.scrollTo(hourStr as string, startTime);
    }

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------

    /**
     * Gets the content-wrap element.
     *
     * @returns {HTMLElement} The content-wrap DOM element.
     */
    private getContentWrap(): HTMLElement {
        if (!this.parent || !this.parent.element) { return null as any; }
        return this.parent.element.querySelector('.' + cls.CONTENT_WRAP_CLASS) as HTMLElement;
    }

    /**
     * The fixed (resource column) region used in timeline views.
     *
     * @returns {HTMLElement | null} The fixed region element, or null when it is not rendered.
     */
    private getFixedWrap(): HTMLElement | null {
        if (!this.parent || !this.parent.element) { return null; }
        return this.parent.element.querySelector('.' + cls.RESOURCE_COLUMN_WRAP_CLASS) as HTMLElement;
    }

    /**
     * The Agenda list scroll element inside MonthAgenda.
     * In MonthAgenda, the content-wrap's first child (the wrapper-container) has its own scroll.
     *
     * @returns {HTMLElement | null} The scrollable wrapper container element, or null.
     */
    private getAgendaScrollElement(): HTMLElement | null {
        const contentWrap: HTMLElement = this.getContentWrap();
        if (isNullOrUndefined(contentWrap)) { return null; }
        const firstChild: HTMLElement = contentWrap.firstElementChild as HTMLElement;
        if (!isNullOrUndefined(firstChild) && firstChild.classList.contains(cls.WRAPPER_CONTAINER_CLASS)) {
            return firstChild;
        }
        return null;
    }

    private isContentReady(): boolean {
        return !isNullOrUndefined(this.getContentWrap());
    }

    /**
     * Destroy the scroll tracker module.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        if (this.isDestroyed) { return; }
        this.isDestroyed = true;
        this.removeEventListener();
        this.detachScrollListeners();
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        if (this.settleTimerId !== null) {
            clearTimeout(this.settleTimerId);
            this.settleTimerId = null;
        }
        this.lastReported = {};
        this.pendingRequest = null;
        this.pendingCause = null;
    }
}
