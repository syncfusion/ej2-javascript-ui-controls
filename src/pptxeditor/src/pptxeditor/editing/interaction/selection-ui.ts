/**
 * Draws the selection: shape frame with handles, text highlight and caret
 * (plan section 2.2). Everything is placed from layout data in slide points
 * inside the interaction layer and updated in place; elements are pooled.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * Only structural styles are set here. Colours come from CSS custom properties
 * defined by ej2-theme-studio (the fallbacks keep the overlay visible without a theme).
 */

import { TextBoxLayout } from '@syncfusion/ej2-pptx';
import { DisposableStore, IDisposable } from '../lifecycle/disposable-store';
import { Selection } from '../selection-state';
import { caretRectAt } from '../text-hit-test';
import { selectionRects, SelectionRect } from '../text-selection-geometry';
import { caretRectOf, HitIndex, lineEndPoints, ShapeBounds } from './hit-index';
import { InteractionLayer } from './interaction-layer';

/** On-screen size of a resize handle in CSS pixels, independent of zoom. */
const HANDLE_PX: number = 8;
/** On-screen width of the caret in CSS pixels. */
const CARET_PX: number = 1;
/** Caret blink half period in milliseconds. */
const BLINK_MS: number = 500;
/** Points per CSS pixel. */
const PT_PER_PX: number = 72 / 96;

/**
 * Handle names in clockwise order from the top-left corner.
 *
 * @private
 */
export const HANDLE_NAMES: ReadonlyArray<string> = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

/**
 * Selection drawing for one interaction layer.
 *
 * @private
 */
export class SelectionUi implements IDisposable {
    private readonly layer: InteractionLayer;
    private readonly hitIndex: HitIndex;
    private readonly readScale: () => number;
    private readonly scope: DisposableStore;
    private frame: HTMLElement | null = null;
    private lineHandles: HTMLElement[] = [];
    private overflowCue: HTMLElement | null = null;
    private handles: HTMLElement[] = [];
    private textFrame: HTMLElement | null = null;
    private caret: HTMLElement | null = null;
    private rects: HTMLElement[] = [];
    private blink: IDisposable | null = null;
    private caretOn: boolean = true;
    private wantCaret: boolean = false;

    /**
     * Creates the drawing helper; DOM is created lazily on the first render.
     *
     * @param {InteractionLayer} layer - Interaction layer to draw into
     * @param {HitIndex} hitIndex - Hit index with the painted layouts
     * @param {Function} readScale - Returns the current display scale
     * @param {DisposableStore} parentScope - Scope that owns this helper
     */
    public constructor(layer: InteractionLayer, hitIndex: HitIndex, readScale: () => number, parentScope: DisposableStore) {
        this.layer = layer;
        this.hitIndex = hitIndex;
        this.readScale = readScale;
        this.scope = parentScope.createChild('selection-ui');
        this.scope.addCallback((): void => this.removeDom());
    }

    /**
     * Redraws for the current selection.
     *
     * @param {Selection} selection - Selection to show
     * @returns {void}
     */
    public render(selection: Selection): void {
        if (this.scope.isDisposed || !this.layer.chrome || !this.layer.textUi) {
            return;
        }
        if (selection.kind === 'none') {
            this.hideAll();
            return;
        }
        const shapeId: string | undefined = selection.kind === 'object' ? selection.shapeIds[0] : selection.shapeId;
        const bounds: ShapeBounds | undefined = shapeId === undefined ? undefined : this.hitIndex.getBounds(shapeId);
        if (!shapeId || !bounds) {
            this.hideAll();
            return;
        }
        if (selection.kind === 'object' && this.isStraightLine(shapeId)) {
            // A line has two end handles, not a frame with eight.
            if (this.frame) {
                this.frame.style.display = 'none';
            }
            this.drawLineHandles(shapeId);
            this.hideText();
            return;
        }
        this.hideLineHandles();
        this.drawFrame(bounds, selection.kind === 'text');
        this.drawOverflowCue(bounds, this.hitIndex.getLayout(shapeId));
        if (selection.kind === 'text') {
            const layout: TextBoxLayout | undefined = this.hitIndex.getLayout(shapeId);
            if (layout) {
                this.drawText(bounds, layout, selection);
            }
        } else {
            this.hideText();
        }
    }

    /**
     * Shows the caret solid and restarts the blink (call after typing or moving).
     *
     * @returns {void}
     */
    public restartBlink(): void {
        this.caretOn = true;
        this.applyCaretVisibility();
        if (this.blink) {
            this.blink.dispose();
        }
        if (this.wantCaret && !this.scope.isDisposed) {
            this.blink = this.scope.interval((): void => {
                this.caretOn = !this.caretOn;
                this.applyCaretVisibility();
            }, BLINK_MS);
        }
    }

    /**
     * Removes the drawing and releases the scope. Idempotent.
     *
     * @returns {void}
     */
    public dispose(): void {
        this.scope.dispose();
    }

    private drawFrame(bounds: ShapeBounds, editingText: boolean): void {
        const chrome: HTMLElement | null = this.layer.chrome;
        if (!chrome) {
            return;
        }
        if (!this.frame) {
            this.frame = this.create('ej2-pptx-interaction__frame', chrome);
            this.frame.style.pointerEvents = 'none';
            this.frame.style.boxSizing = 'border-box';
            this.handles = HANDLE_NAMES.map((name: string): HTMLElement => {
                const handle: HTMLElement = this.create('ej2-pptx-interaction__handle ej2-pptx-interaction__handle--' + name, this.frame);
                handle.setAttribute('data-handle', name);
                handle.style.position = 'absolute';
                handle.style.pointerEvents = 'none';
                handle.style.boxSizing = 'border-box';
                handle.style.background = 'var(--pptx-handle-bg, #fff)';
                handle.style.border = 'var(--pptx-handle-border-width, 1px) solid var(--pptx-handle-border, var(--pptx-selection-color, #898989))';
                handle.style.borderRadius = '50%';
                return handle;
            });
        }
        this.place(this.frame, bounds);
        this.frame.style.display = '';
        // Width and colour come from the theme tokens (theme-studio `.ej2-pptx-interaction`); the fallbacks keep the frame visible without them.
        // As in PowerPoint for the web the frame is a thin solid line whether the shape or its text is selected.
        this.frame.style.border = 'var(--pptx-selection-width, 1px) solid var(--pptx-selection-color, #898989)';
        this.frame.classList.toggle('ej2-pptx-interaction__frame--text', editingText);
        const size: number = this.handlePx() / this.safeScale() * PT_PER_PX;
        const width: number = bounds.widthPt;
        const height: number = bounds.heightPt;
        const spots: number[][] = [
            [0, 0], [width / 2, 0], [width, 0], [width, height / 2], [width, height], [width / 2, height], [0, height], [0, height / 2]
        ];
        this.handles.forEach((handle: HTMLElement, index: number): void => {
            handle.style.width = size + 'pt';
            handle.style.height = size + 'pt';
            handle.style.left = (spots[index][0] - size / 2) + 'pt';
            handle.style.top = (spots[index][1] - size / 2) + 'pt';
        });
    }

    /**
     * Handle size in CSS pixels: the theme token (larger on touch devices), or the default.
     *
     * @returns {number} Pixels
     */
    private handlePx(): number {
        const root: HTMLElement | null = this.layer.root;
        if (!root || typeof getComputedStyle !== 'function') {
            return HANDLE_PX;
        }
        const raw: number = parseFloat(getComputedStyle(root).getPropertyValue('--pptx-handle-size'));
        return isFinite(raw) && raw > 0 ? raw : HANDLE_PX;
    }

    /**
     * Marks where the text runs past the bottom of a fixed-size box (no autofit): a dashed line at the end of the text
     * inside the selection frame. Boxes that fit, or that fit themselves, show nothing.
     *
     * @param {ShapeBounds} bounds - Shape box
     * @param {TextBoxLayout | undefined} layout - Painted layout
     * @returns {void}
     */
    private drawOverflowCue(bounds: ShapeBounds, layout: TextBoxLayout | undefined): void {
        const overflow: boolean = !!layout && layout.autoFitType === 'none' && layout.textHeightPt !== undefined &&
            layout.textHeightPt > bounds.heightPt + 1;
        if (!this.frame || !overflow || !layout || layout.textHeightPt === undefined) {
            if (this.overflowCue) {
                this.overflowCue.style.display = 'none';
            }
            return;
        }
        if (!this.overflowCue) {
            this.overflowCue = this.create('ej2-pptx-interaction__overflow-cue', this.frame);
            this.overflowCue.style.position = 'absolute';
            this.overflowCue.style.left = '0';
            this.overflowCue.style.width = '100%';
            this.overflowCue.style.height = '0';
            this.overflowCue.style.pointerEvents = 'none';
            this.overflowCue.style.borderTop = '2px dashed var(--pptx-overflow-color, #c50f1f)';
            this.overflowCue.setAttribute('aria-hidden', 'true');
        }
        this.overflowCue.style.display = '';
        // The frame has a border of its own, so the offset is measured from the top of its padding box.
        this.overflowCue.style.top = layout.textHeightPt + 'pt';
    }

    private drawText(bounds: ShapeBounds, layout: TextBoxLayout, selection: Selection): void {
        const textUi: HTMLElement | null = this.layer.textUi;
        if (!textUi || selection.kind !== 'text') {
            return;
        }
        if (!this.textFrame) {
            this.textFrame = this.create('ej2-pptx-interaction__text-frame', textUi);
            this.textFrame.style.pointerEvents = 'none';
            this.caret = this.create('ej2-pptx-interaction__caret', this.textFrame);
            this.caret.style.position = 'absolute';
            this.caret.style.background = 'var(--pptx-caret-color, #000)';
        }
        this.place(this.textFrame, bounds);
        this.textFrame.style.display = '';
        const isCaret: boolean = selection.anchor.para === selection.focus.para && selection.anchor.offset === selection.focus.offset;
        const rects: SelectionRect[] = isCaret ? [] : selectionRects(layout, selection.anchor, selection.focus);
        while (this.rects.length < rects.length) {
            const rect: HTMLElement = this.create('ej2-pptx-interaction__selection-rect', this.textFrame);
            rect.style.position = 'absolute';
            // Grey like PowerPoint for the web: translucent black, so the text under it stays readable.
            rect.style.background = 'var(--pptx-text-selection-bg, rgba(0, 0, 0, .31))';
            this.rects.push(rect);
        }
        this.rects.forEach((element: HTMLElement, index: number): void => {
            const rect: SelectionRect | undefined = rects[index];
            if (!rect) {
                element.style.display = 'none';
                return;
            }
            element.style.display = '';
            element.style.left = rect.xPt + 'pt';
            element.style.top = rect.yPt + 'pt';
            element.style.width = rect.widthPt + 'pt';
            element.style.height = rect.heightPt + 'pt';
        });
        const focus: ReturnType<typeof caretRectAt> = caretRectOf(layout, selection.focus.para, selection.focus.offset, 'downstream');
        this.wantCaret = isCaret && !!focus;
        if (this.caret) {
            if (focus) {
                this.caret.style.left = (focus.xPt - CARET_PX * PT_PER_PX / this.safeScale() / 2) + 'pt';
                this.caret.style.top = focus.topPt + 'pt';
                this.caret.style.width = (CARET_PX * PT_PER_PX / this.safeScale()) + 'pt';
                this.caret.style.height = focus.heightPt + 'pt';
            }
            this.applyCaretVisibility();
        }
        if (this.wantCaret && !this.blink) {
            this.restartBlink();
        }
        if (!this.wantCaret && this.blink) {
            this.blink.dispose();
            this.blink = null;
        }
    }

    private applyCaretVisibility(): void {
        if (this.caret) {
            this.caret.style.visibility = this.wantCaret && this.caretOn ? 'visible' : 'hidden';
        }
    }

    /**
     * Whether a shape is an unrotated straight connector line (the kind with end handles).
     *
     * @param {string} shapeId - Shape id
     * @returns {boolean} True for a line
     */
    private isStraightLine(shapeId: string): boolean {
        const box: ReturnType<HitIndex['getBox']> = this.hitIndex.getBox(shapeId);
        return !!box && box.kind === 'cxnSp' && !box.bounds.rotationDegrees;
    }

    private drawLineHandles(shapeId: string): void {
        const chrome: HTMLElement | null = this.layer.chrome;
        const ends: number[][] | undefined = lineEndPoints(this.hitIndex, shapeId);
        if (!chrome || !ends) {
            return;
        }
        while (this.lineHandles.length < 2) {
            const handle: HTMLElement = this.create('ej2-pptx-interaction__handle ej2-pptx-interaction__handle--line-' +
                (this.lineHandles.length === 0 ? 'start' : 'end'), chrome);
            handle.style.position = 'absolute';
            handle.style.pointerEvents = 'none';
            handle.style.boxSizing = 'border-box';
            handle.style.background = 'var(--pptx-handle-bg, #fff)';
            handle.style.border = 'var(--pptx-handle-border-width, 1px) solid var(--pptx-handle-border, var(--pptx-selection-color, #898989))';
            handle.style.borderRadius = '50%';
            this.lineHandles.push(handle);
        }
        const size: number = this.handlePx() / this.safeScale() * PT_PER_PX;
        this.lineHandles.forEach((handle: HTMLElement, index: number): void => {
            handle.style.display = '';
            handle.style.width = size + 'pt';
            handle.style.height = size + 'pt';
            handle.style.left = (ends[index][0] - size / 2) + 'pt';
            handle.style.top = (ends[index][1] - size / 2) + 'pt';
        });
    }

    private hideLineHandles(): void {
        this.lineHandles.forEach((handle: HTMLElement): void => {
            handle.style.display = 'none';
        });
    }

    private place(element: HTMLElement, bounds: ShapeBounds): void {
        element.style.position = 'absolute';
        element.style.left = bounds.xPt + 'pt';
        element.style.top = bounds.yPt + 'pt';
        element.style.width = bounds.widthPt + 'pt';
        element.style.height = bounds.heightPt + 'pt';
        element.style.transform = bounds.rotationDegrees === 0 ? '' : 'rotate(' + bounds.rotationDegrees + 'deg)';
    }

    private hideAll(): void {
        this.hideLineHandles();
        if (this.frame) {
            this.frame.style.display = 'none';
        }
        this.hideText();
    }

    private hideText(): void {
        if (this.textFrame) {
            this.textFrame.style.display = 'none';
        }
        this.wantCaret = false;
        if (this.blink) {
            this.blink.dispose();
            this.blink = null;
        }
    }

    private safeScale(): number {
        const scale: number = this.readScale();
        return scale > 0 ? scale : 1;
    }

    private create(className: string, parent: HTMLElement): HTMLElement {
        const element: HTMLElement = document.createElement('div');
        element.className = className;
        parent.appendChild(element);
        return element;
    }

    private removeDom(): void {
        this.lineHandles.forEach((handle: HTMLElement): void => {
            if (handle.parentNode) {
                handle.parentNode.removeChild(handle);
            }
        });
        this.lineHandles = [];
        [this.frame, this.textFrame].forEach((element: HTMLElement | null): void => {
            if (element && element.parentNode) {
                element.parentNode.removeChild(element);
            }
        });
        this.frame = null;
        this.textFrame = null;
        this.caret = null;
        this.handles = [];
        this.rects = [];
        this.blink = null;
    }
}
