import { createElement } from '@syncfusion/ej2-base';
/**
 * Small DOM helpers shared by the views. Text is always set with textContent.
 */
import { createIcon, IconSize } from '../core/icons';

export type Child = Node | string | null | undefined | false;
export type Attrs = { [name: string]: string | number | boolean | null | undefined };

/**
 * Creates an element.
 *
 * @param {string} tag - Tag name.
 * @param {string} cls - Class names (prefix-free list, e.g. 'e-assist-btn').
 * @param {Attrs} attrs - Attributes; `true` sets an empty attribute, `false`/null skip it.
 * @param {Child[]} children - Children; strings become text nodes.
 * @returns {HTMLElement} Element.
 */
export function h<K extends keyof HTMLElementTagNameMap>(
    tag: K, cls?: string, attrs?: Attrs, children?: Child[]
): HTMLElementTagNameMap[K] {
    const element: HTMLElementTagNameMap[K] = createElement(tag) as HTMLElementTagNameMap[K];
    if (cls) {
        element.className = cls;
    }
    if (attrs) {
        setAttrs(element, attrs);
    }
    if (children) {
        append(element, children);
    }
    return element;
}

/**
 * Sets or removes attributes.
 *
 * @param {Element} el - Element.
 * @param {Attrs} attrs - Attributes.
 * @returns {void}
 */
export function setAttrs(el: Element, attrs: Attrs): void {
    for (const key of Object.keys(attrs)) {
        const text: string | number | boolean = attrs[key as string];
        if (text === null || text === undefined || text === false) {
            el.removeAttribute(key);
        } else {
            el.setAttribute(key, text === true ? '' : String(text));
        }
    }
}

/**
 * Appends children.
 *
 * @param {Element} el - Parent.
 * @param {Child[]} children - Children.
 * @returns {void}
 */
export function append(el: Element, children: Child[]): void {
    for (const child of children) {
        if (child === null || child === undefined || child === false) {
            continue;
        }
        el.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
}

/**
 * Inline SVG icon.
 *
 * @param {string} name - Icon name.
 * @param {IconSize} size - Size.
 * @param {string} cls - Extra class.
 * @returns {HTMLElement} Icon.
 */
export function icon(name: string, size?: IconSize, cls?: string): HTMLElement {
    return createIcon(name, size, cls);
}

/**
 * Whether an icon value is an image URL: http(s), `data:image/`, `blob:` or a path; other schemes are refused.
 *
 * @param {string} spec - Icon value.
 * @returns {boolean} True for an image URL.
 */
export function isIconUrl(spec: string): boolean {
    const text2: string = (spec || '').trim();
    if (/^[a-z][a-z0-9+.-]*:/i.test(text2)) {
        return /^(https?:\/\/|data:image\/|blob:)/i.test(text2);
    }
    return /^\.{0,2}\//.test(text2) || /\.(svg|png|jpe?g|gif|webp|avif)$/i.test(text2.split(/[?#]/)[0]);
}

/**
 * The assistant's mark: the default sparkle, or the `assistantIcon` image URL or icon CSS classes.
 *
 * @param {string} spec - `assistantIcon` value ('' for the default).
 * @param {string} cls - Container class (`e-assist-mark` or `e-assist-glyph`).
 * @param {Attrs} attrs - Container attributes.
 * @returns {HTMLElement} Mark.
 */
export function assistantMark(spec: string, cls: string, attrs?: Attrs): HTMLElement {
    const text3: string = (spec || '').trim();
    if (text3 && isIconUrl(text3)) {
        return h('span', cls, Object.assign({ 'data-custom': 'image' }, attrs || {}), [h('img', null, { src: text3, alt: '' })]);
    }
    if (text3 && /^[\w\s-]+$/.test(text3)) {
        return h('span', cls, Object.assign({ 'data-custom': 'icon' }, attrs || {}),
                 [h('span', 'e-assist-icon ' + text3.replace(/\s+/g, ' '), { 'aria-hidden': 'true' })]);
    }
    return h('span', cls, attrs, [icon('assistant')]);
}

/**
 * The signed-in user's mark: initials, or an image URL or icon CSS classes (`user.iconCss`).
 * An unsafe value falls back to the initials.
 *
 * @param {string} spec - `user.iconCss` value ('' for initials).
 * @param {string} initials - Fallback text.
 * @param {string} cls - Container class.
 * @returns {HTMLElement} Mark.
 */
export function userMark(spec: string, initials: string, cls: string): HTMLElement {
    const s: string = (spec || '').trim();
    if (s && isIconUrl(s)) {
        return h('span', cls, { 'data-custom': 'image' }, [h('img', null, { src: s, alt: '' })]);
    }
    if (s && /^[\w\s-]+$/.test(s)) {
        return h('span', cls, { 'data-custom': 'icon' },
                 [h('span', 'e-assist-icon ' + s.replace(/\s+/g, ' '), { 'aria-hidden': 'true' })]);
    }
    return h('span', cls, null, [initials]);
}

/**
 * Icon button (`components.md` §1.2).
 *
 * @param {string} iconName - Icon.
 * @param {string} label - Accessible name and tooltip.
 * @param {Attrs} attrs - Extra attributes (data-assist-action …).
 * @param {string} extraClass - Extra class.
 * @returns {HTMLButtonElement} Button.
 */
export function iconButton(iconName: string, label: string, attrs?: Attrs, extraClass?: string): HTMLButtonElement {
    const b: HTMLButtonElement = h('button', 'e-assist-icon-btn' + (extraClass ? ' ' + extraClass : ''),
                                   Object.assign({ type: 'button', 'aria-label': label, 'data-assist-tip': label }, attrs || {}));
    b.appendChild(icon(iconName, attrs && attrs['data-size'] === 'sm' ? 'sm' : (extraClass && extraClass.indexOf('e-assist-icon-sm') > -1 ? 'sm' : 'md')));
    return b;
}

/**
 * Text button (`components.md` §1.1).
 *
 * @param {string} text - Label.
 * @param {string} variant - secondary | primary | outline | ghost | danger.
 * @param {string} size - md | sm | xs.
 * @param {string} iconName - Leading icon.
 * @param {Attrs} attrs - Extra attributes.
 * @returns {HTMLButtonElement} Button.
 */
export function button(text: string, variant?: string, size?: string, iconName?: string, attrs?: Attrs): HTMLButtonElement {
    const b: HTMLButtonElement = h('button', 'e-assist-btn', Object.assign({ type: 'button', 'data-variant': variant || null, 'data-size': size || null }, attrs || {}));
    if (iconName) {
        b.appendChild(icon(iconName, 'sm'));
    }
    if (text) {
        b.appendChild(document.createTextNode(text));
    }
    return b;
}

/**
 * Removes every child.
 *
 * @param {Element} el - Element.
 * @returns {void}
 */
export function clear(el: Element): void {
    while (el.firstChild) {
        el.removeChild(el.firstChild);
    }
}

/**
 * Replaces children.
 *
 * @param {Element} el - Parent.
 * @param {Child[]} children - New children.
 * @returns {void}
 */
export function setChildren(el: Element, children: Child[]): void {
    clear(el);
    append(el, children);
}

/**
 * True when the pointer is coarse (touch).
 *
 * @returns {boolean} Touch.
 */
export function isTouch(): boolean {
    return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(hover: none)').matches;
}

/**
 * True on macOS / iOS.
 *
 * @returns {boolean} Mac.
 */
export function isMac(): boolean {
    return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
}

/**
 * True when the user prefers reduced motion.
 *
 * @returns {boolean} Reduced motion.
 */
export function reducedMotion(): boolean {
    return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Elements of a container that Tab reaches, in document order (visible, enabled, `tabIndex >= 0`).
 *
 * @param {HTMLElement} root - Container.
 * @returns {HTMLElement[]} Tabbable elements.
 */
export function tabbables(root: HTMLElement): HTMLElement[] {
    const all: HTMLElement[] = Array.prototype.slice.call(root.querySelectorAll(
        'a[href], button, input, select, textarea, iframe, [tabindex], [contenteditable="true"]'));
    return all.filter((el: HTMLElement): boolean => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled &&
        !(el as HTMLInputElement).hidden && (el as HTMLInputElement).type !== 'hidden' && !el.closest('[hidden], [inert]') &&
        el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
}

/**
 * Keeps keyboard focus inside a container while it is open (Modal panel, Sources and Canvas panels, sidebar drawer):
 * Tab and Shift+Tab wrap inside it, and the given outside elements are made `inert` (`aria-hidden` where the browser has
 * no `inert`) until the scope is released. Live regions must not be passed as outside elements.
 */
export class FocusScope {
    /** Element that keeps focus. */
    public readonly container: HTMLElement;
    private outside: () => HTMLElement[];
    private marked: { el: HTMLElement; attr: string }[] = [];
    private opener: HTMLElement = null;
    private onKey: (e: KeyboardEvent) => void;
    private active: boolean = false;

    /**
     * @param {HTMLElement} container - Element that keeps focus.
     * @param {Function} outside - Elements to make inert while the scope is active (siblings of the container).
     */
    constructor(container: HTMLElement, outside?: () => HTMLElement[]) {
        this.container = container;
        this.outside = outside || ((): HTMLElement[] => []);
        this.onKey = (e: KeyboardEvent): void => this.wrap(e);
    }

    /**
     * True while the scope holds focus.
     *
     * @returns {boolean} Active.
     */
    public get isActive(): boolean {
        return this.active;
    }

    /**
     * Starts trapping focus and remembers the element to return to.
     *
     * @param {HTMLElement} opener - Element focused on release; defaults to the focused element.
     * @returns {void}
     */
    public activate(opener?: HTMLElement): void {
        if (this.active) {
            return;
        }
        this.active = true;
        const focused: HTMLElement = document.activeElement as HTMLElement;
        this.opener = opener || (focused && !this.container.contains(focused) ? focused : null);
        const attr: string = 'inert' in HTMLElement.prototype ? 'inert' : 'aria-hidden';
        for (const element of this.outside()) {
            if (!element || element === this.container || element.contains(this.container) || element.hasAttribute(attr)) {
                continue;
            }
            element.setAttribute(attr, attr === 'inert' ? '' : 'true');
            this.marked.push({ el: element, attr: attr });
        }
        this.container.addEventListener('keydown', this.onKey);
    }

    /**
     * Stops trapping focus.
     *
     * @param {boolean} restore - Focus the opener again (when it is still in the document).
     * @returns {void}
     */
    public release(restore: boolean): void {
        if (!this.active) {
            return;
        }
        this.active = false;
        this.container.removeEventListener('keydown', this.onKey);
        for (const node of this.marked) {
            node.el.removeAttribute(node.attr);
        }
        this.marked = [];
        const op: HTMLElement = this.opener;
        this.opener = null;
        if (restore && op && op !== document.body && document.body.contains(op) && !op.closest('[inert]')) {
            op.focus({ preventScroll: true } as FocusOptions);
        }
    }

    /**
     * Element focused on release.
     *
     * @returns {HTMLElement} Opener, or null.
     */
    public get openerElement(): HTMLElement {
        return this.opener;
    }

    private wrap(e: KeyboardEvent): void {
        if (e.key !== 'Tab' || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) {
            return;
        }
        const items: HTMLElement[] = tabbables(this.container);
        const active: Element = document.activeElement;
        if (!items.length) {
            e.preventDefault();
            return;
        }
        const first: HTMLElement = items[0];
        const last: HTMLElement = items[items.length - 1];
        if (e.shiftKey && (active === first || !this.container.contains(active))) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && (active === last || !this.container.contains(active))) {
            e.preventDefault();
            first.focus();
        }
    }
}

/**
 * Copies text to the clipboard inside the user gesture.
 *
 * @param {string} text - Text.
 * @returns {Promise<boolean>} Success.
 */
export function copyText(text: string): Promise<boolean> {
    const nav: Navigator & { clipboard?: { writeText: (t: string) => Promise<void> } } = navigator;
    if (nav.clipboard && nav.clipboard.writeText) {
        return nav.clipboard.writeText(text).then((): boolean => true, (): boolean => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
}

/**
 * Copies text through a hidden textarea and `execCommand('copy')`.
 *
 * @param {string} text - Text.
 * @returns {boolean} Success.
 */
function fallbackCopy(text: string): boolean {
    try {
        const textArea: HTMLTextAreaElement = h('textarea', 'e-assist-sr-only');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        const ok: boolean = document.execCommand('copy');
        document.body.removeChild(textArea);
        return ok;
    } catch (e) {
        return false;
    }
}

/** Minimal ResizeObserver shape (not in the TypeScript 3.3 DOM library). */
export interface ResizeObserverLike {
    observe(target: Element): void;
    unobserve(target: Element): void;
    disconnect(): void;
}

/**
 * Creates a ResizeObserver when the browser supports it.
 *
 * @param {Function} callback - Called with the observed entries' content widths.
 * @returns {ResizeObserverLike} Observer or null.
 */
export function observeResize(callback: (entries: { target: Element; width: number; height: number }[]) => void): ResizeObserverLike {
    const RO: new (cb: (entries: { target: Element; contentRect: { width: number; height: number } }[]) => void) => ResizeObserverLike =
        (window as unknown as { ResizeObserver: new (cb: Function) => ResizeObserverLike }).ResizeObserver;
    if (!RO) {
        return null;
    }
    return new RO((entries: { target: Element; contentRect: { width: number; height: number } }[]): void => {
        callback(entries.map(
            (e: { target: Element; contentRect: { width: number; height: number } }): { target: Element; width: number; height: number } =>
                ({ target: e.target, width: e.contentRect.width, height: e.contentRect.height })));
    });
}

/**
 * Zoom for a diagram (canvas and diagram cards): −/+ buttons, the level (click to fit), Ctrl/⌘ + wheel, the + / − / 0 keys,
 * and drag to pan when zoomed in.
 *
 * @param {Function} t - Localizer.
 * @param {HTMLElement} stage - Scrolling container of the image.
 * @param {HTMLElement} elem - Diagram element (image or SVG container).
 * @returns {HTMLElement} Zoom toolbar.
 */
export function zoomBar(
    t: (key: string, args?: { [key: string]: string | number }) => string, stage: HTMLElement, elem: HTMLElement
): HTMLElement {
    const steps: number[] = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 3.5, 4];
    let scale: number = 1;
    const level: HTMLElement = h('button', 'e-assist-canvas-zoom-level', { type: 'button' });
    const out: HTMLElement = iconButton('minus', t('canvas.zoomOut'), {}, 'e-assist-icon-sm');
    const inn: HTMLElement = iconButton('plus', t('canvas.zoomIn'), {}, 'e-assist-icon-sm');
    const apply: (next: number) => void = (next: number): void => {
        scale = Math.min(steps[steps.length - 1], Math.max(steps[0], next));
        const svg: SVGElement = elem.querySelector('svg') as SVGElement;
        if (svg) {
            elem.style.width = '100%';
            svg.style.width = (scale * 100) + '%';
            svg.style.height = 'auto';
            svg.style.maxWidth = scale > 1 ? 'none' : '100%';
        } else {
            elem.style.width = (scale * 100) + '%';
        }
        stage.setAttribute('data-zoomed', String(scale > 1));
        level.textContent = Math.round(scale * 100) + '%';
        level.setAttribute('aria-label', t('canvas.zoomFit', { percent: Math.round(scale * 100) }));
        (out as HTMLButtonElement).disabled = scale <= steps[0];
        (inn as HTMLButtonElement).disabled = scale >= steps[steps.length - 1];
    };
    const step: (dir: number) => void = (dir: number): void => {
        const index: number = steps.indexOf(scale);
        apply(index < 0 ? 1 : steps[Math.min(steps.length - 1, Math.max(0, index + dir))]);
    };
    out.addEventListener('click', (): void => step(-1));
    inn.addEventListener('click', (): void => step(1));
    level.addEventListener('click', (): void => apply(1));
    stage.addEventListener('wheel', (e: WheelEvent): void => {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            step(e.deltaY < 0 ? 1 : -1);
        }
    });
    stage.addEventListener('keydown', (e: KeyboardEvent): void => {
        if (e.key === '+' || e.key === '=') {
            step(1);
        } else if (e.key === '-') {
            step(-1);
        } else if (e.key === '0') {
            apply(1);
        }
    });
    let drag: { x: number; y: number; left: number; top: number } = null;
    stage.addEventListener('mousedown', (e: MouseEvent): void => {
        if (scale > 1) {
            drag = { x: e.clientX, y: e.clientY, left: stage.scrollLeft, top: stage.scrollTop };
            e.preventDefault();
        }
    });
    stage.addEventListener('mousemove', (e: MouseEvent): void => {
        if (drag) {
            stage.scrollLeft = drag.left - (e.clientX - drag.x);
            stage.scrollTop = drag.top - (e.clientY - drag.y);
        }
    });
    const stop: () => void = (): void => { drag = null; };
    stage.addEventListener('mouseup', stop);
    stage.addEventListener('mouseleave', stop);
    apply(1);
    return h('div', 'e-assist-canvas-zoom', { role: 'toolbar', 'aria-label': t('canvas.zoom') }, [out, level, inn]);
}
