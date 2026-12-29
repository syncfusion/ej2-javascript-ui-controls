import { OoxmlElement, OoxmlText, parseXml, serializeXml } from '../xml/dom';
import { asMutable, findChild } from '../shapes/dom-utils';
import { ShapeTextError, partNameOptions } from '../shapes/errors';
import { SecurityLimits } from '../security/limits';
import { PackageLimitError } from '../security/errors';
import { TextRangeContent } from './text-range-content';
import { assertSplittable, cloneElement, setText } from './text-range-write-utils';
import { arrayAt } from '../util/es5-compat';
import { HaystackRun } from './find/types';

type Child = OoxmlElement | OoxmlText;

/** One content node of a paragraph with its glyph-stream span. @internal */
interface Piece {
    readonly element: OoxmlElement;
    readonly start: number;
    readonly end: number;
    readonly text: string;
}

/**
 * @param {TextRangeContent} content - Current canonical content index.
 * @returns {Piece[]} Content nodes (runs, fields, breaks) with their spans.
 */
function piecesOf(content: TextRangeContent): Piece[] {
    return content.map.runs.map((run: HaystackRun, index: number): Piece => ({
        element: arrayAt(content.elements, index), start: run.startInHaystack,
        end: run.startInHaystack + run.text.length, text: run.text
    }));
}

/**
 * @param {OoxmlElement} candidate - Fully built replacement tree.
 * @param {SecurityLimits} limits - Body limits.
 * @param {string | undefined} partName - Diagnostic owner.
 * @returns {void} Throws before any live write when the candidate would violate limits or bindings.
 */
function preflight(candidate: OoxmlElement, limits: SecurityLimits, partName: string | undefined): void {
    const xml: string = serializeXml(candidate);
    const bytes: number = new TextEncoder().encode(xml).length;
    if (bytes > limits.singlePartUncompressedBytes) {
        throw new PackageLimitError('singlePartUncompressedBytes', { ...partNameOptions(partName), actual: bytes });
    }
    parseXml(xml, { limits, ...partNameOptions(partName) });
}

/**
 * @param {OoxmlElement} run - Regular run to rewrite.
 * @param {string} value - New run text.
 * @param {string | undefined} partName - Diagnostic owner.
 * @returns {OoxmlElement} Clone with the new text, same properties.
 */
function withText(run: OoxmlElement, value: string, partName: string | undefined): OoxmlElement {
    const carrier: OoxmlElement | undefined = findChild(run, run.namespaceUri, 't');
    if (!carrier || carrier.children.some((node: Child): boolean => node.kind !== 'text')) {
        throw new ShapeTextError('Unsupported text carrier cannot be edited safely', partNameOptions(partName));
    }
    const copy: OoxmlElement = cloneElement(run);
    setText(copy, value);
    return copy;
}

/**
 * Removes the glyphs in `[start, end)` of one paragraph.
 *
 * Runs wholly inside the range are removed, runs cut by it keep their properties and lose the
 * covered text, hard breaks strictly inside are removed, and a range that cuts through a field is rejected.
 *
 * @param {OoxmlElement} paragraph - Live `a:p`.
 * @param {OoxmlElement} scope - Owning text body.
 * @param {TextRangeContent} content - Current canonical content index.
 * @param {number} start - Inclusive UTF-16 offset.
 * @param {number} end - Exclusive UTF-16 offset.
 * @param {SecurityLimits} limits - Body limits.
 * @param {string | undefined} partName - Diagnostic owner.
 * @returns {boolean} Whether the paragraph changed.
 */
export function removeParagraphText(paragraph: OoxmlElement, scope: OoxmlElement, content: TextRangeContent,
                                    start: number, end: number, limits: SecurityLimits, partName: string | undefined): boolean {
    if (start === end) { return false; }
    const pieces: Piece[] = piecesOf(content);
    const lookup: Map<OoxmlElement, Piece> = new Map();
    pieces.forEach((piece: Piece): void => { lookup.set(piece.element, piece); });
    const children: Child[] = [];
    let changed: boolean = false;
    for (const child of paragraph.children) {
        const piece: Piece | undefined = child.kind === 'element' ? lookup.get(child) : undefined;
        if (!piece) { children.push(child); continue; }
        const name: string = piece.element.localName;
        if (name === 'br') {
            if (piece.start > start && piece.start < end) { changed = true; } else { children.push(child); }
            continue;
        }
        const overlaps: boolean = piece.start < end && piece.end > start;
        const empty: boolean = piece.start === piece.end;
        if (empty) {
            if (piece.start >= start && piece.end <= end) { changed = true; } else { children.push(child); }
            continue;
        }
        if (!overlaps) { children.push(child); continue; }
        const covered: boolean = piece.start >= start && piece.end <= end;
        if (covered) { changed = true; continue; }
        if (name !== 'r') {
            throw new ShapeTextError('Range cuts through a field', partNameOptions(partName));
        }
        const keepLeft: string = piece.text.slice(0, Math.max(0, start - piece.start));
        const keepRight: string = piece.text.slice(Math.min(piece.text.length, end - piece.start));
        children.push(withText(piece.element, keepLeft + keepRight, partName));
        changed = true;
    }
    if (!changed) { return false; }
    const replacement: OoxmlElement = { ...paragraph, children };
    preflight(scope === paragraph ? replacement : replaceChild(scope, paragraph, replacement, partName), limits, partName);
    asMutable(paragraph).children = children;
    return true;
}

/**
 * @param {OoxmlElement} scope - Text body.
 * @param {OoxmlElement} original - Child to replace.
 * @param {OoxmlElement} replacement - Replacement child.
 * @param {string | undefined} partName - Diagnostic owner.
 * @returns {OoxmlElement} Candidate body.
 */
function replaceChild(scope: OoxmlElement, original: OoxmlElement, replacement: OoxmlElement, partName: string | undefined): OoxmlElement {
    if (scope.children.filter((node: Child): boolean => node === original).length !== 1) {
        throw new ShapeTextError('stale text body ownership', partNameOptions(partName));
    }
    return { ...scope, children: scope.children.map((node: Child): Child => node === original ? replacement : node) };
}

/**
 * Splits one paragraph in two at an offset (the Enter key).
 *
 * Both halves keep the paragraph properties (`a:pPr`) and end-of-paragraph run properties. A run cut by
 * the offset is split into two runs with the same properties; a field cut by the offset is rejected.
 * Content that starts exactly at the offset, including a hard break, moves to the new paragraph.
 *
 * @param {OoxmlElement} txBody - Owning text body.
 * @param {OoxmlElement} paragraph - Live `a:p` to split.
 * @param {TextRangeContent} content - Current canonical content index.
 * @param {number} offset - UTF-16 offset.
 * @param {SecurityLimits} limits - Body limits.
 * @param {string | undefined} partName - Diagnostic owner.
 * @returns {void} Nothing.
 */
export function splitParagraph(txBody: OoxmlElement, paragraph: OoxmlElement, content: TextRangeContent, offset: number,
                               limits: SecurityLimits, partName: string | undefined): void {
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > content.text.length) {
        throw new ShapeTextError('Invalid paragraph split offset', partNameOptions(partName));
    }
    const lookup: Map<OoxmlElement, Piece> = new Map();
    piecesOf(content).forEach((piece: Piece): void => { lookup.set(piece.element, piece); });
    const left: Child[] = [];
    const right: Child[] = [];
    for (const child of paragraph.children) {
        if (child.kind !== 'element') { left.push(child); continue; }
        const name: string = child.localName;
        if (name === 'pPr') { left.push(child); right.push(cloneElement(child)); continue; }
        if (name === 'endParaRPr') { left.push(cloneElement(child)); right.push(child); continue; }
        const piece: Piece | undefined = lookup.get(child);
        if (!piece) { left.push(child); continue; }
        if (piece.start >= offset) { right.push(child); continue; }
        if (piece.end <= offset) { left.push(child); continue; }
        if (name !== 'r') { throw new ShapeTextError('Paragraph split inside a field', partNameOptions(partName)); }
        assertSplittable(piece.element, paragraph.namespaceUri, partName);
        left.push(withText(piece.element, piece.text.slice(0, offset - piece.start), partName));
        right.push(withText(piece.element, piece.text.slice(offset - piece.start), partName));
    }
    const created: OoxmlElement = { ...cloneElement(paragraph), children: right };
    const keptLeft: OoxmlElement = { ...paragraph, children: left };
    const position: number = txBody.children.indexOf(paragraph);
    if (position < 0) { throw new ShapeTextError('stale text body ownership', partNameOptions(partName)); }
    const nextChildren: Child[] = txBody.children.slice();
    nextChildren.splice(position, 1, keptLeft, created);
    preflight({ ...txBody, children: nextChildren }, limits, partName);
    asMutable(paragraph).children = left;
    asMutable(txBody).children.splice(position + 1, 0, created);
}

/**
 * Merges a paragraph with the one after it (Backspace at the start of the later paragraph).
 *
 * The merged paragraph keeps the first paragraph's properties; its text is the first paragraph's runs
 * followed by the second's. The end-of-paragraph properties come from the second paragraph when it has them.
 *
 * @param {OoxmlElement} txBody - Owning text body.
 * @param {OoxmlElement} first - Live `a:p`.
 * @param {OoxmlElement} second - Live `a:p` that directly follows `first`.
 * @param {SecurityLimits} limits - Body limits.
 * @param {string | undefined} partName - Diagnostic owner.
 * @returns {number} UTF-16 length of the first paragraph's text before the merge (the caret offset after merging).
 */
export function mergeParagraphs(txBody: OoxmlElement, first: OoxmlElement, second: OoxmlElement,
                                limits: SecurityLimits, partName: string | undefined): number {
    const firstIndex: number = txBody.children.indexOf(first);
    const secondIndex: number = txBody.children.indexOf(second);
    if (firstIndex < 0 || secondIndex < 0) { throw new ShapeTextError('stale text body ownership', partNameOptions(partName)); }
    const isPara: (node: Child) => boolean = (node: Child): boolean =>
        node.kind === 'element' && node.namespaceUri === first.namespaceUri && node.localName === 'p';
    if (txBody.children.slice(firstIndex + 1, secondIndex).some(isPara)) {
        throw new ShapeTextError('Paragraphs to merge are not adjacent', partNameOptions(partName));
    }
    const isMeta: (node: Child, name: string) => boolean = (node: Child, name: string): boolean =>
        node.kind === 'element' && node.localName === name;
    const secondEnd: Child | undefined = second.children.filter((node: Child): boolean => isMeta(node, 'endParaRPr'))[0];
    const head: Child[] = first.children.filter((node: Child): boolean => !isMeta(node, 'endParaRPr'));
    const firstEnd: Child | undefined = first.children.filter((node: Child): boolean => isMeta(node, 'endParaRPr'))[0];
    const tail: Child[] = second.children.filter((node: Child): boolean => !isMeta(node, 'endParaRPr') && !isMeta(node, 'pPr'));
    const endProps: Child | undefined = secondEnd || firstEnd;
    const merged: Child[] = head.concat(tail, endProps ? [endProps] : []);
    const caret: number = firstLength(first);
    const nextChildren: Child[] = txBody.children.slice();
    nextChildren.splice(firstIndex, secondIndex - firstIndex + 1, { ...first, children: merged });
    preflight({ ...txBody, children: nextChildren }, limits, partName);
    asMutable(first).children = merged;
    asMutable(txBody).children.splice(secondIndex, 1);
    return caret;
}

/**
 * @param {OoxmlElement} paragraph - Paragraph.
 * @returns {number} UTF-16 length of its run, field and break text.
 */
function firstLength(paragraph: OoxmlElement): number {
    let total: number = 0;
    for (const child of paragraph.children) {
        if (child.kind === 'element' && ['r', 'fld'].indexOf(child.localName) >= 0) {
            const carrier: OoxmlElement | undefined = findChild(child, paragraph.namespaceUri, 't');
            total += carrier ? carrier.children.map((node: Child): string => node.kind === 'text' ? node.text : '').join('').length : 0;
        }
    }
    return total;
}
