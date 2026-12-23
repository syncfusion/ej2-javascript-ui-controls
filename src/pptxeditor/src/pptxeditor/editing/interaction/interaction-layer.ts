/**
 * Interaction DOM for editing (plan section 2.2).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * A sibling layer inside the slide content host, above the rendered slide. The
 * rendered slide stays read-only; all pointer input is captured by one hit
 * surface and resolved from layout data, never with `elementFromPoint` on the
 * render output. Chrome (selection box, handles) and text UI (caret, selection
 * rectangles) are created once and updated in place.
 *
 * Only structural styles are set here. Colours and sizes come from theme tokens
 * (CSS custom properties defined by ej2-theme-studio).
 */

import { DisposableStore, IDisposable } from '../lifecycle/disposable-store';

/** Points per CSS pixel is 72/96: a slide point is 96/72 CSS pixels at scale 1. */
const PX_PER_PT: number = 96 / 72;

/**
 * A position on the slide in points.
 *
 * @private
 */
export interface SlidePoint {
    /** X in points from the slide's left edge. */
    readonly xPt: number;
    /** Y in points from the slide's top edge. */
    readonly yPt: number;
}

/**
 * Reads the current display scale (CSS transform scale of the slide content).
 *
 * @private
 */
export type ScaleReader = () => number;

/**
 * The editing overlay mounted over the slide content.
 *
 * @private
 */
export class InteractionLayer implements IDisposable {
    private readonly content: HTMLElement;
    private readonly readScale: ScaleReader;
    private readonly scope: DisposableStore;
    private rootElement: HTMLElement | null = null;
    private hitSurfaceElement: HTMLElement | null = null;
    private chromeElement: HTMLElement | null = null;
    private textUiElement: HTMLElement | null = null;

    /**
     * Creates the layer and mounts its DOM inside the slide content host.
     *
     * @param {HTMLElement} content - Slide content host (`.ej2-pptx-main-slide__content`)
     * @param {ScaleReader} readScale - Returns the current display scale
     * @param {DisposableStore} parentScope - Editing scope that owns the layer
     */
    public constructor(content: HTMLElement, readScale: ScaleReader, parentScope: DisposableStore) {
        this.content = content;
        this.readScale = readScale;
        this.scope = parentScope.createChild('interaction');
        this.mount();
    }

    /**
     * Root element, or null after dispose.
     *
     * @returns {HTMLElement | null} `.ej2-pptx-interaction`
     */
    public get root(): HTMLElement | null {
        return this.rootElement;
    }

    /**
     * The single element that captures pointer input, or null after dispose.
     *
     * @returns {HTMLElement | null} `.ej2-pptx-interaction__hit-surface`
     */
    public get hitSurface(): HTMLElement | null {
        return this.hitSurfaceElement;
    }

    /**
     * Container for selection boxes and handles, or null after dispose.
     *
     * @returns {HTMLElement | null} `.ej2-pptx-interaction__chrome`
     */
    public get chrome(): HTMLElement | null {
        return this.chromeElement;
    }

    /**
     * Container for the caret and selection rectangles, or null after dispose.
     *
     * @returns {HTMLElement | null} `.ej2-pptx-interaction__text-ui`
     */
    public get textUi(): HTMLElement | null {
        return this.textUiElement;
    }

    /**
     * Whether the overlay is attached inside the given, connected content host.
     *
     * @param {HTMLElement} content - Slide content host
     * @returns {boolean} True when the overlay is mounted there
     */
    public isMountedIn(content: HTMLElement): boolean {
        return this.rootElement !== null && this.rootElement.parentNode === content && content.isConnected;
    }

    /**
     * Scope for per-slide resources (hit index, mirror nodes); disposed with the layer.
     *
     * @returns {DisposableStore} The layer scope
     */
    public getScope(): DisposableStore {
        return this.scope;
    }

    /**
     * Converts a pointer position to slide points, undoing zoom, scroll and the content transform.
     *
     * @param {number} clientX - Pointer clientX
     * @param {number} clientY - Pointer clientY
     * @returns {SlidePoint} Position in points from the slide's top-left corner
     */
    public clientToSlidePt(clientX: number, clientY: number): SlidePoint {
        const rect: ClientRect | DOMRect = this.content.getBoundingClientRect();
        const unscaledWidth: number = this.content.offsetWidth;
        const scale: number = unscaledWidth > 0 && rect.width > 0 ? rect.width / unscaledWidth : this.readScale();
        const safeScale: number = scale > 0 ? scale : 1;
        return {
            xPt: (clientX - rect.left) / safeScale / PX_PER_PT,
            yPt: (clientY - rect.top) / safeScale / PX_PER_PT
        };
    }

    /**
     * Removes the DOM and releases the layer scope. Idempotent.
     *
     * @returns {void}
     */
    public dispose(): void {
        if (!this.rootElement) {
            return;
        }
        this.scope.dispose();
    }

    private mount(): void {
        const root: HTMLElement = this.createPart('ej2-pptx-interaction', null);
        root.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:10;';
        root.setAttribute('data-ej2-pptx-interaction', 'true');
        const hitSurface: HTMLElement = this.createPart('ej2-pptx-interaction__hit-surface', root);
        hitSurface.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:auto;';
        const chrome: HTMLElement = this.createPart('ej2-pptx-interaction__chrome', root);
        chrome.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;';
        const textUi: HTMLElement = this.createPart('ej2-pptx-interaction__text-ui', root);
        textUi.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;';
        this.content.appendChild(root);
        this.rootElement = root;
        this.hitSurfaceElement = hitSurface;
        this.chromeElement = chrome;
        this.textUiElement = textUi;
        this.scope.addCallback((): void => {
            if (root.parentNode) {
                root.parentNode.removeChild(root);
            }
            this.rootElement = null;
            this.hitSurfaceElement = null;
            this.chromeElement = null;
            this.textUiElement = null;
        });
    }

    private createPart(className: string, parent: HTMLElement | null): HTMLElement {
        const element: HTMLElement = document.createElement('div');
        element.className = className;
        if (parent) {
            parent.appendChild(element);
        }
        return element;
    }
}
