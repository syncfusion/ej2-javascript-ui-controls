import { select } from '@syncfusion/ej2-base';
import { Popup } from '@syncfusion/ej2-popups';
import { Button } from '@syncfusion/ej2-buttons';
import { renderIcon } from './icons';

/**
 * Shared floating surface of the primitives: a popover on wide screens and a bottom sheet on narrow ones.
 */

/**
 * How floating content is shown.
 * ```props
 * Auto :- A sheet when the viewport is at or below `--e-primitive-sheet-breakpoint`, otherwise a popover.
 * Popover :- Always a popover anchored to the trigger.
 * Sheet :- Always a bottom sheet.
 * ```
 */
export type FloatingMode = 'Auto' | 'Popover' | 'Sheet';

/**
 * Why a floating surface closed.
 */
export type FloatingCloseReason = 'Esc' | 'Outside' | 'Scrim' | 'Swipe' | 'CloseButton' | 'Api';

/**
 * Options of `openFloating`.
 */
export interface PrimitiveFloatingOptions {
    /**
     * The element the surface belongs to; focus returns to it on close.
     */
    anchor: HTMLElement;
    /**
     * The content shown in the surface.
     */
    content: HTMLElement;
    /**
     * Accessible name of the surface.
     */
    label: string;
    /**
     * The mode. Default `Auto`.
     */
    mode?: FloatingMode;
    /**
     * The element or selector the surface is appended to. Default `document.body`.
     */
    container?: string | HTMLElement;
    /**
     * Width of the popover. The sheet is always full width.
     */
    width?: string;
    /**
     * Preferred side of the popover; it flips on collision. `Side` opens beside the anchor (a child popup). Default `Below`.
     */
    placement?: 'Below' | 'Above' | 'Side';
    /**
     * Classes of the owning primitive, copied to the surface.
     */
    cssClass?: string;
    /**
     * Whether the owning primitive is right to left.
     */
    rtl?: boolean;
    /**
     * Accessible name of the sheet Close button. Default `Close`.
     */
    closeLabel?: string;
    /**
     * Called once when the surface closes, with the reason.
     */
    onClose?: (reason: FloatingCloseReason) => void;
}

/**
 * An open floating surface.
 */
export interface FloatingHandle {
    /**
     * The resolved mode.
     */
    mode: 'Popover' | 'Sheet';
    /**
     * The surface root (`.e-primitive-floating`).
     */
    element: HTMLElement;
    /**
     * Positions the popover again (for example after its content changed). Does nothing for a sheet.
     */
    reposition(): void;
    /**
     * Closes the surface. The default reason is `Api`.
     */
    close(reason?: FloatingCloseReason): void;
}

/**
 * Reads the viewport width. Exposed so tests and hosts with a custom viewport can replace it.
 *
 * @hidden
 */
export const floatingViewport: { getWidth: () => number } = {
    getWidth: (): number => window.innerWidth || document.documentElement.clientWidth
};

const DEFAULT_BREAKPOINT: number = 480;
const DEFAULT_SWIPE_DISTANCE: number = 80;
const SCROLL_LOCK_CLASS: string = 'e-primitive-scroll-lock';
const DRAG_TOKEN: string = '--e-primitive-sheet-drag';
const FOCUSABLE: string = 'a[href], area[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
    'textarea:not([disabled]), iframe, [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

let openSheets: number = 0;

interface Listener {
    target: EventTarget;
    type: string;
    handler: EventListener;
    capture: boolean;
}

interface SurfaceState {
    options: PrimitiveFloatingOptions;
    surface: HTMLElement;
    listeners: Listener[];
    closed: boolean;
    restoreFocus: boolean;
    popup?: Popup;
    scrim?: HTMLElement;
    closeButton?: Button;
}

// Open surfaces, oldest first. Only the topmost one handles Esc, Tab and focus enforcement.
const openSurfaces: SurfaceState[] = [];

/**
 * Tells whether a surface is the topmost open surface.
 *
 * @param {SurfaceState} state - The surface state.
 * @returns {boolean} `true` for the topmost surface.
 */
function isTopmost(state: SurfaceState): boolean {
    return openSurfaces[openSurfaces.length - 1] === state;
}

/**
 * Tells whether a node is inside a surface (or its scrim) opened after the given one.
 *
 * @param {SurfaceState} state - The surface state.
 * @param {Node} node - The node.
 * @returns {boolean} `true` when the node belongs to a later surface.
 */
function inLaterSurface(state: SurfaceState, node: Node): boolean {
    for (let index: number = openSurfaces.indexOf(state) + 1; index < openSurfaces.length; index++) {
        const later: SurfaceState = openSurfaces[index as number];
        if (later.surface.contains(node) || (later.scrim && later.scrim.contains(node))) {
            return true;
        }
    }
    return false;
}

/**
 * Tells whether a keydown is an Esc that this surface should handle: it is the topmost surface and no surface
 * above it already handled the event.
 *
 * @param {SurfaceState} state - The surface state.
 * @param {KeyboardEvent} e - The keydown event.
 * @returns {boolean} `true` when the surface should close.
 */
function isOwnEscape(state: SurfaceState, e: KeyboardEvent): boolean {
    return (e.key === 'Escape' || e.key === 'Esc') && !e.defaultPrevented && isTopmost(state);
}

/**
 * Opens floating content as a popover or a bottom sheet (see `FloatingMode`). The surface root has class
 * `e-primitive-floating` and `data-mode="popover|sheet"`, and copies `e-primitive-root`, `cssClass`, `e-rtl` and
 * `e-dark-mode` (from an `.e-dark-mode` ancestor of the anchor). Closing reports the reason to `onClose`, removes
 * every listener and returns focus to the anchor.
 *
 * @param {PrimitiveFloatingOptions} options - The floating options.
 * @returns {FloatingHandle} The open surface.
 */
export function openFloating(options: PrimitiveFloatingOptions): FloatingHandle {
    const mode: 'Popover' | 'Sheet' = resolveMode(options.mode);
    const surface: HTMLElement = document.createElement('div');
    surface.className = surfaceClasses(options).join(' ');
    surface.setAttribute('data-mode', mode === 'Sheet' ? 'sheet' : 'popover');
    surface.setAttribute('role', 'dialog');
    surface.setAttribute('aria-label', options.label || '');
    surface.setAttribute('tabindex', '-1');
    const wrapper: HTMLElement = document.createElement('div');
    wrapper.className = 'e-primitive-floating-content';
    wrapper.appendChild(options.content);
    const state: SurfaceState = { options: options, surface: surface, listeners: [], closed: false, restoreFocus: true };
    const close: (reason?: FloatingCloseReason) => void = (reason?: FloatingCloseReason): void => closeSurface(state, reason || 'Api');
    const container: HTMLElement = resolveContainer(options.container);
    openSurfaces.push(state);
    if (mode === 'Sheet') {
        openSheet(state, wrapper, container, close);
    } else {
        openPopover(state, wrapper, container, close);
    }
    focusInside(surface);
    return {
        mode: mode,
        element: surface,
        reposition: (): void => positionPopover(state),
        close: close
    };
}

/**
 * Resolves `Auto` against the viewport width and the `--e-primitive-sheet-breakpoint` token.
 *
 * @param {FloatingMode} mode - The requested mode.
 * @returns {string} `Popover` or `Sheet`.
 */
function resolveMode(mode: FloatingMode): 'Popover' | 'Sheet' {
    if (mode === 'Popover' || mode === 'Sheet') {
        return mode;
    }
    return floatingViewport.getWidth() <= readPixelToken('--e-primitive-sheet-breakpoint', DEFAULT_BREAKPOINT) ? 'Sheet' : 'Popover';
}

/**
 * Reads a pixel length token declared on the document root.
 *
 * @param {string} name - The custom property name.
 * @param {number} fallback - Value used when the token is not set or not a length.
 * @returns {number} The value in pixels.
 */
function readPixelToken(name: string, fallback: number): number {
    const raw: string = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const value: number = parseFloat(raw);
    return raw && isFinite(value) ? value : fallback;
}

/**
 * Returns the classes of the surface root.
 *
 * @param {PrimitiveFloatingOptions} options - The floating options.
 * @returns {string[]} The classes.
 */
function surfaceClasses(options: PrimitiveFloatingOptions): string[] {
    const classes: string[] = ['e-primitive-floating', 'e-primitive-root']
        .concat((options.cssClass || '').split(/\s+/).filter((name: string): boolean => !!name));
    if (options.rtl) {
        classes.push('e-rtl');
    }
    if (options.anchor && options.anchor.closest && options.anchor.closest('.e-dark-mode')) {
        classes.push('e-dark-mode');
    }
    return classes;
}

/**
 * Resolves the container option.
 *
 * @param {string | HTMLElement} container - The container option.
 * @returns {HTMLElement} The container element.
 */
function resolveContainer(container: string | HTMLElement): HTMLElement {
    if (typeof container === 'string') {
        const found: HTMLElement = select(container, document);
        return found || document.body;
    }
    return container || document.body;
}

/**
 * Adds an event listener and records it so `closeSurface` removes it.
 *
 * @param {SurfaceState} state - The surface state.
 * @param {EventTarget} target - The event target.
 * @param {string} type - The event type.
 * @param {Function} handler - The handler.
 * @param {boolean} capture - Whether to listen in the capture phase.
 * @returns {void}
 */
function listen(state: SurfaceState, target: EventTarget, type: string, handler: (e: Event) => void, capture?: boolean): void {
    target.addEventListener(type, handler as EventListener, !!capture);
    state.listeners.push({ target: target, type: type, handler: handler as EventListener, capture: !!capture });
}

/**
 * Removes the listeners recorded for one event type.
 *
 * @param {SurfaceState} state - The surface state.
 * @param {string[]} types - The event types.
 * @returns {void}
 */
function unlisten(state: SurfaceState, types: string[]): void {
    state.listeners = state.listeners.filter((entry: Listener): boolean => {
        if (types.indexOf(entry.type) === -1) {
            return true;
        }
        entry.target.removeEventListener(entry.type, entry.handler, entry.capture);
        return false;
    });
}

/**
 * Opens the popover (an EJ2 Popup anchored below the anchor, start-aligned, flipping on collision).
 *
 * @param {SurfaceState} state - The surface state.
 * @param {HTMLElement} wrapper - The content wrapper.
 * @param {HTMLElement} container - The container.
 * @param {Function} close - Closes the surface.
 * @returns {void}
 */
function openPopover(state: SurfaceState, wrapper: HTMLElement, container: HTMLElement,
                     close: (reason?: FloatingCloseReason) => void): void {
    const options: PrimitiveFloatingOptions = state.options;
    state.surface.appendChild(wrapper);
    container.appendChild(state.surface);
    state.popup = new Popup(state.surface, {
        relateTo: options.anchor,
        position: options.placement === 'Side' ? { X: options.rtl ? 'right' : 'left', Y: 'top' } :
            { X: options.rtl ? 'right' : 'left', Y: options.placement === 'Above' ? 'top' : 'bottom' },
        collision: options.placement === 'Side' ? { X: 'flip', Y: 'fit' } : { X: 'fit', Y: 'flip' },
        width: options.width || 'auto',
        enableRtl: !!options.rtl,
        actionOnScroll: 'reposition'
    });
    state.popup.show();
    positionPopover(state);
    listen(state, document, 'keydown', (e: KeyboardEvent): void => {
        if (isOwnEscape(state, e)) {
            e.preventDefault();
            close('Esc');
        }
    });
    listen(state, document, 'pointerdown', (e: PointerEvent): void => {
        const target: HTMLElement = e.target as HTMLElement;
        if (!target || state.surface.contains(target) || options.anchor.contains(target) || inLaterSurface(state, target)) {
            return;
        }
        state.restoreFocus = !(target.closest && target.closest(FOCUSABLE));
        close('Outside');
    }, true);
}

/**
 * Positions the popover: start-aligned (end edge of the anchor under RTL) and above the anchor for `Above`.
 *
 * @param {SurfaceState} state - The surface state.
 * @returns {void}
 */
function positionPopover(state: SurfaceState): void {
    if (!state.popup || state.closed) {
        return;
    }
    state.popup.setProperties({
        offsetX: (state.options.placement === 'Side' ? !state.options.rtl : state.options.rtl) ? -state.surface.offsetWidth : 0,
        offsetY: state.options.placement === 'Above' ? -state.surface.offsetHeight : 0
    }, true);
    state.popup.refreshPosition(state.options.anchor);
}

/**
 * Opens the bottom sheet with scrim, grab handle, Close button, focus trap, scroll lock and swipe-to-close.
 *
 * @param {SurfaceState} state - The surface state.
 * @param {HTMLElement} wrapper - The content wrapper.
 * @param {HTMLElement} container - The container.
 * @param {Function} close - Closes the surface.
 * @returns {void}
 */
function openSheet(state: SurfaceState, wrapper: HTMLElement, container: HTMLElement,
                   close: (reason?: FloatingCloseReason) => void): void {
    const surface: HTMLElement = state.surface;
    surface.setAttribute('aria-modal', 'true');
    const header: HTMLElement = document.createElement('div');
    header.className = 'e-primitive-sheet-header';
    const handle: HTMLElement = document.createElement('div');
    handle.className = 'e-primitive-sheet-handle';
    handle.setAttribute('aria-hidden', 'true');
    const closeButton: HTMLButtonElement = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'e-primitive-sheet-close';
    closeButton.setAttribute('aria-label', state.options.closeLabel || 'Close');
    closeButton.appendChild(renderIcon('', 'cancel'));
    header.appendChild(handle);
    header.appendChild(closeButton);
    // An EJ2 Button (flat, icon-only) so the Close button matches the theme's buttons. It gets no `content`:
    // the built-in SVG is already in place, so nothing is parsed as HTML.
    state.closeButton = new Button({ cssClass: 'e-flat e-icon-btn', enableRtl: !!state.options.rtl }, closeButton);
    const body: HTMLElement = document.createElement('div');
    body.className = 'e-primitive-sheet-body';
    body.appendChild(wrapper);
    surface.appendChild(header);
    surface.appendChild(body);
    state.scrim = document.createElement('div');
    state.scrim.className = 'e-primitive-scrim';
    state.scrim.setAttribute('aria-hidden', 'true');
    container.appendChild(state.scrim);
    container.appendChild(surface);
    openSheets++;
    document.body.classList.add(SCROLL_LOCK_CLASS);
    listen(state, closeButton, 'click', (): void => close('CloseButton'));
    listen(state, state.scrim, 'click', (): void => close('Scrim'));
    listen(state, document, 'keydown', (e: KeyboardEvent): void => {
        if (isOwnEscape(state, e)) {
            e.preventDefault();
            close('Esc');
        } else if (e.key === 'Tab' && isTopmost(state)) {
            trapTab(surface, e);
        }
    });
    listen(state, document, 'focusin', (e: FocusEvent): void => {
        if (isTopmost(state) && !surface.contains(e.target as Node)) {
            focusInside(surface);
        }
    });
    listen(state, header, 'pointerdown', (e: PointerEvent): void => startSwipe(state, e, close));
}

/**
 * Keeps Tab and Shift+Tab inside the sheet.
 *
 * @param {HTMLElement} surface - The sheet.
 * @param {KeyboardEvent} e - The keydown event.
 * @returns {void}
 */
function trapTab(surface: HTMLElement, e: KeyboardEvent): void {
    const items: HTMLElement[] = Array.prototype.slice.call(surface.querySelectorAll(FOCUSABLE));
    if (!items.length) {
        e.preventDefault();
        surface.focus();
        return;
    }
    const first: HTMLElement = items[0];
    const last: HTMLElement = items[items.length - 1];
    const active: Element = document.activeElement;
    if (e.shiftKey && (active === first || active === surface)) {
        e.preventDefault();
        last.focus();
    } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
    }
}

/**
 * Starts a swipe on the sheet header. While dragging, the downward offset is written to `--e-primitive-sheet-drag`
 * on the sheet; releasing beyond `--e-primitive-sheet-swipe-distance` closes the sheet with reason `Swipe`.
 *
 * @param {SurfaceState} state - The surface state.
 * @param {PointerEvent} down - The pointerdown event.
 * @param {Function} close - Closes the surface.
 * @returns {void}
 */
function startSwipe(state: SurfaceState, down: PointerEvent, close: (reason?: FloatingCloseReason) => void): void {
    if (down.button > 0) {
        return;
    }
    const startY: number = down.clientY;
    const distance: number = readPixelToken('--e-primitive-sheet-swipe-distance', DEFAULT_SWIPE_DISTANCE);
    let offset: number = 0;
    unlisten(state, ['pointermove', 'pointerup', 'pointercancel']);
    listen(state, document, 'pointermove', (e: PointerEvent): void => {
        offset = Math.max(0, e.clientY - startY);
        state.surface.style.setProperty(DRAG_TOKEN, offset + 'px');
    });
    const end: (e: PointerEvent) => void = (e: PointerEvent): void => {
        unlisten(state, ['pointermove', 'pointerup', 'pointercancel']);
        state.surface.style.removeProperty(DRAG_TOKEN);
        if (e.type === 'pointerup' && offset > distance) {
            close('Swipe');
        }
    };
    listen(state, document, 'pointerup', end);
    listen(state, document, 'pointercancel', end);
}

/**
 * Moves focus to the first focusable element inside the surface, or to the surface itself.
 *
 * @param {HTMLElement} surface - The surface.
 * @returns {void}
 */
function focusInside(surface: HTMLElement): void {
    const target: HTMLElement = surface.querySelector(FOCUSABLE) as HTMLElement;
    (target || surface).focus();
}

/**
 * Closes the surface once: removes listeners, the popup or the sheet and scrim, unlocks scrolling, returns focus
 * to the anchor and reports the reason.
 *
 * @param {SurfaceState} state - The surface state.
 * @param {FloatingCloseReason} reason - The reason.
 * @returns {void}
 */
function closeSurface(state: SurfaceState, reason: FloatingCloseReason): void {
    if (state.closed) {
        return;
    }
    state.closed = true;
    openSurfaces.splice(openSurfaces.indexOf(state), 1);
    unlisten(state, state.listeners.map((entry: Listener): string => entry.type));
    state.surface.style.removeProperty(DRAG_TOKEN);
    if (state.popup) {
        state.popup.destroy();
        state.popup = null;
    }
    if (state.closeButton) {
        state.closeButton.destroy();
        state.closeButton = null;
    }
    if (state.scrim) {
        detach(state.scrim);
        state.scrim = null;
        openSheets = Math.max(0, openSheets - 1);
        if (!openSheets) {
            document.body.classList.remove(SCROLL_LOCK_CLASS);
        }
    }
    detach(state.surface);
    if (state.restoreFocus && state.options.anchor && document.body.contains(state.options.anchor)) {
        state.options.anchor.focus();
    }
    if (state.options.onClose) {
        state.options.onClose(reason);
    }
}

/**
 * Removes a node from its parent.
 *
 * @param {HTMLElement} node - The node.
 * @returns {void}
 */
function detach(node: HTMLElement): void {
    if (node.parentNode) {
        node.parentNode.removeChild(node);
    }
}
