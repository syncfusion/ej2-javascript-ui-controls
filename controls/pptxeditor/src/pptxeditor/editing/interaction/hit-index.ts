/**
 * Per-slide hit index (plan D2): resolves a slide point to a shape and a text
 * position from layout data. It never inspects the rendered DOM.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * Entries come from the layouts the slide renderer computes while it paints, so
 * the index always matches what is on screen. It stores ids and numbers only.
 */

import { TextBoxLayout } from '@syncfusion/ej2-pptx';
import { EmptyTextBody, RenderedShapeBox, RenderedTextLayout, TextLayoutObserver } from '../../main-slide/slide-frame-emitter';
import { CaretAffinity, caretRectAt, CaretRect, hitTestText, TextHit } from '../text-hit-test';

/**
 * A point resolved to a shape.
 *
 * @private
 */
export interface ShapeHit {
    /** Shape id. */
    readonly shapeId: string;
    /** Point in the shape's own (unrotated) box, in points from its top-left corner. */
    readonly localXPt: number;
    /** Y in the shape's own box. */
    readonly localYPt: number;
    /** Text position under the point. */
    readonly text: TextHit | undefined;
    /** True when the point is inside the text bounds (or the shape is a placeholder), false on the rest of the box. */
    readonly onText: boolean;
}

/**
 * Shape box in slide points.
 *
 * @private
 */
export interface ShapeBounds {
    /** Left edge. */
    readonly xPt: number;
    /** Top edge. */
    readonly yPt: number;
    /** Width. */
    readonly widthPt: number;
    /** Height. */
    readonly heightPt: number;
    /** Clockwise rotation about the centre, in degrees. */
    readonly rotationDegrees: number;
}

/**
 * Box of any slide-level shape (text or not).
 *
 * @private
 */
export interface ShapeBoxEntry {
    /** Shape id. */
    readonly shapeId: string;
    /** Element kind (`sp`, `pic`, `graphicFrame`, `cxnSp`). */
    readonly kind: string;
    /** Box in slide points with rotation and flips. */
    readonly bounds: ShapeBounds;
    /** Flip flags. */
    readonly flipHorizontal: boolean;
    /** Flip vertically. */
    readonly flipVertical: boolean;
    /** Paint order. */
    readonly order: number;
    /** Placeholder shape. */
    readonly isPlaceholder: boolean;
}

interface IndexEntry {
    readonly shapeId: string;
    readonly layout: TextBoxLayout;
    readonly order: number;
}

/** Where the first line of an empty body is, per layout (reported by the renderer, which knows the anchor and the insets). */
const EMPTY_BODIES: WeakMap<TextBoxLayout, EmptyTextBody> = new WeakMap<TextBoxLayout, EmptyTextBody>();

/** Where the caret sits in a body with no laid-out line yet: default insets and a default 18 pt line. */
const EMPTY_INSET_X_PT: number = 7.2;
const EMPTY_INSET_Y_PT: number = 3.6;
const EMPTY_LINE_PT: number = 21.6;

/**
 * Start and end points of a straight connector line, in slide points (flips applied; rotation is not supported).
 *
 * @param {HitIndex} index - Hit index
 * @param {string} shapeId - Shape id
 * @returns {Array.<Array.<number>> | undefined} `[[startX, startY], [endX, endY]]`
 * @private
 */
export function lineEndPoints(index: HitIndex, shapeId: string): number[][] | undefined {
    const box: ShapeBoxEntry | undefined = index.getBox(shapeId);
    if (!box || box.kind !== 'cxnSp') {
        return undefined;
    }
    const b: ShapeBounds = box.bounds;
    const startX: number = b.xPt + (box.flipHorizontal ? b.widthPt : 0);
    const startY: number = b.yPt + (box.flipVertical ? b.heightPt : 0);
    const endX: number = b.xPt + (box.flipHorizontal ? 0 : b.widthPt);
    const endY: number = b.yPt + (box.flipVertical ? 0 : b.heightPt);
    return [[startX, startY], [endX, endY]];
}

/**
 * Hit index for the slide currently painted.
 *
 * @private
 */
export class HitIndex implements TextLayoutObserver {
    private entries: IndexEntry[] = [];
    private boxes: ShapeBoxEntry[] = [];
    private readonly listeners: Array<() => void> = [];

    /**
     * Starts a new pass: earlier entries are stale.
     *
     * @returns {void}
     */
    public onRenderStart(): void {
        this.entries = [];
        this.boxes = [];
    }

    /**
     * Adds the box of a painted slide shape of any kind.
     *
     * @param {RenderedShapeBox} entry - Shape box
     * @returns {void}
     */
    public onShapeBox(entry: RenderedShapeBox): void {
        this.boxes.push({
            shapeId: entry.shapeId, kind: entry.kind, flipHorizontal: entry.flipHorizontal, flipVertical: entry.flipVertical,
            order: entry.order, isPlaceholder: entry.isPlaceholder,
            bounds: {
                xPt: entry.xPt, yPt: entry.yPt, widthPt: entry.widthPt, heightPt: entry.heightPt, rotationDegrees: entry.rotationDegrees
            }
        });
    }

    /**
     * Tells the index how the first line of an empty text body looks (the renderer cannot: the body has no paragraph, so its size and
     * alignment come from the document's inherited text style).
     *
     * @param {string} shapeId - Shape id
     * @param {number} lineHeightPt - Height of the first line
     * @param {number} marginPt - Distance of the text start from the left inset
     * @param {string} align - Alignment of the first paragraph: `l`, `ctr`, `r`
     * @returns {void}
     */
    public refineEmptyBody(shapeId: string, lineHeightPt: number, marginPt: number, align: string): void {
        const entry: IndexEntry | undefined = this.find(shapeId);
        const current: EmptyTextBody | undefined = entry ? EMPTY_BODIES.get(entry.layout) : undefined;
        if (entry && current) {
            EMPTY_BODIES.set(entry.layout, { ...current, lineHeightPt, marginPt, align });
        }
    }

    /**
     * Frame of the text body of a shape that has no line yet (insets, anchor, first paragraph).
     *
     * @param {string} shapeId - Shape id
     * @returns {EmptyTextBody | undefined} The frame, or undefined when the shape has text
     */
    public getEmptyBody(shapeId: string): EmptyTextBody | undefined {
        const entry: IndexEntry | undefined = this.find(shapeId);
        return entry ? EMPTY_BODIES.get(entry.layout) : undefined;
    }

    /**
     * Frame of the box of a shape.
     *
     * @param {string} shapeId - Shape id
     * @returns {ShapeBoxEntry | undefined} The record
     */
    public getBox(shapeId: string): ShapeBoxEntry | undefined {
        for (const box of this.boxes) {
            if (box.shapeId === shapeId) {
                return box;
            }
        }
        return undefined;
    }

    /**
     * Ids of the indexed slide shapes, in paint order (bottom first).
     *
     * @returns {Array.<string>} Shape ids
     */
    public shapeIdsInPaintOrder(): string[] {
        return this.boxes.slice().sort((a: ShapeBoxEntry, b: ShapeBoxEntry): number => a.order - b.order)
            .map((box: ShapeBoxEntry): string => box.shapeId);
    }

    /**
     * Adds a painted text shape.
     *
     * @param {RenderedTextLayout} entry - Shape layout
     * @returns {void}
     */
    public onTextLayout(entry: RenderedTextLayout): void {
        if (entry.emptyBody) {
            EMPTY_BODIES.set(entry.layout, entry.emptyBody);
        }
        const existing: number = this.entries.map((value: IndexEntry): string => value.shapeId).indexOf(entry.shapeId);
        if (existing >= 0) {
            // A single shape was repainted in place: keep its paint order.
            this.entries[existing] = { shapeId: entry.shapeId, layout: entry.layout, order: this.entries[existing].order };
        } else {
            this.entries.push({ shapeId: entry.shapeId, layout: entry.layout, order: entry.order });
        }
        this.listeners.slice().forEach((listener: () => void): void => listener());
    }

    /**
     * Number of indexed shapes.
     *
     * @returns {number} Entry count
     */
    public get size(): number {
        return this.entries.length;
    }

    /**
     * Calls the listener after each indexed shape (selection chrome follows re-layout).
     *
     * @param {Function} listener - Callback
     * @returns {Function} Call it to unsubscribe
     */
    public onChange(listener: () => void): () => void {
        this.listeners.push(listener);
        return (): void => {
            const index: number = this.listeners.indexOf(listener);
            if (index >= 0) {
                this.listeners.splice(index, 1);
            }
        };
    }

    /**
     * Finds the topmost shape under a slide point.
     *
     * @param {number} xPt - X in slide points
     * @param {number} yPt - Y in slide points
     * @returns {ShapeHit | undefined} The hit, or undefined when no indexed shape is there
     */
    public hitTest(xPt: number, yPt: number, accept?: (shapeId: string, onText: boolean) => boolean): ShapeHit | undefined {
        const ordered: IndexEntry[] = this.entries.slice().sort((a: IndexEntry, b: IndexEntry): number => b.order - a.order);
        for (const entry of ordered) {
            const local: { x: number; y: number } = toLocal(entry.layout, xPt, yPt);
            if (local.x < 0 || local.y < 0 || local.x > entry.layout.widthPt || local.y > entry.layout.heightPt) {
                continue;
            }
            const box: ShapeBoxEntry | undefined = this.getBox(entry.shapeId);
            const onText: boolean = pointOnText(entry.layout, !!box && box.isPlaceholder, local.x, local.y);
            if (accept && !accept(entry.shapeId, onText)) {
                continue;
            }
            return {
                shapeId: entry.shapeId,
                localXPt: local.x,
                localYPt: local.y,
                text: entry.layout.lines.length === 0 ?
                    { paragraphIndex: 0, offset: 0, lineIndex: 0, affinity: 'downstream' } : hitTestText(entry.layout, local.x, local.y),
                onText
            };
        }
        return undefined;
    }

    /**
     * Text position nearest to a slide point inside one shape's text, even when the point is outside its box
     * (used while dragging a text selection).
     *
     * @param {string} shapeId - Shape id
     * @param {number} xPt - X in slide points
     * @param {number} yPt - Y in slide points
     * @returns {TextHit | undefined} The nearest text position, or undefined when the shape is not indexed
     */
    public hitTestShapeText(shapeId: string, xPt: number, yPt: number): TextHit | undefined {
        const entry: IndexEntry | undefined = this.find(shapeId);
        if (!entry) {
            return undefined;
        }
        const local: { x: number; y: number } = toLocal(entry.layout, xPt, yPt);
        return hitTestText(entry.layout, local.x, local.y);
    }

    /**
     * Box of an indexed shape.
     *
     * @param {string} shapeId - Shape id
     * @returns {ShapeBounds | undefined} The box, or undefined when the shape is not indexed
     */
    public getBounds(shapeId: string): ShapeBounds | undefined {
        const entry: IndexEntry | undefined = this.find(shapeId);
        if (!entry) {
            const box: ShapeBoxEntry | undefined = this.getBox(shapeId);
            return box ? box.bounds : undefined;
        }
        return entry ? {
            xPt: entry.layout.xPt, yPt: entry.layout.yPt,
            widthPt: entry.layout.widthPt, heightPt: entry.layout.heightPt,
            rotationDegrees: entry.layout.rotationDegrees
        } : undefined;
    }

    /**
     * Layout that drew a shape's text.
     *
     * @param {string} shapeId - Shape id
     * @returns {TextBoxLayout | undefined} The layout, or undefined when not indexed
     */
    public getLayout(shapeId: string): TextBoxLayout | undefined {
        const entry: IndexEntry | undefined = this.find(shapeId);
        return entry ? entry.layout : undefined;
    }

    /**
     * Caret geometry for a text position, in the shape's own box.
     *
     * @param {string} shapeId - Shape id
     * @param {number} paragraphIndex - Paragraph index
     * @param {number} offset - UTF-16 offset
     * @param {CaretAffinity} affinity - Side of a shared boundary
     * @returns {CaretRect | undefined} Caret rectangle, or undefined when outside the layout
     */
    public caretAt(shapeId: string, paragraphIndex: number, offset: number, affinity: CaretAffinity = 'downstream'): CaretRect | undefined {
        const entry: IndexEntry | undefined = this.find(shapeId);
        return entry ? caretRectOf(entry.layout, paragraphIndex, offset, affinity) : undefined;
    }

    /**
     * Drops every entry.
     *
     * @returns {void}
     */
    public clear(): void {
        this.entries = [];
        this.listeners.length = 0;
    }

    private find(shapeId: string): IndexEntry | undefined {
        return this.entries.filter((entry: IndexEntry): boolean => entry.shapeId === shapeId)[0];
    }
}

/**
 * Top of the first line of an empty text body, after the vertical anchor (top, middle, bottom).
 *
 * @param {TextBoxLayout} layout - Layout of the shape
 * @param {EmptyTextBody} empty - Frame of the empty body
 * @param {number} lineHeight - Height of the line
 * @returns {number} Top in slide points, relative to the shape
 * @private
 */
export function emptyLineTop(layout: TextBoxLayout, empty: EmptyTextBody, lineHeight: number): number {
    const available: number = Math.max(0, layout.heightPt - empty.topInsetPt - empty.bottomInsetPt);
    return empty.topInsetPt + (empty.anchor === 'ctr' ? (available - lineHeight) / 2 : empty.anchor === 'b' ? available - lineHeight : 0);
}

/**
 * Caret geometry in a layout, also for a body that came back without a line (a new, empty text box): the caret then sits where the
 * first line will be, so it shows and blinks right away.
 *
 * @param {TextBoxLayout} layout - Shape layout
 * @param {number} paragraphIndex - Paragraph index
 * @param {number} offset - UTF-16 offset
 * @param {CaretAffinity} affinity - Side of a shared boundary
 * @returns {CaretRect | undefined} Caret rectangle, or undefined when outside the layout
 * @private
 */
export function caretRectOf(
    layout: TextBoxLayout, paragraphIndex: number, offset: number, affinity: CaretAffinity = 'downstream'
): CaretRect | undefined {
    if (layout.lines.length === 0) {
        if (paragraphIndex !== 0 || offset !== 0) {
            return undefined;
        }
        const empty: EmptyTextBody | undefined = EMPTY_BODIES.get(layout);
        if (!empty) {
            return { xPt: EMPTY_INSET_X_PT, topPt: EMPTY_INSET_Y_PT, heightPt: EMPTY_LINE_PT, lineIndex: 0 };
        }
        const height: number = empty.lineHeightPt > 0 ? empty.lineHeightPt : EMPTY_LINE_PT;
        // The caret of an empty paragraph sits where its first character will: at the start of the text, or in the middle / at the
        // end of the line when the paragraph is centred / right aligned.
        const xPt: number = empty.align === 'ctr' ? layout.widthPt / 2 + (empty.leftInsetPt - empty.rightInsetPt) / 2 :
            empty.align === 'r' ? layout.widthPt - empty.rightInsetPt : empty.leftInsetPt + empty.marginPt;
        return { xPt, topPt: emptyLineTop(layout, empty, height), heightPt: height, lineIndex: 0 };
    }
    return caretRectAt(layout, paragraphIndex, offset, affinity);
}

/**
 * Maps a slide point into a shape's own box by undoing its rotation about the centre.
 *
 * @param {TextBoxLayout} layout - Shape layout
 * @param {number} xPt - Slide X
 * @param {number} yPt - Slide Y
 * @returns {object} Point relative to the box's top-left corner
 */
function toLocal(layout: TextBoxLayout, xPt: number, yPt: number): { x: number; y: number } {
    const centreX: number = layout.xPt + layout.widthPt / 2;
    const centreY: number = layout.yPt + layout.heightPt / 2;
    const radians: number = -layout.rotationDegrees * Math.PI / 180;
    const dx: number = xPt - centreX;
    const dy: number = yPt - centreY;
    return {
        x: dx * Math.cos(radians) - dy * Math.sin(radians) + layout.widthPt / 2,
        y: dx * Math.sin(radians) + dy * Math.cos(radians) + layout.heightPt / 2
    };
}

/**
 * Whether a point of the shape's own box is on its laid-out text: inside the union of the text line rectangles.
 * A placeholder (empty or not) is text over its whole box. Another shape with no text has no text bounds.
 *
 * @param {TextBoxLayout} layout - Layout of the shape
 * @param {boolean} isPlaceholder - True for a placeholder
 * @param {number} x - X in the shape's box, in points
 * @param {number} y - Y in the shape's box, in points
 * @returns {boolean} True when the point is on the text
 * @private
 */
export function pointOnText(layout: TextBoxLayout, isPlaceholder: boolean, x: number, y: number): boolean {
    if (isPlaceholder) {
        return true;
    }
    let found: boolean = false;
    let left: number = 0;
    let top: number = 0;
    let right: number = 0;
    let bottom: number = 0;
    for (const line of layout.lines) {
        if (line.text.length === 0 || line.widthPt <= 0) {
            continue;
        }
        const mark: { leftPt: number; topPt: number; widthPt: number; heightPt: number } = line.marker || line;
        const l: number = Math.min(line.leftPt, mark.leftPt);
        const t: number = Math.min(line.topPt, mark.topPt);
        const r: number = Math.max(line.leftPt + line.widthPt, mark.leftPt + mark.widthPt);
        const b: number = Math.max(line.topPt + line.heightPt, mark.topPt + mark.heightPt);
        left = found ? Math.min(left, l) : l;
        top = found ? Math.min(top, t) : t;
        right = found ? Math.max(right, r) : r;
        bottom = found ? Math.max(bottom, b) : b;
        found = true;
    }
    if (!found) {
        return false;
    }
    return x >= left && x <= right && y >= top && y <= bottom;
}
