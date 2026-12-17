/**
 * Caret movement over a laid-out text box (plan section 5b: the layout that drew the pixels).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * Pure functions: they read a text-box layout and return a new text position.
 * Offsets are UTF-16 offsets in the paragraph text. Movement is by code point;
 * grapheme clusters (combining marks, emoji sequences) are not merged yet.
 */

import { TextBoxLayout, TextLayoutLine } from '@syncfusion/ej2-pptx';
import { CaretAffinity, caretRectAt, hitTestText } from './text-hit-test';

/**
 * A caret position.
 *
 * @private
 */
export interface CaretPosition {
    /** Paragraph index. */
    readonly para: number;
    /** UTF-16 offset in the paragraph text. */
    readonly offset: number;
    /** Side of a shared line-boundary offset. */
    readonly affinity: CaretAffinity;
}

/**
 * Movement kinds.
 *
 * @private
 */
export type CaretMove = 'left' | 'right' | 'up' | 'down' | 'lineStart' | 'lineEnd' | 'wordLeft' | 'wordRight' |
'documentStart' | 'documentEnd';

/**
 * Text of a paragraph as laid out (runs, fields; hard breaks have no text).
 *
 * @param {TextBoxLayout} layout - Layout
 * @param {number} para - Paragraph index
 * @returns {string} The paragraph text
 * @private
 */
export function paragraphText(layout: TextBoxLayout, para: number): string {
    let text: string = '';
    layout.lines.forEach((line: TextLayoutLine): void => {
        if (line.paragraphIndex === para) {
            line.segments.forEach((segment: TextLayoutLine['segments'][number]): void => {
                text += segment.text;
            });
        }
    });
    return text;
}

/**
 * Number of paragraphs in the layout.
 *
 * @param {TextBoxLayout} layout - Layout
 * @returns {number} Paragraph count
 * @private
 */
export function paragraphCount(layout: TextBoxLayout): number {
    let count: number = 0;
    layout.lines.forEach((line: TextLayoutLine): void => {
        count = Math.max(count, line.paragraphIndex + 1);
    });
    return count;
}

/**
 * Offset of the previous code point boundary.
 *
 * @param {string} text - Paragraph text
 * @param {number} offset - Offset
 * @returns {number} Offset one code point earlier, or 0
 * @private
 */
export function previousCharOffset(text: string, offset: number): number {
    if (offset <= 0) {
        return 0;
    }
    const low: number = text.charCodeAt(offset - 1);
    const high: number = offset >= 2 ? text.charCodeAt(offset - 2) : 0;
    return low >= 0xDC00 && low <= 0xDFFF && high >= 0xD800 && high <= 0xDBFF ? offset - 2 : offset - 1;
}

/**
 * Offset of the next code point boundary.
 *
 * @param {string} text - Paragraph text
 * @param {number} offset - Offset
 * @returns {number} Offset one code point later, or the text length
 * @private
 */
export function nextCharOffset(text: string, offset: number): number {
    if (offset >= text.length) {
        return text.length;
    }
    const high: number = text.charCodeAt(offset);
    const low: number = text.charCodeAt(offset + 1);
    return high >= 0xD800 && high <= 0xDBFF && low >= 0xDC00 && low <= 0xDFFF ? offset + 2 : offset + 1;
}

/**
 * Start offset of the word before `offset`: skips spaces, then the word.
 *
 * @param {string} text - Paragraph text
 * @param {number} offset - Offset
 * @returns {number} Word start
 * @private
 */
export function previousWordOffset(text: string, offset: number): number {
    let index: number = offset;
    while (index > 0 && isSpace(text.charAt(index - 1))) {
        index--;
    }
    const wordKind: boolean = index > 0 && isWordChar(text.charAt(index - 1));
    while (index > 0 && !isSpace(text.charAt(index - 1)) && isWordChar(text.charAt(index - 1)) === wordKind) {
        index--;
    }
    return index;
}

/**
 * Start offset of the word after `offset`: skips the current word, then spaces.
 *
 * @param {string} text - Paragraph text
 * @param {number} offset - Offset
 * @returns {number} Next word start, or the text length
 * @private
 */
export function nextWordOffset(text: string, offset: number): number {
    let index: number = offset;
    const wordKind: boolean = index < text.length && isWordChar(text.charAt(index));
    while (index < text.length && !isSpace(text.charAt(index)) && isWordChar(text.charAt(index)) === wordKind) {
        index++;
    }
    while (index < text.length && isSpace(text.charAt(index))) {
        index++;
    }
    return index;
}

/**
 * Moves a caret.
 *
 * Up and down keep the horizontal position `xHintPt` (the caret x where vertical movement began).
 *
 * @param {TextBoxLayout} layout - Layout
 * @param {CaretPosition} from - Current caret
 * @param {CaretMove} move - Movement
 * @param {number} xHintPt - Preferred x for vertical movement; defaults to the caret x
 * @returns {CaretPosition} New caret (the same position when it cannot move)
 * @private
 */
export function moveCaret(layout: TextBoxLayout, from: CaretPosition, move: CaretMove, xHintPt?: number): CaretPosition {
    const text: string = paragraphText(layout, from.para);
    const count: number = paragraphCount(layout);
    switch (move) {
    case 'left':
        if (from.offset > 0) {
            return at(from.para, previousCharOffset(text, from.offset));
        }
        return from.para > 0 ? at(from.para - 1, paragraphText(layout, from.para - 1).length) : from;
    case 'right':
        if (from.offset < text.length) {
            return at(from.para, nextCharOffset(text, from.offset));
        }
        return from.para + 1 < count ? at(from.para + 1, 0) : from;
    case 'wordLeft':
        if (from.offset > 0) {
            return at(from.para, previousWordOffset(text, from.offset));
        }
        return from.para > 0 ? at(from.para - 1, paragraphText(layout, from.para - 1).length) : from;
    case 'wordRight':
        if (from.offset < text.length) {
            return at(from.para, nextWordOffset(text, from.offset));
        }
        return from.para + 1 < count ? at(from.para + 1, 0) : from;
    case 'lineStart': {
        const line: TextLayoutLine | undefined = lineOf(layout, from);
        return line ? at(line.paragraphIndex, line.startOffset) : from;
    }
    case 'lineEnd': {
        const line: TextLayoutLine | undefined = lineOf(layout, from);
        if (!line) {
            return from;
        }
        // A wrapped line's end shares its offset with the next line's start: stay upstream so the caret stays on this line.
        const wraps: boolean = layout.lines.some((other: TextLayoutLine): boolean =>
            other.paragraphIndex === line.paragraphIndex && other.startOffset === line.endOffset && other !== line &&
            other.startOffset > line.startOffset);
        const trailing: number = line.text.length < line.endOffset - line.startOffset && wraps ?
            line.startOffset + line.text.length : line.endOffset;
        return { para: line.paragraphIndex, offset: trailing, affinity: wraps ? 'upstream' : 'downstream' };
    }
    case 'documentStart':
        return at(0, 0);
    case 'documentEnd':
        return count > 0 ? at(count - 1, paragraphText(layout, count - 1).length) : from;
    default:
        return moveVertically(layout, from, move === 'up' ? -1 : 1, xHintPt);
    }
}

/**
 * Moves one line up or down, keeping the horizontal position.
 *
 * @param {TextBoxLayout} layout - Layout
 * @param {CaretPosition} from - Current caret
 * @param {number} direction - -1 for up, 1 for down
 * @param {number} xHintPt - Preferred x
 * @returns {CaretPosition} New caret
 */
function moveVertically(layout: TextBoxLayout, from: CaretPosition, direction: number, xHintPt?: number): CaretPosition {
    const rect: ReturnType<typeof caretRectAt> = caretRectAt(layout, from.para, from.offset, from.affinity);
    if (!rect) {
        return from;
    }
    const targetIndex: number = rect.lineIndex + direction;
    if (targetIndex < 0) {
        return at(0, 0);
    }
    if (targetIndex >= layout.lines.length) {
        const last: TextLayoutLine = layout.lines[layout.lines.length - 1];
        return at(last.paragraphIndex, paragraphText(layout, last.paragraphIndex).length);
    }
    const target: TextLayoutLine = layout.lines[targetIndex];
    const hit: ReturnType<typeof hitTestText> = hitTestText(layout, xHintPt === undefined ? rect.xPt : xHintPt,
                                                            target.topPt + target.heightPt / 2);
    return hit ? { para: hit.paragraphIndex, offset: hit.offset, affinity: hit.affinity } : from;
}

/**
 * The laid-out line that holds a caret.
 *
 * @param {TextBoxLayout} layout - Layout
 * @param {CaretPosition} position - Caret
 * @returns {TextLayoutLine | undefined} The line
 */
function lineOf(layout: TextBoxLayout, position: CaretPosition): TextLayoutLine | undefined {
    const rect: ReturnType<typeof caretRectAt> = caretRectAt(layout, position.para, position.offset, position.affinity);
    return rect ? layout.lines[rect.lineIndex] : undefined;
}

/**
 * @param {number} para - Paragraph
 * @param {number} offset - Offset
 * @returns {CaretPosition} Downstream caret
 */
function at(para: number, offset: number): CaretPosition {
    return { para, offset, affinity: 'downstream' };
}

/**
 * @param {string} character - One UTF-16 unit
 * @returns {boolean} Whether it is whitespace
 */
function isSpace(character: string): boolean {
    return /\s/.test(character);
}

/**
 * @param {string} character - One UTF-16 unit
 * @returns {boolean} Whether it is a letter, digit or underscore
 */
function isWordChar(character: string): boolean {
    return /[\wÀ-￿]/.test(character);
}
