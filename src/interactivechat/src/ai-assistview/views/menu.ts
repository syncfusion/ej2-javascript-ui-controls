/**
 * Floating surfaces built on the EJ2 Popup: `Floating` (anchored container) and `Menu`
 * (`components.md` §1.12) with the menu keyboard model.
 */
import { Popup } from '@syncfusion/ej2-popups';
import { h, icon, clear, Child } from '../dom/util';

export type Placement = 'top' | 'bottom';
export type Align = 'start' | 'end' | 'center';

export interface FloatingOptions {
    place?: Placement;
    align?: Align;
    gap?: number;
    zIndex?: number;
    rtl?: boolean;
}

/**
 * Anchored floating element (menus, popovers, hover cards, selection button).
 */
export class Floating {
    public readonly element: HTMLElement;
    public anchor: HTMLElement = null;
    private popup: Popup;
    private align: Align = 'start';
    private rtl: boolean = false;
    private top: boolean = false;
    private gap: number = 6;

    /**
     * @param {HTMLElement} portal - Container of floating elements.
     * @param {string} cls - CSS classes.
     * @param {Object} attrs - Attributes.
     * @param {string} tag - Element to create: `div` (default) or `button` (a floating control such as Quote in reply).
     */
    constructor(portal: HTMLElement, cls: string, attrs?: { [k: string]: string }, tag?: 'div' | 'button') {
        this.element = h(tag || 'div', cls, attrs);
        this.element.hidden = true;
        portal.appendChild(this.element);
    }

    /**
     * True while shown.
     *
     * @returns {boolean} True while shown.
     */
    public get isOpen(): boolean {
        return !this.element.hidden;
    }

    /**
     * Shows the element next to an anchor.
     *
     * @param {HTMLElement} anchor - Element to position against.
     * @param {FloatingOptions} o - Placement options.
     * @returns {void}
     */
    public open(anchor: HTMLElement, o?: FloatingOptions): void {
        o = o || {};
        this.anchor = anchor;
        const align: Align = o.align || 'start';
        const rtl: boolean = !!o.rtl;
        const x: string = align === 'center' ? 'center' : ((align === 'end') !== rtl ? 'right' : 'left');
        const top: boolean = o.place === 'top';
        const gap: number = o.gap === undefined ? 6 : o.gap;
        this.element.hidden = false;
        if (this.popup) {
            this.popup.destroy();
        }
        this.popup = new Popup(this.element, {
            relateTo: anchor, position: { X: x, Y: top ? 'top' : 'bottom' }, offsetY: top ? -gap : gap,
            collision: { X: 'fit', Y: 'flip' }, zIndex: o.zIndex || 70, targetType: 'relative', actionOnScroll: 'none', enableRtl: rtl
        });
        this.popup.show();
        this.align = align;
        this.rtl = rtl;
        this.top = top;
        this.gap = gap;
        this.alignHorizontal(anchor, align, rtl);
        this.alignVertical(anchor);
        this.clampHorizontal();
        // Content can still settle after the first layout (fonts, icons, text wrapping at the final width): place it once
        // more in the next frame, so a popover that grew never covers its anchor.
        if (typeof requestAnimationFrame === 'function') {
            const popup: Popup = this.popup;
            requestAnimationFrame((): void => {
                if (this.popup === popup && this.isOpen) {
                    this.alignVertical(this.anchor);
                    this.clampHorizontal();
                }
            });
        }
    }

    /**
     * Aligns the element's start or end edge with the anchor's (mirrored in RTL). The EJ2 Popup places a `right`
     * aligned element after the anchor's right edge, so the edge is set here from the measured widths. The layout width and
     * the centre of the drawn box are used, so a running pop-in transform (or none, with reduced motion) does not change it.
     *
     * @param {HTMLElement} anchor - Anchor element.
     * @param {Align} align - Alignment.
     * @param {boolean} rtl - Right-to-left.
     * @returns {void}
     */
    private alignHorizontal(anchor: HTMLElement, align: Align, rtl: boolean): void {
        if (align === 'center') {
            return;
        }
        const item: ClientRect = anchor.getBoundingClientRect();
        const result: ClientRect = this.element.getBoundingClientRect();
        const index: number = this.element.offsetWidth || result.width;
        const right: boolean = (align === 'end') !== rtl;
        const want: number = right ? item.right - index : item.left;
        const now: number = (result.left + result.right) / 2 - index / 2;
        const dx: number = want - now;
        if (Math.abs(dx) > 0.5) {
            this.element.style.left = (parseFloat(this.element.style.left || '0') + dx) + 'px';
        }
    }

    /**
     * Places the element `gap` px above (or below) the anchor from its layout height. The EJ2 Popup measures the height once,
     * when it is shown; an element that grows afterwards would otherwise cover its anchor. Like the Popup, it flips to the
     * other side when the preferred side has no room. The layout position is used, so a running pop-in transform does
     * not change it.
     *
     * @param {HTMLElement} anchor - Anchor element.
     * @returns {void}
     */
    private alignVertical(anchor: HTMLElement): void {
        if (!anchor || !document.body.contains(anchor)) {
            return;
        }
        const item2: ClientRect = anchor.getBoundingClientRect();
        const index2: number = this.element.offsetHeight;
        const vh: number = document.documentElement.clientHeight;
        const above: number = item2.top - this.gap - index2;
        const below: number = item2.bottom + this.gap;
        const fitsAbove: boolean = above >= 8;
        const fitsBelow: boolean = below + index2 <= vh - 8;
        const want: number = this.top ? (fitsAbove || !fitsBelow ? above : below) : (fitsBelow || !fitsAbove ? below : above);
        const parent: HTMLElement = this.element.offsetParent as HTMLElement;
        const origin: number = parent ? parent.getBoundingClientRect().top + parent.clientTop - parent.scrollTop : 0;
        const now: number = origin + this.element.offsetTop;
        const dy: number = want - now;
        if (Math.abs(dy) > 0.5) {
            this.element.style.top = (parseFloat(this.element.style.top || '0') + dy) + 'px';
        }
    }

    /**
     * Keeps the element 16 px from the viewport edges (components.md §1.12).
     *
     * @returns {void}
     */
    private clampHorizontal(): void {
        const result2: ClientRect = this.element.getBoundingClientRect();
        const vw: number = document.documentElement.clientWidth;
        const vh: number = document.documentElement.clientHeight;
        if (result2.bottom > vh - 8 || result2.top < 8) {
            this.element.style.top = Math.max(8, Math.min(result2.top, vh - 8 - result2.height)) + 'px';
        }
        let dx: number = 0;
        if (result2.right > vw - 16) {
            dx = vw - 16 - result2.right;
        }
        if (result2.left + dx < 16) {
            dx = 16 - result2.left;
        }
        if (dx) {
            this.element.style.left = (parseFloat(this.element.style.left || '0') + dx) + 'px';
        }
    }

    /**
     * Re-positions after content changes.
     *
     * @returns {void}
     */
    public refresh(): void {
        if (this.popup && this.isOpen) {
            this.popup.refreshPosition(this.anchor, true);
            this.alignHorizontal(this.anchor, this.align, this.rtl);
            this.alignVertical(this.anchor);
            this.clampHorizontal();
        }
    }

    /**
     * Hides the element.
     *
     * @returns {void}
     */
    public close(): void {
        if (this.popup) {
            this.popup.destroy();
            this.popup = null;
        }
        this.element.hidden = true;
        this.element.removeAttribute('style');
        this.anchor = null;
    }

    public destroy(): void {
        this.close();
        if (this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
    }
}

export interface MenuItem {
    id?: string;
    label?: string;
    description?: string;
    icon?: string;
    lead?: Node;
    end?: Child;
    checked?: boolean;
    role?: 'menuitem' | 'menuitemradio' | 'menuitemcheckbox' | 'option';
    disabled?: boolean;
    danger?: boolean;
    section?: string;
    separator?: boolean;
    keepOpen?: boolean;
}

export interface MenuOptions extends FloatingOptions {
    items: MenuItem[];
    onSelect: (item: MenuItem, event: Event) => void;
    minWidth?: number;
    label?: string;
    onClose?: () => void;
    /** Custom content instead of items (theme picker). */
    content?: HTMLElement;
    restoreFocus?: boolean;
}

/**
 * Menu (`components.md` §1.12). One instance is reused for every menu of a view.
 */
export class Menu {
    private floating: Floating;
    private portal: HTMLElement;
    private opts: MenuOptions;
    private items: MenuItem[] = [];
    private buttons: HTMLElement[] = [];
    private docDown: (e: Event) => void;
    private keydown: (e: KeyboardEvent) => void;

    constructor(portal: HTMLElement) {
        this.portal = portal;
        this.floating = new Floating(portal, 'e-assist-menu e-assist-pop', { role: 'menu' });
        if (this.floating.element.parentNode) {
            this.floating.element.parentNode.removeChild(this.floating.element);
        }
        this.floating.element.addEventListener('click', (e: Event): void => this.onClick(e));
        this.keydown = (e: KeyboardEvent): void => this.onKey(e);
        this.floating.element.addEventListener('keydown', this.keydown);
        this.docDown = (e: Event): void => {
            const t: Node = e.target as Node;
            if (this.floating.isOpen && !this.floating.element.contains(t) && !(this.floating.anchor && this.floating.anchor.contains(t))) {
                this.close(false);
            }
        };
        document.addEventListener('mousedown', this.docDown, true);
    }

    /**
     * True while open.
     *
     * @returns {boolean} True while open.
     */
    public get isOpen(): boolean {
        return this.floating.isOpen;
    }

    /**
     * Anchor of the open menu.
     *
     * @returns {HTMLElement} Anchor, or null when closed.
     */
    public get anchor(): HTMLElement {
        return this.floating.anchor;
    }

    /**
     * Menu element.
     *
     * @returns {HTMLElement} Menu element.
     */
    public get element(): HTMLElement {
        return this.floating.element;
    }

    /**
     * Opens (or toggles closed when the same anchor is open).
     *
     * @param {HTMLElement} anchor - Element the menu is anchored to.
     * @param {MenuOptions} o - Items, placement and callbacks.
     * @returns {void}
     */
    public open(anchor: HTMLElement, o: MenuOptions): void {
        if (this.floating.isOpen && this.floating.anchor === anchor) {
            this.close(true);
            return;
        }
        this.close(false);
        this.opts = o;
        this.render();
        if (!this.floating.element.parentNode) {
            this.portal.appendChild(this.floating.element);
        }
        anchor.setAttribute('aria-expanded', 'true');
        this.floating.open(anchor, o);
        const checked: HTMLElement = this.floating.element.querySelector('[aria-checked="true"]');
        const target: HTMLElement = checked || this.buttons[0];
        if (target) {
            target.focus({ preventScroll: true } as FocusOptions);
        }
    }

    /**
     * Re-renders in place (check items that keep the menu open).
     *
     * @param {MenuItem[]} items - Replacement items; omitted keeps the current ones.
     * @returns {void}
     */
    public rerender(items?: MenuItem[]): void {
        if (!this.isOpen) {
            return;
        }
        if (items) {
            this.opts.items = items;
        }
        const focused: number = this.buttons.indexOf(document.activeElement as HTMLElement);
        this.render();
        const element2: HTMLElement = this.buttons[Math.max(0, focused)];
        if (element2) {
            element2.focus({ preventScroll: true } as FocusOptions);
        }
    }

    private render(): void {
        const el: HTMLElement = this.floating.element;
        clear(el);
        if (this.opts.label) {
            el.setAttribute('aria-label', this.opts.label);
        } else {
            el.removeAttribute('aria-label');
        }
        if (this.opts.minWidth) {
            el.style.minWidth = this.opts.minWidth + 'px';
        } else {
            el.style.removeProperty('min-width');
        }
        this.items = [];
        this.buttons = [];
        if (this.opts.content) {
            el.appendChild(this.opts.content);
            this.buttons = Array.prototype.slice.call(el.querySelectorAll('button:not([disabled])'));
            return;
        }
        for (const it of this.opts.items) {
            if (it.separator) {
                el.appendChild(h('div', 'e-assist-menu-sep', { role: 'separator' }));
                continue;
            }
            if (it.section && !it.label) {
                el.appendChild(h('div', 'e-assist-menu-label', null, [it.section]));
                continue;
            }
            const role: string = it.role || 'menuitem';
            if (it.section) {
                el.appendChild(h('div', 'e-assist-menu-label', null, [it.section]));
            }
            const element3: HTMLElement = h('button', 'e-assist-menu-item', {
                type: 'button', role: role, disabled: !!it.disabled, 'data-index': this.items.length,
                'aria-checked': role === 'menuitemradio' || role === 'menuitemcheckbox' ? String(!!it.checked) : null,
                'data-variant': it.danger ? 'danger' : null
            });
            if (it.lead) {
                element3.appendChild(it.lead);
            } else if (it.icon) {
                element3.appendChild(h('span', 'e-assist-menu-icon', null, [icon(it.icon, 'sm')]));
            }
            if (it.description) {
                element3.appendChild(h('span', 'e-assist-menu-text', null, [it.label, h('small', null, null, [it.description])]));
            } else {
                element3.appendChild(h('span', 'e-assist-menu-text', null, [it.label]));
            }
            if (it.end) {
                element3.appendChild(h('span', 'e-assist-menu-end', null, [it.end]));
            }
            if (role === 'menuitemradio' || role === 'menuitemcheckbox') {
                element3.appendChild(icon('check', 'sm', 'e-assist-menu-check'));
            }
            this.items.push(it);
            el.appendChild(element3);
            if (!it.disabled) {
                this.buttons.push(element3);
            }
        }
    }

    private onClick(e: Event): void {
        const element4: HTMLElement = (e.target as HTMLElement).closest('.e-assist-menu-item') as HTMLElement;
        if (!element4 || element4.hasAttribute('disabled') || !this.opts) {
            return;
        }
        const it: MenuItem = this.items[+element4.getAttribute('data-index')];
        const opts: MenuOptions = this.opts;
        if (!it.keepOpen) {
            this.close(true);
        }
        opts.onSelect(it, e);
    }

    private onKey(e: KeyboardEvent): void {
        const index: number = this.buttons.indexOf(document.activeElement as HTMLElement);
        const index2: number = this.buttons.length;
        let next: number = -1;
        if (e.key === 'ArrowDown') { next = (index + 1) % index2; }
        if (e.key === 'ArrowUp') { next = (index - 1 + index2) % index2; }
        if (e.key === 'Home') { next = 0; }
        if (e.key === 'End') { next = index2 - 1; }
        if (next > -1 && index2) {
            e.preventDefault();
            this.buttons[next as number].focus();
            return;
        }
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            this.close(true);
        }
        if (e.key === 'Tab') {
            this.close(false);
        }
    }

    /**
     * Closes the menu; `refocus` returns focus to the anchor.
     *
     * @param {boolean} refocus - Return focus to the anchor.
     * @returns {void}
     */
    public close(refocus: boolean): void {
        if (!this.floating.isOpen) {
            return;
        }
        const anchor: HTMLElement = this.floating.anchor;
        const onClose: () => void = this.opts && this.opts.onClose;
        this.floating.close();
        if (this.floating.element.parentNode) {
            this.floating.element.parentNode.removeChild(this.floating.element);
        }
        if (anchor) {
            anchor.setAttribute('aria-expanded', 'false');
            if (refocus && document.body.contains(anchor)) {
                anchor.focus();
            }
        }
        if (onClose) {
            onClose();
        }
    }

    public destroy(): void {
        document.removeEventListener('mousedown', this.docDown, true);
        this.floating.destroy();
    }
}
