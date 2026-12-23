/**
 * Comment gutter.
 *
 * The block indicators in the end gutter of the content (Figma images 1, 2
 * and 5): a comment icon with the open-thread count next to every block that
 * has open threads, and an icon without a count on the block under the pointer
 * (or the caret on touch). States: Default, Hovered, Pressed, Selected and
 * Disabled. The layer is a non-editable overlay outside the contenteditable,
 * repositioned on document changes, scroll and resize.
 */

import { Browser, EventHandler, L10n, addClass, createElement, detach, removeClass } from '@syncfusion/ej2-base';
import { Tooltip, TooltipEventArgs } from '@syncfusion/ej2-popups';
import * as cls from '../classes';

/**
 * Indicator data for one block.
 *
 * @hidden
 */
export interface GutterBlock {
    /** Block position. */
    pos: number;
    /** Block element in the content. */
    element: HTMLElement;
    /** Open-thread count; `0` for an add-comment indicator. */
    count: number;
}

/**
 * Callbacks the gutter uses.
 *
 * @hidden
 */
export interface CommentGutterHost {
    l10n: L10n;
    /** Blocks with open threads, keyed by position, with their elements. */
    getCountedBlocks(): GutterBlock[];
    /** Finds the block under a content element, or `null`. */
    findBlock(target: HTMLElement): { pos: number; element: HTMLElement; isEmpty: boolean } | null;
    /** Block of the caret, for touch. */
    getCaretBlock(): { pos: number; element: HTMLElement; isEmpty: boolean } | null;
    /** Block of the selected thread, or `-1`. */
    getActiveBlockPos(): number;
    /** Whether new comments can be added. */
    canModify(): boolean;
    /** Whether the editor is disabled. */
    isDisabled(): boolean;
    /** Indicator clicked. */
    onIndicatorClick(pos: number, indicator: HTMLElement): void;
}

/** Time the add-comment indicator stays after the pointer leaves its block, in ms. */
const HIDE_DELAY: number = 200;

/**
 * Comment gutter.
 *
 * @hidden
 */
export class CommentGutter {
    public element: HTMLElement;
    private host: CommentGutterHost;
    private container: HTMLElement;
    private content: HTMLElement;
    private indicators: Map<number, HTMLButtonElement> = new Map<number, HTMLButtonElement>();
    private hoverBlock: { pos: number; element: HTMLElement } | null = null;
    private hideTimer: number = 0;
    private tooltip: Tooltip;
    private frame: number = 0;
    private readonly isTouch: boolean = Browser.isDevice;

    /**
     * @param {HTMLElement} container - Content container (positioned) that holds the layer.
     * @param {HTMLElement} content - Editable content element.
     * @param {CommentGutterHost} host - Callbacks.
     */
    constructor(container: HTMLElement, content: HTMLElement, host: CommentGutterHost) {
        this.container = container;
        this.content = content;
        this.host = host;
        this.element = createElement('div', { className: cls.CLS_COMMENT_GUTTER, attrs: { contenteditable: 'false' } });
        this.container.appendChild(this.element);
        EventHandler.add(this.content, 'mousemove', this.onMouseMove, this);
        EventHandler.add(this.content, 'mouseleave', this.onMouseLeave, this);
        EventHandler.add(this.element, 'mouseenter', this.onGutterEnter, this);
        EventHandler.add(this.element, 'mouseleave', this.onMouseLeave, this);
        EventHandler.add(this.content, 'scroll', this.schedule, this);
        EventHandler.add(this.container, 'scroll', this.schedule, this);
        this.tooltip = new Tooltip({
            target: '.' + cls.CLS_COMMENT_INDICATOR,
            cssClass: 'e-rte-comment-indicator-tooltip',
            position: 'TopCenter',
            windowCollision: true,
            beforeRender: (args: TooltipEventArgs): void => {
                this.tooltip.content = (args.target as HTMLElement).getAttribute('aria-label');
            }
        });
        this.tooltip.appendTo(this.element);
    }

    /**
     * Updates the touch indicator to the block of the caret.
     *
     * @returns {void}
     */
    public onCaretMove(): void {
        if (!this.isTouch) {
            return;
        }
        const block: { pos: number; element: HTMLElement; isEmpty: boolean } | null = this.host.getCaretBlock();
        this.hoverBlock = block && !block.isEmpty && this.host.canModify() ? block : null;
        this.render();
    }

    /**
     * Schedules a re-render on the next frame.
     *
     * @returns {void}
     */
    public schedule(): void {
        if (this.frame) {
            return;
        }
        this.frame = requestAnimationFrame((): void => {
            this.frame = 0;
            this.render();
        });
    }

    /**
     * Renders every indicator.
     *
     * @returns {void}
     */
    public render(): void {
        const blocks: GutterBlock[] = this.host.getCountedBlocks();
        const seen: { [pos: number]: boolean } = {};
        const activePos: number = this.host.getActiveBlockPos();
        for (let i: number = 0; i < blocks.length; i++) {
            seen[blocks[i as number].pos] = true;
            this.place(blocks[i as number], activePos);
        }
        if (this.hoverBlock && !seen[this.hoverBlock.pos] && this.hoverBlock.element.isConnected && this.host.canModify()) {
            seen[this.hoverBlock.pos] = true;
            this.place({ pos: this.hoverBlock.pos, element: this.hoverBlock.element, count: 0 }, activePos);
        }
        this.indicators.forEach((button: HTMLButtonElement, pos: number): void => {
            if (!seen[pos as number]) {
                detach(button);
                this.indicators.delete(pos);
            }
        });
    }

    /**
     * Returns the indicator of a block, rendering it if needed.
     *
     * @param {number} pos - Block position.
     * @param {HTMLElement} blockElement - Block element.
     * @returns {HTMLElement} Indicator.
     */
    public ensureIndicator(pos: number, blockElement: HTMLElement): HTMLElement {
        let button: HTMLButtonElement = this.indicators.get(pos);
        if (!button && blockElement) {
            this.hoverBlock = { pos: pos, element: blockElement };
            this.render();
            button = this.indicators.get(pos);
        }
        return button || null;
    }

    /**
     * Destroys the layer.
     *
     * @returns {void}
     */
    public destroy(): void {
        clearTimeout(this.hideTimer);
        if (this.frame) {
            cancelAnimationFrame(this.frame);
        }
        EventHandler.remove(this.content, 'mousemove', this.onMouseMove);
        EventHandler.remove(this.content, 'mouseleave', this.onMouseLeave);
        EventHandler.remove(this.element, 'mouseenter', this.onGutterEnter);
        EventHandler.remove(this.element, 'mouseleave', this.onMouseLeave);
        EventHandler.remove(this.content, 'scroll', this.schedule);
        EventHandler.remove(this.container, 'scroll', this.schedule);
        this.tooltip.destroy();
        this.indicators.clear();
        detach(this.element);
    }

    // ── Rendering ───────────────────────────────────────────────────────

    private place(block: GutterBlock, activePos: number): void {
        const l10n: L10n = this.host.l10n;
        const rect: DOMRect = block.element.getBoundingClientRect() as DOMRect;
        if (!rect.height && !rect.width) {
            return;
        }
        let button: HTMLButtonElement = this.indicators.get(block.pos);
        if (!button) {
            button = createElement('button', {
                className: 'e-btn e-flat e-small ' + cls.CLS_COMMENT_INDICATOR,
                attrs: { type: 'button', 'data-block-pos': String(block.pos) }
            }) as HTMLButtonElement;
            button.appendChild(createElement('span', { className: 'e-icons', attrs: { 'aria-hidden': 'true' } }));
            button.appendChild(createElement('span', { className: cls.CLS_COMMENT_INDICATOR_COUNT }));
            EventHandler.add(button, 'mousedown', (e: MouseEvent): void => {
                // Keep the editor selection while the indicator is pressed.
                e.preventDefault();
            }, this);
            EventHandler.add(button, 'click', (e: MouseEvent): void => {
                e.stopPropagation();
                this.host.onIndicatorClick(Number(button.getAttribute('data-block-pos')), button);
            }, this);
            this.element.appendChild(button);
            this.indicators.set(block.pos, button);
        }
        button.setAttribute('data-block-pos', String(block.pos));
        // A block without comments shows the add-comment icon; a block with comments shows the thread icon.
        const icon: HTMLElement = button.querySelector('.e-icons') as HTMLElement;
        addClass([icon], block.count === 0 ? 'e-comment-add' : 'e-multiple-comment');
        removeClass([icon], block.count === 0 ? 'e-multiple-comment' : 'e-comment-add');
        const countElement: HTMLElement = button.querySelector('.' + cls.CLS_COMMENT_INDICATOR_COUNT) as HTMLElement;
        countElement.textContent = block.count > 0 ? String(block.count) : '';
        const label: string = block.count === 0 ? l10n.getConstant('addComment')
            : (block.count === 1 ? l10n.getConstant('commentCountOne') : l10n.getConstant('commentCount').replace('{0}', String(block.count)));
        button.setAttribute('aria-label', label);
        const disabled: boolean = this.host.isDisabled();
        button.disabled = disabled;
        if (disabled) {
            addClass([button], 'e-disabled');
        } else {
            removeClass([button], 'e-disabled');
        }
        if (block.pos === activePos) {
            addClass([button], cls.CLS_COMMENT_INDICATOR_SELECTED);
            button.setAttribute('aria-pressed', 'true');
        } else {
            removeClass([button], cls.CLS_COMMENT_INDICATOR_SELECTED);
            button.setAttribute('aria-pressed', 'false');
        }
        if (block.count === 0) {
            addClass([button], cls.CLS_COMMENT_INDICATOR_HOVER);
        } else {
            removeClass([button], cls.CLS_COMMENT_INDICATOR_HOVER);
        }
        const containerRect: DOMRect = this.container.getBoundingClientRect() as DOMRect;
        const lineHeight: number = parseFloat(getComputedStyle(block.element).lineHeight) || rect.height;
        const buttonHeight: number = button.offsetHeight || 24;
        const top: number = rect.top - containerRect.top + this.container.scrollTop +
            Math.max(0, (Math.min(lineHeight, rect.height) - buttonHeight) / 2);
        button.style.top = top + 'px';
        const visible: boolean = rect.bottom > containerRect.top && rect.top < containerRect.bottom;
        button.style.visibility = visible ? '' : 'hidden';
    }

    // ── Pointer ─────────────────────────────────────────────────────────

    private onMouseMove(e: MouseEvent): void {
        if (this.isTouch) {
            return;
        }
        const block: { pos: number; element: HTMLElement; isEmpty: boolean } | null =
            this.host.findBlock(e.target as HTMLElement);
        if (!block || block.isEmpty || !this.host.canModify()) {
            this.scheduleHide();
            return;
        }
        clearTimeout(this.hideTimer);
        if (!this.hoverBlock || this.hoverBlock.pos !== block.pos) {
            this.hoverBlock = { pos: block.pos, element: block.element };
            this.render();
        }
    }

    private onMouseLeave(e: MouseEvent): void {
        const next: Node = e.relatedTarget as Node;
        if (next && this.element.contains(next)) {
            return;
        }
        this.scheduleHide();
    }

    private onGutterEnter(): void {
        clearTimeout(this.hideTimer);
    }

    private scheduleHide(): void {
        if (!this.hoverBlock) {
            return;
        }
        clearTimeout(this.hideTimer);
        this.hideTimer = window.setTimeout((): void => {
            this.hoverBlock = null;
            this.render();
        }, HIDE_DELAY);
    }
}
