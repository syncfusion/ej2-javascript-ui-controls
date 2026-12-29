/**
 * ScrollController (source spec 12-core-runtime.md §4): prompt anchoring, follow mode and the jump-button state.
 * Follow mode turns off only on user intent; programmatic scrolls never change it.
 */
import { reducedMotion, observeResize, ResizeObserverLike } from './util';

export type Indicator = 'hidden' | 'generating' | 'new' | 'idle';

const END_THRESHOLD: number = 28;
const ANCHOR_OFFSET: number = 16;
const NEW_RESPONSE_OFFSET: number = 12;

export interface ScrollControllerOptions {
    viewport: HTMLElement;
    spacer: HTMLElement;
    /** Finds the element of a message by id. */
    findMessage: (id: string) => HTMLElement;
    /** Last assistant message element. */
    lastAssistant: () => HTMLElement;
    /** True while a run is active for the shown thread. */
    isRunning: () => boolean;
    /** True when the thread has messages. */
    hasMessages: () => boolean;
    /** Called when the indicator changes. */
    onIndicator: (state: Indicator) => void;
    /** False keeps the jump button hidden (`enableScrollToBottom`); follow mode still works. */
    enabled: () => boolean;
}

export class ScrollController {
    public follow: boolean = true;
    public anchorId: string = null;
    public unread: boolean = false;
    public indicator: Indicator = 'hidden';
    private programmaticUntil: number = 0;
    private dragging: boolean = false;
    private lastTop: number = 0;
    private o: ScrollControllerOptions;
    private ro: ResizeObserverLike;
    private handlers: { [name: string]: EventListener } = {};
    private raf: number = 0;

    private spacerHeight: number = -1;

    constructor(options: ScrollControllerOptions, content: HTMLElement) {
        this.o = options;
        const vp: HTMLElement = options.viewport;
        this.handlers.wheel = (e: Event): void => {
            if ((e as WheelEvent).deltaY < 0) {
                this.follow = false;
                requestAnimationFrame((): void => this.release());
            }
        };
        this.handlers.touchmove = (): void => {
            this.follow = false;
            requestAnimationFrame((): void => this.release());
        };
        this.handlers.keydown = (e: Event): void => {
            const text: string = (e as KeyboardEvent).key;
            if (text === 'ArrowUp' || text === 'PageUp' || text === 'Home') {
                this.follow = false;
            }
        };
        this.handlers.pointerdown = (e: Event): void => {
            if (e.target === vp) {
                this.dragging = true;
            }
        };
        this.handlers.pointerup = (): void => {
            this.dragging = false;
        };
        this.handlers.scroll = (): void => {
            const runtimeState: number = vp.scrollTop;
            if (performance.now() >= this.programmaticUntil) {
                if (this.dragging && runtimeState < this.lastTop - 2) {
                    this.follow = false;
                }
                if (this.atEnd()) {
                    this.follow = true;
                }
            }
            this.lastTop = runtimeState;
            this.updateIndicator();
        };
        vp.addEventListener('wheel', this.handlers.wheel, { passive: true } as AddEventListenerOptions);
        vp.addEventListener('touchmove', this.handlers.touchmove, { passive: true } as AddEventListenerOptions);
        vp.addEventListener('keydown', this.handlers.keydown);
        vp.addEventListener('pointerdown', this.handlers.pointerdown);
        window.addEventListener('pointerup', this.handlers.pointerup);
        vp.addEventListener('scroll', this.handlers.scroll, { passive: true } as AddEventListenerOptions);
        this.ro = observeResize((): void => this.contentChanged());
        if (this.ro) {
            this.ro.observe(vp);
            this.ro.observe(content);
        }
    }

    private release(): void {
        if (!this.atEnd()) {
            this.follow = false;
        }
        this.updateIndicator();
    }

    /**
     * Stops following the stream when the reader is not at the end. Called before the reader opens or closes a section, so the
     * layout change that follows does not pull the view to the bottom while a response is still running.
     *
     * @returns {void}
     */
    public pauseFollow(): void {
        if (!this.atEnd()) {
            this.follow = false;
        }
    }

    /**
     * Bottom of the real content (the spacer's offsetTop).
     *
     * @returns {number} Offset in pixels.
     */
    public contentBottom(): number {
        return this.o.spacer.offsetTop;
    }

    /**
     * True when the end of the thread is visible.
     *
     * @returns {boolean} At end.
     */
    public atEnd(): boolean {
        const vp: HTMLElement = this.o.viewport;
        return this.contentBottom() - (vp.scrollTop + vp.clientHeight) < END_THRESHOLD;
    }

    private scrollTo(top: number, smooth: boolean): void {
        const enabled: boolean = smooth && !reducedMotion();
        this.programmaticUntil = performance.now() + (enabled ? 700 : 60);
        const vp: HTMLElement = this.o.viewport;
        if (vp.scrollTo) {
            vp.scrollTo({ top: Math.max(0, top), behavior: enabled ? 'smooth' : 'auto' } as ScrollToOptions);
        } else {
            vp.scrollTop = Math.max(0, top);
        }
    }

    private endTop(): number {
        return this.contentBottom() - this.o.viewport.clientHeight + 20;
    }

    /**
     * Recomputes the reserved space below the content.
     *
     * @returns {void}
     */
    public updateSpacer(): void {
        let height: number = 0;
        if (this.anchorId) {
            const element: HTMLElement = this.o.findMessage(this.anchorId);
            if (element) {
                height = Math.max(0, this.o.viewport.clientHeight - (this.o.spacer.offsetTop - element.offsetTop) - 20);
            }
        }
        const vp: HTMLElement = this.o.viewport;
        if (height > 0 && this.spacerHeight !== height) {
            const before: number = vp.clientHeight;
            this.applySpacer(height);
            // A viewport without a bounded height grows with the spacer, which would feed the next measurement.
            if (vp.clientHeight !== before) {
                height = 0;
            }
        }
        this.applySpacer(height);
    }

    private applySpacer(height: number): void {
        if (this.spacerHeight === height) {
            return;
        }
        this.spacerHeight = height;
        this.o.spacer.style.setProperty('--e-assist-spacer-height', height + 'px');
        this.o.spacer.style.height = height + 'px';
    }

    /**
     * Anchors a new prompt at the top of the viewport (AV-SCRL-01).
     *
     * @param {string} messageId - Id of the prompt message.
     * @returns {void}
     */
    public anchor(messageId: string): void {
        this.anchorId = messageId;
        this.follow = true;
        requestAnimationFrame((): void => {
            this.updateSpacer();
            const element: HTMLElement = this.o.findMessage(messageId);
            if (element) {
                this.scrollTo(element.offsetTop - ANCHOR_OFFSET, true);
            }
            this.updateIndicator();
        });
    }

    /**
     * Called after every content change (coalesced to one per frame).
     *
     * @returns {void}
     */
    public contentChanged(): void {
        if (this.raf) {
            return;
        }
        this.raf = requestAnimationFrame((): void => {
            this.raf = 0;
            this.updateSpacer();
            if (this.follow && !this.atEnd() && this.o.isRunning()) {
                this.scrollTo(this.endTop(), false);
            }
            this.updateIndicator();
        });
    }

    /**
     * Called when a run finishes (AV-SCRL-02, AV-SCRL-04).
     *
     * @returns {void}
     */
    public runFinished(): void {
        this.updateSpacer();
        if (this.follow) {
            this.scrollTo(this.endTop(), false);
        } else if (!this.atEnd()) {
            this.unread = true;
        }
        this.updateIndicator(true);
    }

    /**
     * Instant scroll to the end after a thread switch.
     *
     * @returns {void}
     */
    public reset(): void {
        this.anchorId = null;
        this.follow = true;
        this.unread = false;
        this.updateSpacer();
        this.scrollTo(this.endTop(), false);
        this.updateIndicator(true);
    }

    /**
     * Jump button / Ctrl+↓ (AV-SCRL-03…05).
     *
     * @returns {void}
     */
    public jump(): void {
        if (this.indicator === 'new') {
            const latest: HTMLElement = this.o.lastAssistant();
            if (latest && latest.offsetTop - NEW_RESPONSE_OFFSET > this.o.viewport.scrollTop + 8) {
                this.scrollTo(latest.offsetTop - NEW_RESPONSE_OFFSET, true);
                this.follow = false;
                this.unread = false;
                setTimeout((): void => this.updateIndicator(true), 700);
                return;
            }
        }
        this.scrollTo(this.endTop(), true);
        this.follow = true;
        this.unread = false;
        setTimeout((): void => this.updateIndicator(), 720);
    }

    /**
     * Recomputes the jump-button state.
     *
     * @param {boolean} force - Notify even when the state did not change.
     * @returns {void}
     */
    public updateIndicator(force?: boolean): void {
        const visible: boolean = this.o.enabled() && this.o.hasMessages() && !this.atEnd();
        let state: Indicator;
        if (!visible) {
            state = 'hidden';
            this.unread = false;
        } else if (this.o.isRunning()) {
            state = 'generating';
        } else if (this.unread) {
            state = 'new';
        } else {
            state = 'idle';
        }
        if (state !== this.indicator || force) {
            this.indicator = state;
            this.o.onIndicator(state);
        }
    }

    public destroy(): void {
        const vp: HTMLElement = this.o.viewport;
        vp.removeEventListener('wheel', this.handlers.wheel);
        vp.removeEventListener('touchmove', this.handlers.touchmove);
        vp.removeEventListener('keydown', this.handlers.keydown);
        vp.removeEventListener('pointerdown', this.handlers.pointerdown);
        window.removeEventListener('pointerup', this.handlers.pointerup);
        vp.removeEventListener('scroll', this.handlers.scroll);
        if (this.ro) {
            this.ro.disconnect();
        }
        cancelAnimationFrame(this.raf);
    }
}
