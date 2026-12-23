/**
 * DOM helpers for editing text inside table cells (plan group 7).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * Tables are painted as HTML (`td` cells with one `p` per paragraph), so a pointer position and a caret are mapped through the
 * DOM, never through the XML. A position is plain data (paragraph index and UTF-16 offset); nothing here keeps a node.
 */

/** Selector of the paragraphs inside a table cell. */
const TABLE_PARAGRAPH: string = '.ej2-pptx-table-paragraph';

/** Size of the text an empty cell will hold: PowerPoint's default table text, 18 pt. */
const EMPTY_CELL_FONT_PT: number = 18;

/** A cell found in the painted slide. @private */
export interface CellRef {
    /** Table shape id. */
    readonly shapeId: string;
    /** Row index. */
    readonly row: number;
    /** Column index. */
    readonly column: number;
    /** The cell element. */
    readonly element: HTMLElement;
}

/** A caret position inside one cell. @private */
export interface CellPoint {
    /** Paragraph index. */
    readonly para: number;
    /** Offset in the paragraph. */
    readonly offset: number;
}

/** A DOM position. */
interface DomPosition {
    /** Node. */
    readonly node: Node;
    /** Offset in the node. */
    readonly offset: number;
}

/**
 * The caret rectangle in client pixels.
 *
 * @private
 */
export interface CaretBox {
    /** Left. */
    readonly left: number;
    /** Top. */
    readonly top: number;
    /** Height. */
    readonly height: number;
}

/**
 * @param {HTMLElement} element - A table cell
 * @returns {CellRef | undefined} The reference, or undefined when the cell has no table
 */
function refOf(element: HTMLElement): CellRef | undefined {
    const table: Element | null = element.closest('.ej2-pptx-table');
    const shapeId: string | undefined = table ? (table as HTMLElement).dataset.shapeId : undefined;
    if (shapeId === undefined || element.dataset.row === undefined || element.dataset.column === undefined) {
        return undefined;
    }
    return { shapeId, row: Number(element.dataset.row), column: Number(element.dataset.column), element };
}

/**
 * Finds the painted cell under a client position.
 *
 * @param {HTMLElement} content - Slide content host
 * @param {number} clientX - Client x
 * @param {number} clientY - Client y
 * @returns {CellRef | undefined} The cell, or undefined
 * @private
 */
export function cellAtPoint(content: HTMLElement, clientX: number, clientY: number): CellRef | undefined {
    const cells: HTMLElement[] = Array.from(content.querySelectorAll('.ej2-pptx-table-cell')) as HTMLElement[];
    for (let i: number = cells.length - 1; i >= 0; i--) {
        const rect: ClientRect | DOMRect = cells[i].getBoundingClientRect();
        if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
            return refOf(cells[i]);
        }
    }
    return undefined;
}

/**
 * Finds a painted cell by id.
 *
 * @param {HTMLElement} content - Slide content host
 * @param {string} shapeId - Table shape id
 * @param {number} row - Row
 * @param {number} column - Column
 * @returns {HTMLElement | undefined} The cell element
 * @private
 */
export function findCell(content: HTMLElement, shapeId: string, row: number, column: number): HTMLElement | undefined {
    const tables: HTMLElement[] = Array.from(content.querySelectorAll('.ej2-pptx-table')) as HTMLElement[];
    for (const table of tables) {
        if (table.dataset.shapeId !== shapeId) {
            continue;
        }
        const cell: Element | null = table.querySelector('[data-row="' + row + '"][data-column="' + column + '"]');
        if (cell) {
            return cell as HTMLElement;
        }
    }
    return undefined;
}

/**
 * @param {HTMLElement} cell - A cell
 * @param {string} selector - CSS selector of the paragraph elements (table cells by default)
 * @returns {HTMLElement[]} Its paragraph elements
 * @private
 */
export function paragraphsOf(cell: HTMLElement, selector: string = TABLE_PARAGRAPH): HTMLElement[] {
    return Array.from(cell.querySelectorAll(selector)) as HTMLElement[];
}

/**
 * Whether a break element stands for a character (it does unless it only keeps an empty paragraph open).
 *
 * @param {HTMLElement} paragraph - Paragraph element
 * @returns {boolean} True when `<br>` elements count
 */
function breaksCount(paragraph: HTMLElement): boolean {
    const walker: TreeWalker = textWalker(paragraph);
    for (let node: Node | null = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.nodeType === 3 && (node.nodeValue || '').length > 0) {
            return true;
        }
    }
    return false;
}

/**
 * Walks the text and break nodes of a paragraph, leaving out what is only decoration: text inside an `aria-hidden` element (such as the
 * bullet or number marker of a notes paragraph) is not part of the text the model holds.
 *
 * @param {HTMLElement} paragraph - Paragraph element
 * @returns {TreeWalker} The walker
 */
function textWalker(paragraph: HTMLElement): TreeWalker {
    return document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
        acceptNode: (node: Node): number => {
            const owner: Element | null = node.nodeType === 3 ? node.parentElement : (node as Element);
            const hidden: Element | null = owner ? owner.closest('[aria-hidden="true"]') : null;
            return hidden && paragraph.contains(hidden) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
    });
}

/**
 * Text length of one paragraph in UTF-16 units.
 *
 * @param {HTMLElement} paragraph - Paragraph element
 * @returns {number} Length
 * @private
 */
export function paragraphLength(paragraph: HTMLElement): number {
    let length: number = 0;
    const counts: boolean = breaksCount(paragraph);
    const walker: TreeWalker = textWalker(paragraph);
    for (let node: Node | null = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.nodeType === 3) {
            length += (node.nodeValue || '').length;
        } else if ((node as Element).tagName === 'BR' && counts) {
            length += 1;
        }
    }
    return length;
}

/**
 * Maps a paragraph offset to a DOM position.
 *
 * @param {HTMLElement} paragraph - Paragraph element
 * @param {number} offset - Offset
 * @returns {DomPosition} DOM position
 */
function locate(paragraph: HTMLElement, offset: number): DomPosition {
    let remaining: number = offset;
    const counts: boolean = breaksCount(paragraph);
    const walker: TreeWalker = textWalker(paragraph);
    let lastText: Node | undefined;
    for (let node: Node | null = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.nodeType === 3) {
            const length: number = (node.nodeValue || '').length;
            if (remaining <= length) {
                return { node, offset: remaining };
            }
            remaining -= length;
            lastText = node;
        } else if ((node as Element).tagName === 'BR' && counts) {
            if (remaining === 0 && node.parentNode) {
                return { node: node.parentNode, offset: Array.prototype.indexOf.call(node.parentNode.childNodes, node) };
            }
            remaining -= 1;
        }
    }
    return lastText ? { node: lastText, offset: (lastText.nodeValue || '').length } : { node: paragraph, offset: 0 };
}

/**
 * Client rectangle of the caret at a position.
 *
 * @param {HTMLElement} cell - The cell
 * @param {number} para - Paragraph
 * @param {number} offset - Offset
 * @param {string} selector - CSS selector of the paragraph elements (table cells by default)
 * @returns {CaretBox | undefined} The caret box in client pixels
 * @private
 */
export function caretClientRect(cell: HTMLElement, para: number, offset: number, selector: string = TABLE_PARAGRAPH): CaretBox | undefined {
    const paragraphs: HTMLElement[] = paragraphsOf(cell, selector);
    const paragraph: HTMLElement | undefined = paragraphs[Math.min(para, paragraphs.length - 1)];
    if (!paragraph) {
        // An empty cell has no painted paragraph: the caret sits at the start of its content box, one line high.
        const box: ClientRect | DOMRect = cell.getBoundingClientRect();
        const style: CSSStyleDeclaration = getComputedStyle(cell);
        // The cell's own font size is unscaled CSS pixels; the default table text is 18 pt, and the page may be zoomed.
        const zoom: number = cell.offsetWidth > 0 ? box.width / cell.offsetWidth : 1;
        const size: number = (EMPTY_CELL_FONT_PT * 96 / 72) * (zoom > 0 ? zoom : 1);
        return {
            left: box.left + ((parseFloat(style.paddingLeft) || 0) + (parseFloat(style.borderLeftWidth) || 0)) * zoom,
            top: box.top + ((parseFloat(style.paddingTop) || 0) + (parseFloat(style.borderTopWidth) || 0)) * zoom,
            height: Math.min(size * 1.2, Math.max(4, box.height - (parseFloat(style.paddingTop) || 0) * zoom -
                (parseFloat(style.paddingBottom) || 0) * zoom))
        };
    }
    const at: DomPosition = locate(paragraph, offset);
    const range: Range = document.createRange();
    range.setStart(at.node, at.offset);
    range.collapse(true);
    const rects: ClientRect[] | DOMRect[] = Array.from(range.getClientRects()) as DOMRect[];
    const rect: ClientRect | DOMRect = rects.length > 0 ? rects[0] : range.getBoundingClientRect();
    if (rect.height > 0) {
        return { left: rect.left, top: rect.top, height: rect.height };
    }
    const box: ClientRect | DOMRect = paragraph.getBoundingClientRect();
    // The paragraph box is one painted line high (already scaled); a collapsed one falls back to the default text size.
    const zoom: number = paragraph.offsetWidth > 0 ? box.width / paragraph.offsetWidth : 1;
    const fallback: number = EMPTY_CELL_FONT_PT * 96 / 72 * 1.2 * (zoom > 0 ? zoom : 1);
    return { left: box.left, top: box.top, height: box.height > 0 ? box.height : fallback };
}

/**
 * A rectangle in client pixels.
 *
 * @private
 */
export interface RectBox extends CaretBox {
    /** Width. */
    readonly width: number;
}

/**
 * Paragraph and offset under a client position inside a cell (the end of the nearest paragraph when the position is not on text).
 *
 * @param {HTMLElement} cell - The cell
 * @param {number} clientX - Client x
 * @param {number} clientY - Client y
 * @param {string} selector - CSS selector of the paragraph elements (table cells by default)
 * @returns {CellPoint} The caret position
 * @private
 */
export function pointInCell(cell: HTMLElement, clientX: number, clientY: number, selector: string = TABLE_PARAGRAPH): CellPoint {
    const paragraphs: HTMLElement[] = paragraphsOf(cell, selector);
    if (paragraphs.length === 0) {
        return { para: 0, offset: 0 };
    }
    // The paragraph under (or nearest above) the pointer.
    let best: number = 0;
    for (let index: number = 0; index < paragraphs.length; index++) {
        if (clientY >= paragraphs[index].getBoundingClientRect().top) {
            best = index;
        }
    }
    return { para: best, offset: offsetAtPoint(paragraphs[best], clientX, clientY) };
}

/**
 * Offset in a paragraph nearest to a client point, found from the painted geometry of its characters. (The browser's own caret
 * hit-test is not used: the editing overlay lies over the table, so it would answer for the overlay, not the text.)
 *
 * @param {HTMLElement} paragraph - Paragraph element
 * @param {number} x - Client x
 * @param {number} y - Client y
 * @returns {number} UTF-16 offset
 */
function offsetAtPoint(paragraph: HTMLElement, x: number, y: number): number {
    const counts: boolean = breaksCount(paragraph);
    const glyphs: Array<{ offset: number; left: number; right: number; top: number; bottom: number }> = [];
    let offset: number = 0;
    const walker: TreeWalker = textWalker(paragraph);
    const range: Range = document.createRange();
    for (let node: Node | null = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.nodeType === 3) {
            const length: number = (node.nodeValue || '').length;
            for (let i: number = 0; i < length; i++) {
                range.setStart(node, i);
                range.setEnd(node, i + 1);
                const rect: DOMRect | undefined = Array.from(range.getClientRects())[0] as DOMRect | undefined;
                if (rect && rect.width >= 0 && rect.height > 0) {
                    glyphs.push({ offset: offset + i, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
                }
            }
            offset += length;
        } else if ((node as Element).tagName === 'BR' && counts) {
            offset += 1;
        }
    }
    if (glyphs.length === 0) {
        return 0;
    }
    // The line nearest to the pointer, then the gap nearest to it along that line.
    let line: { top: number; bottom: number } = glyphs[0];
    let distance: number = Infinity;
    glyphs.forEach((glyph: { top: number; bottom: number }): void => {
        const away: number = y < glyph.top ? glyph.top - y : y > glyph.bottom ? y - glyph.bottom : 0;
        if (away < distance) {
            distance = away;
            line = glyph;
        }
    });
    const onLine: Array<{ offset: number; left: number; right: number }> = glyphs.filter(
        (glyph: { top: number; bottom: number }): boolean =>
            Math.abs(glyph.top - line.top) < 2 && Math.abs(glyph.bottom - line.bottom) < 2);
    const first: { offset: number; left: number; right: number } = onLine[0];
    if (x <= first.left) {
        return first.offset;
    }
    for (const glyph of onLine) {
        if (x < (glyph.left + glyph.right) / 2) {
            return glyph.offset;
        }
        if (x < glyph.right) {
            return glyph.offset + 1;
        }
    }
    return onLine[onLine.length - 1].offset + 1;
}

/**
 * Text of one paragraph as the editing model counts it (a line break counts as one character).
 *
 * @param {HTMLElement} paragraph - Paragraph element
 * @returns {string} The text
 * @private
 */
export function cellParagraphText(paragraph: HTMLElement): string {
    let text: string = '';
    const counts: boolean = breaksCount(paragraph);
    const walker: TreeWalker = textWalker(paragraph);
    for (let node: Node | null = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.nodeType === 3) {
            text += node.nodeValue || '';
        } else if ((node as Element).tagName === 'BR' && counts) {
            text += '\n';
        }
    }
    return text;
}

/**
 * Start of the word at or before an offset (for Ctrl+Left and word selection).
 *
 * @param {string} text - Paragraph text
 * @param {number} offset - Offset
 * @returns {number} Offset of the word start
 * @private
 */
export function previousWordStart(text: string, offset: number): number {
    let at: number = Math.min(offset, text.length);
    while (at > 0 && /\s/.test(text.charAt(at - 1))) {
        at--;
    }
    while (at > 0 && !/\s/.test(text.charAt(at - 1))) {
        at--;
    }
    return at;
}

/**
 * Start of the next word after an offset (for Ctrl+Right).
 *
 * @param {string} text - Paragraph text
 * @param {number} offset - Offset
 * @returns {number} Offset after the word and the spaces that follow it
 * @private
 */
export function nextWordStart(text: string, offset: number): number {
    let at: number = Math.max(0, offset);
    while (at < text.length && !/\s/.test(text.charAt(at))) {
        at++;
    }
    while (at < text.length && /\s/.test(text.charAt(at))) {
        at++;
    }
    return at;
}

/**
 * A range of offsets in one paragraph.
 *
 * @private
 */
export interface WordRange {
    /** Start offset. */
    readonly start: number;
    /** End offset. */
    readonly end: number;
}

/**
 * The word under an offset (a double click). Spaces select the space run.
 *
 * @param {string} text - Paragraph text
 * @param {number} offset - Offset
 * @returns {WordRange} The range
 * @private
 */
export function wordAt(text: string, offset: number): WordRange {
    const at: number = Math.min(Math.max(0, offset), text.length);
    const probe: number = at < text.length ? at : Math.max(0, at - 1);
    if (text.length === 0) {
        return { start: 0, end: 0 };
    }
    const space: boolean = /\s/.test(text.charAt(probe));
    let start: number = probe;
    let end: number = probe + 1;
    while (start > 0 && /\s/.test(text.charAt(start - 1)) === space) {
        start--;
    }
    while (end < text.length && /\s/.test(text.charAt(end)) === space) {
        end++;
    }
    return { start, end };
}

/**
 * Client rectangles that cover a text range inside one cell (one per line box).
 *
 * @param {HTMLElement} cell - The cell
 * @param {CellPoint} start - Range start
 * @param {CellPoint} end - Range end (not before start)
 * @param {string} selector - CSS selector of the paragraph elements (table cells by default)
 * @returns {Array.<RectBox>} Rectangles in client pixels
 * @private
 */
export function rangeClientRects(cell: HTMLElement, start: CellPoint, end: CellPoint, selector: string = TABLE_PARAGRAPH): RectBox[] {
    const paragraphs: HTMLElement[] = paragraphsOf(cell, selector);
    const out: RectBox[] = [];
    for (let index: number = start.para; index <= end.para && index < paragraphs.length; index++) {
        const paragraph: HTMLElement = paragraphs[index];
        const from: number = index === start.para ? start.offset : 0;
        const to: number = index === end.para ? end.offset : paragraphLength(paragraph);
        if (to <= from) {
            continue;
        }
        const a: DomPosition = locate(paragraph, from);
        const b: DomPosition = locate(paragraph, to);
        const range: Range = document.createRange();
        range.setStart(a.node, a.offset);
        range.setEnd(b.node, b.offset);
        const rects: DOMRect[] = Array.from(range.getClientRects()) as DOMRect[];
        rects.forEach((rect: DOMRect): void => {
            if (rect.width > 0 && rect.height > 0) {
                out.push({ left: rect.left, top: rect.top, height: rect.height, width: rect.width });
            }
        });
    }
    return out;
}
