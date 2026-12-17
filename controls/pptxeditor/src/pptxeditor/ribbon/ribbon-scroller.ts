/**
 * Phone ribbon scrolling: the commands of a tab stay in one line that scrolls sideways, with a "previous" and a "next" arrow at its
 * ends (as in the Spreadsheet editor), instead of folding groups into "..." buttons.
 *
 * @module @syncfusion/ej2-pptxeditor/ribbon
 *
 * EJ2's Ribbon folds groups into overflow buttons when its own element is narrower than the commands. So on a phone the ribbon
 * element is kept wide enough for every command and sits inside a viewport that scrolls; the arrows move that viewport. The tab
 * headers (File, Home, ...) stay in view while the commands scroll.
 */

/** Width the ribbon element keeps on a phone so EJ2 never folds a group (the widest tab, Home in the Classic layout, fits). */
const WIDE_RIBBON_PX: number = 1400;

/** Extra room after the last group when scrolled to the end. */
const END_PADDING_PX: number = 12;

/** Share of the viewport one arrow press moves. */
const STEP_SHARE: number = 0.7;

/**
 * Labels the arrows announce.
 *
 * @private
 */
export interface RibbonScrollerLabels {
    /** Label of the previous arrow. */
    readonly previous: string;
    /** Label of the next arrow. */
    readonly next: string;
}

/**
 * Wraps the ribbon element in a horizontally scrolling viewport with previous / next arrows.
 *
 * @private
 */
export class RibbonScroller {
    private readonly ribbon: HTMLElement;
    private readonly labels: RibbonScrollerLabels;
    private root: HTMLElement | null = null;
    private viewport: HTMLElement | null = null;
    private previous: HTMLButtonElement | null = null;
    private next: HTMLButtonElement | null = null;
    private placeholder: Comment | null = null;
    private resizeObserver: ResizeObserver | null = null;
    private mutationObserver: MutationObserver | null = null;
    private frame: number | undefined;
    private readonly cleanups: Array<() => void> = [];

    /**
     * @param {HTMLElement} ribbon - The ribbon element (the EJ2 Ribbon is rendered into it)
     * @param {RibbonScrollerLabels} labels - Accessible names of the arrows
     */
    public constructor(ribbon: HTMLElement, labels: RibbonScrollerLabels) {
        this.ribbon = ribbon;
        this.labels = labels;
    }

    /**
     * Puts the ribbon element into the scrolling viewport. Idempotent.
     *
     * @returns {void}
     */
    public attach(): void {
        if (this.root || !this.ribbon.parentNode) {
            return;
        }
        const root: HTMLElement = document.createElement('div');
        root.className = 'ej2-pptx-ribbon-scroller';
        const viewport: HTMLElement = document.createElement('div');
        viewport.className = 'ej2-pptx-ribbon-scroller__viewport';
        const previous: HTMLButtonElement = this.createArrow('previous');
        const next: HTMLButtonElement = this.createArrow('next');
        const parent: Node = this.ribbon.parentNode;
        const placeholder: Comment = document.createComment('ribbon');
        parent.insertBefore(placeholder, this.ribbon);
        parent.insertBefore(root, placeholder);
        root.appendChild(viewport);
        root.appendChild(previous);
        root.appendChild(next);
        viewport.appendChild(this.ribbon);
        this.ribbon.classList.add('ej2-pptx-ribbon--scrolling');
        this.ribbon.style.minWidth = WIDE_RIBBON_PX + 'px';
        this.root = root;
        this.viewport = viewport;
        this.previous = previous;
        this.next = next;
        this.placeholder = placeholder;
        const onScroll: () => void = (): void => this.update();
        viewport.addEventListener('scroll', onScroll);
        this.cleanups.push((): void => viewport.removeEventListener('scroll', onScroll));
        const onResize: () => void = (): void => this.updateSoon();
        window.addEventListener('resize', onResize);
        this.cleanups.push((): void => window.removeEventListener('resize', onResize));
        // A tab switch or a click that changes the commands shown (a menu, a layout switch) re-measures after EJ2 has painted.
        const onClick: () => void = (): void => this.updateSoon();
        this.ribbon.addEventListener('click', onClick);
        this.cleanups.push((): void => this.ribbon.removeEventListener('click', onClick));
        if (typeof ResizeObserver !== 'undefined') {
            this.resizeObserver = new ResizeObserver((): void => this.updateSoon());
            this.resizeObserver.observe(viewport);
        }
        // EJ2 lays a tab out a moment after it is selected (and again when its groups are sized): follow that as it happens, so the
        // arrows are right as soon as the commands are, not after a delay.
        if (typeof MutationObserver !== 'undefined') {
            this.mutationObserver = new MutationObserver((): void => this.updateSoon());
            this.mutationObserver.observe(this.ribbon, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
        }
        this.updateSoon();
    }

    /**
     * Takes the ribbon element out of the viewport again (the phone layout ended or the ribbon is rebuilt).
     *
     * @returns {void}
     */
    public detach(): void {
        this.cleanups.splice(0).forEach((cleanup: () => void): void => cleanup());
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        if (this.mutationObserver) {
            this.mutationObserver.disconnect();
            this.mutationObserver = null;
        }
        if (this.frame !== undefined) {
            window.cancelAnimationFrame(this.frame);
            this.frame = undefined;
        }
        this.ribbon.classList.remove('ej2-pptx-ribbon--scrolling');
        this.ribbon.style.minWidth = '';
        if (this.placeholder && this.placeholder.parentNode) {
            this.placeholder.parentNode.insertBefore(this.ribbon, this.placeholder);
            this.placeholder.parentNode.removeChild(this.placeholder);
        }
        if (this.root && this.root.parentNode) {
            this.root.parentNode.removeChild(this.root);
        }
        this.root = this.viewport = this.previous = this.next = this.placeholder = null;
    }

    /**
     * Whether the ribbon element sits in the viewport.
     *
     * @returns {boolean} True while attached
     */
    public get isAttached(): boolean {
        return this.root !== null;
    }

    /**
     * Another tab was selected: its commands start at the left edge.
     *
     * @returns {void}
     */
    public tabChanged(): void {
        if (this.viewport) {
            this.viewport.scrollLeft = 0;
        }
        this.update();
        this.updateSoon();
        // Follow-ups for a tab that is still being laid out.
        [60, 160, 320, 600].forEach((delay: number): void => {
            window.setTimeout((): void => this.update(), delay);
        });
    }

    /**
     * Measures again after the next paint (EJ2 lays a tab out a moment after it is selected).
     *
     * @returns {void}
     */
    public updateSoon(): void {
        if (this.frame !== undefined) {
            return;
        }
        this.frame = window.requestAnimationFrame((): void => {
            this.frame = undefined;
            this.update();
        });
    }

    private createArrow(kind: 'previous' | 'next'): HTMLButtonElement {
        const button: HTMLButtonElement = document.createElement('button');
        button.type = 'button';
        button.className = 'ej2-pptx-ribbon-scroller__arrow ej2-pptx-ribbon-scroller__arrow--' + kind;
        button.setAttribute('aria-label', kind === 'previous' ? this.labels.previous : this.labels.next);
        button.appendChild(document.createElement('span')).className = 'ej2-pptx-ribbon-scroller__icon';
        button.addEventListener('click', (): void => this.step(kind === 'previous' ? -1 : 1));
        return button;
    }

    /**
     * How far the commands can scroll: to the right edge of the last group of the shown tab, so a short tab does not scroll into the
     * blank part of the wide ribbon.
     *
     * @returns {number} Largest scroll position in pixels
     */
    private maxScroll(): number {
        const viewport: HTMLElement | null = this.viewport;
        if (!viewport) {
            return 0;
        }
        const item: Element | null = this.ribbon.querySelector('.e-content .e-item.e-active .e-ribbon-tab-item');
        if (!item) {
            return 0;
        }
        const groups: HTMLElement[] = Array.from(item.querySelectorAll(':scope > .e-ribbon-group')) as HTMLElement[];
        const base: number = viewport.getBoundingClientRect().left - viewport.scrollLeft;
        let right: number = 0;
        groups.forEach((group: HTMLElement): void => {
            const box: ClientRect | DOMRect = group.getBoundingClientRect();
            if (box.width > 0) {
                right = Math.max(right, box.right - base);
            }
        });
        return Math.max(0, Math.ceil(right + END_PADDING_PX - viewport.clientWidth));
    }

    private step(direction: number): void {
        const viewport: HTMLElement | null = this.viewport;
        if (!viewport) {
            return;
        }
        const target: number = Math.max(0, Math.min(this.maxScroll(), viewport.scrollLeft + direction * viewport.clientWidth * STEP_SHARE));
        if (typeof viewport.scrollTo === 'function') {
            viewport.scrollTo({ left: target, behavior: 'smooth' });
        } else {
            viewport.scrollLeft = target;
        }
    }

    /**
     * Shows each arrow only while there is more to scroll in its direction, and keeps the scroll inside the commands.
     *
     * @returns {void}
     */
    public update(): void {
        const viewport: HTMLElement | null = this.viewport;
        if (!viewport || !this.previous || !this.next || !this.root) {
            return;
        }
        const max: number = this.maxScroll();
        if (viewport.scrollLeft > max) {
            viewport.scrollLeft = max;
        }
        // The arrows sit on the command row, below the tab headers.
        const content: HTMLElement | null = this.ribbon.querySelector('.e-content');
        if (content) {
            const top: number = content.getBoundingClientRect().top - this.root.getBoundingClientRect().top;
            this.root.style.setProperty('--ej2-pptx-ribbon-arrow-top', Math.max(0, Math.round(top)) + 'px');
            this.root.style.setProperty('--ej2-pptx-ribbon-arrow-height', Math.round(content.getBoundingClientRect().height) + 'px');
        }
        this.root.style.setProperty('--ej2-pptx-ribbon-view-width', viewport.clientWidth + 'px');
        this.previous.hidden = viewport.scrollLeft <= 1;
        this.next.hidden = viewport.scrollLeft >= max - 1;
    }
}
