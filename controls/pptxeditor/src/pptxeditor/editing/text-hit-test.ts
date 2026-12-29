/**
 * Maps between text-box-local points and text positions, using the layout that
 * drew the pixels (plan D10, section 5b rule 2).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * Coordinates are text-box-local points: the same space as `TextLayoutLine.leftPt`
 * and `topPt`, before the shape rotation. Callers invert zoom, scroll and shape
 * transform first. The helpers hold no DOM and no live handles.
 */

import { TextBoxLayout, TextLayoutLine } from '@syncfusion/ej2-pptx';

/** One caret position of a laid-out line. */
type TextLayoutCaretStop = TextLayoutLine['caretStops'][number];

/**
 * Which side of a shared offset the caret sits on. A wrapped line ends at the
 * same offset where the next line starts; `upstream` keeps the caret at the end
 * of the earlier line, `downstream` puts it at the start of the later one.
 *
 * @private
 */
export type CaretAffinity = 'upstream' | 'downstream';

/**
 * A text position resolved from a point.
 *
 * @private
 */
export interface TextHit {
    /** Paragraph index. */
    readonly paragraphIndex: number;
    /** UTF-16 offset in the paragraph text. */
    readonly offset: number;
    /** Index into `TextBoxLayout.lines`. */
    readonly lineIndex: number;
    /** Side of a shared line-boundary offset. */
    readonly affinity: CaretAffinity;
}

/**
 * Caret geometry for a text position.
 *
 * @private
 */
export interface CaretRect {
    /** Caret x in text-box-local points. */
    readonly xPt: number;
    /** Top of the line box. */
    readonly topPt: number;
    /** Height of the line box. */
    readonly heightPt: number;
    /** Index into `TextBoxLayout.lines`. */
    readonly lineIndex: number;
}

/**
 * Finds the text position nearest to a point.
 *
 * A point above the first line resolves into the first line, below the last
 * line into the last, and in a gap between lines into the nearer line. Within
 * the line the nearest caret stop wins.
 *
 * @param {TextBoxLayout} layout - Layout that drew the text
 * @param {number} xPt - X in text-box-local points
 * @param {number} yPt - Y in text-box-local points
 * @returns {TextHit | undefined} The position, or `undefined` when the layout has no lines
 * @private
 */
export function hitTestText(layout: TextBoxLayout, xPt: number, yPt: number): TextHit | undefined {
    const lineIndex: number = nearestLineIndex(layout.lines, yPt);
    if (lineIndex < 0) {
        return undefined;
    }
    const line: TextLayoutLine = layout.lines[lineIndex];
    const stop: TextLayoutCaretStop = nearestStop(line, xPt);
    const wrapsOn: boolean = isWrapContinuation(layout.lines, lineIndex);
    const affinity: CaretAffinity = wrapsOn && stop.offset === line.endOffset ? 'upstream' : 'downstream';
    return { paragraphIndex: line.paragraphIndex, offset: stop.offset, lineIndex, affinity };
}

/**
 * Finds where to draw the caret for a text position.
 *
 * @param {TextBoxLayout} layout - Layout that drew the text
 * @param {number} paragraphIndex - Paragraph index
 * @param {number} offset - UTF-16 offset in the paragraph text
 * @param {CaretAffinity} affinity - Side of a shared line-boundary offset
 * @returns {CaretRect | undefined} Caret geometry, or `undefined` when the position is outside the layout
 * @private
 */
export function caretRectAt(
    layout: TextBoxLayout,
    paragraphIndex: number,
    offset: number,
    affinity: CaretAffinity = 'downstream'
): CaretRect | undefined {
    let found: number = -1;
    for (let i: number = 0; i < layout.lines.length; i++) {
        const line: TextLayoutLine = layout.lines[i];
        if (line.paragraphIndex !== paragraphIndex || offset < line.startOffset || offset > line.endOffset) {
            continue;
        }
        if (found < 0) {
            found = i;
        } else if (affinity === 'downstream') {
            // A later line also contains the offset (shared boundary): downstream prefers it.
            found = i;
            break;
        } else {
            break;
        }
    }
    if (found < 0) {
        return undefined;
    }
    const line: TextLayoutLine = layout.lines[found];
    const stop: TextLayoutCaretStop | undefined = line.caretStops.filter(
        (value: TextLayoutCaretStop): boolean => value.offset === offset)[0];
    if (!stop) {
        return undefined;
    }
    return { xPt: stop.leftPt, topPt: line.topPt, heightPt: line.heightPt, lineIndex: found };
}

/**
 * Index of the line nearest to a y coordinate, or -1 when there are no lines.
 *
 * @param {Array.<TextLayoutLine>} lines - Laid-out lines
 * @param {number} yPt - Y in text-box-local points
 * @returns {number} Line index
 */
function nearestLineIndex(lines: ReadonlyArray<TextLayoutLine>, yPt: number): number {
    let best: number = -1;
    let bestDistance: number = Number.POSITIVE_INFINITY;
    for (let i: number = 0; i < lines.length; i++) {
        const top: number = lines[i].topPt;
        const bottom: number = top + lines[i].heightPt;
        const distance: number = yPt < top ? top - yPt : yPt >= bottom ? yPt - bottom + 0.000001 : 0;
        if (distance < bestDistance) {
            best = i;
            bestDistance = distance;
        }
    }
    return best;
}

/**
 * Caret stop of a line nearest to an x coordinate.
 *
 * @param {TextLayoutLine} line - Line
 * @param {number} xPt - X in text-box-local points
 * @returns {TextLayoutCaretStop} Nearest stop
 */
function nearestStop(line: TextLayoutLine, xPt: number): TextLayoutCaretStop {
    let best: TextLayoutCaretStop = line.caretStops[0];
    let bestDistance: number = Math.abs(xPt - best.leftPt);
    for (let i: number = 1; i < line.caretStops.length; i++) {
        const distance: number = Math.abs(xPt - line.caretStops[i].leftPt);
        if (distance < bestDistance) {
            best = line.caretStops[i];
            bestDistance = distance;
        }
    }
    return best;
}

/**
 * True when the line is followed by a wrapped continuation of the same
 * paragraph (so the offset at its end is shared with the next line start).
 *
 * @param {Array.<TextLayoutLine>} lines - Laid-out lines
 * @param {number} index - Line index
 * @returns {boolean} Whether the next line continues this one
 */
function isWrapContinuation(lines: ReadonlyArray<TextLayoutLine>, index: number): boolean {
    const next: TextLayoutLine | undefined = lines[index + 1];
    const line: TextLayoutLine = lines[index];
    return next !== undefined && next.paragraphIndex === line.paragraphIndex &&
        next.startOffset === line.endOffset && !line.hardBreakAfter;
}
