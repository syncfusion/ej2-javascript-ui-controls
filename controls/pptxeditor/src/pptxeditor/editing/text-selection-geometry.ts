/**
 * Rectangles that cover a text range in a laid-out text box.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * Coordinates are text-box-local points, the same space as the layout lines.
 */

import { TextBoxLayout, TextLayoutLine } from '@syncfusion/ej2-pptx';
import { TextPosition } from './selection-state';

/**
 * Width given to the mark that shows a selected paragraph break.
 *
 * @private
 */
export const PARAGRAPH_MARK_WIDTH_PT: number = 4;

/**
 * A highlight rectangle in text-box-local points.
 *
 * @private
 */
export interface SelectionRect {
    /** Left edge. */
    readonly xPt: number;
    /** Top edge. */
    readonly yPt: number;
    /** Width. */
    readonly widthPt: number;
    /** Height. */
    readonly heightPt: number;
}

/**
 * Orders two text positions.
 *
 * @param {TextPosition} a - First position
 * @param {TextPosition} b - Second position
 * @returns {Array.<TextPosition>} The earlier position first
 * @private
 */
export function orderPositions(a: TextPosition, b: TextPosition): TextPosition[] {
    return a.para < b.para || (a.para === b.para && a.offset <= b.offset) ? [a, b] : [b, a];
}

/**
 * Highlight rectangles for the range between two positions, one per covered line.
 * A paragraph break inside the range adds a short mark at the end of that paragraph's last line.
 *
 * @param {TextBoxLayout} layout - Layout that drew the text
 * @param {TextPosition} first - One end of the range
 * @param {TextPosition} second - The other end
 * @returns {SelectionRect[]} Rectangles in text-box-local points
 * @private
 */
export function selectionRects(layout: TextBoxLayout, first: TextPosition, second: TextPosition): SelectionRect[] {
    const ordered: TextPosition[] = orderPositions(first, second);
    const from: TextPosition = ordered[0];
    const to: TextPosition = ordered[1];
    const rects: SelectionRect[] = [];
    layout.lines.forEach((line: TextLayoutLine, index: number): void => {
        if (line.paragraphIndex < from.para || line.paragraphIndex > to.para) {
            return;
        }
        const lo: number = line.paragraphIndex === from.para ? Math.max(from.offset, line.startOffset) : line.startOffset;
        const hi: number = line.paragraphIndex === to.para ? Math.min(to.offset, line.endOffset) : line.endOffset;
        const left: number = stopX(line, lo);
        let right: number = hi > lo ? stopX(line, hi) : left;
        const lastOfParagraph: boolean = isLastLineOfParagraph(layout, index);
        const breakSelected: boolean = lastOfParagraph && line.paragraphIndex < to.para;
        if (breakSelected) {
            right = Math.max(right, stopX(line, line.endOffset)) + PARAGRAPH_MARK_WIDTH_PT;
        }
        const covers: boolean = hi > lo || breakSelected;
        const withinFrom: boolean = line.paragraphIndex !== from.para || lo <= line.endOffset;
        if (covers && withinFrom && right > left) {
            rects.push({ xPt: left, yPt: line.topPt, widthPt: right - left, heightPt: line.heightPt });
        }
    });
    return rects;
}

/**
 * @param {TextLayoutLine} line - Line
 * @param {number} offset - UTF-16 offset
 * @returns {number} X of the caret stop at the offset (nearest stop when there is none)
 */
function stopX(line: TextLayoutLine, offset: number): number {
    let best: number = line.leftPt;
    let bestDistance: number = Number.POSITIVE_INFINITY;
    line.caretStops.forEach((stop: TextLayoutLine['caretStops'][number]): void => {
        const distance: number = Math.abs(stop.offset - offset);
        if (distance < bestDistance) {
            best = stop.leftPt;
            bestDistance = distance;
        }
    });
    return best;
}

/**
 * @param {TextBoxLayout} layout - Layout
 * @param {number} index - Line index
 * @returns {boolean} Whether no later line belongs to the same paragraph
 */
function isLastLineOfParagraph(layout: TextBoxLayout, index: number): boolean {
    const next: TextLayoutLine | undefined = layout.lines[index + 1];
    return !next || next.paragraphIndex !== layout.lines[index].paragraphIndex;
}
