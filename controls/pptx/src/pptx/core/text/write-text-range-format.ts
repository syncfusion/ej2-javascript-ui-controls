/**
 * Writes explicit character formatting onto a glyph range of one paragraph, splitting runs at the range boundaries.
 *
 * @remarks Runs, fields and hard breaks keep every other property; a run is replaced only when its properties change
 * (no change leaves the paragraph untouched and reports `false`). Original `rPr` elements are never mutated in place, so a
 * failing multi-paragraph operation can restore the `children` arrays it replaced. Internal.
 */
import { assertSplittable, cloneElement, setText } from './text-range-write-utils';
import { applyCharFormatEdits, CharFormatEdit } from './char-format-edit';
import { OoxmlElement, OoxmlText, serializeXml } from '../xml/dom';
import { asMutable, findChild } from '../shapes/dom-utils';
import { ShapeTextError, partNameOptions } from '../shapes/errors';
import { arrayAt } from '../util/es5-compat';
import { TextRangeContent, readTextRangeContent } from './text-range-content';
import { HaystackRun } from './find/types';

interface Selected { readonly element: OoxmlElement; readonly text: string; readonly start: number; readonly end: number; }

/**
 * @param {OoxmlElement | undefined} carrier - Existing `rPr` / `endParaRPr`.
 * @param {OoxmlElement} template - Run or paragraph supplying namespace and prefix.
 * @param {string} localName - `rPr` or `endParaRPr`.
 * @param {ReadonlyArray<CharFormatEdit>} edits - Validated edits.
 * @returns {OoxmlElement | undefined} The edited detached clone, or `undefined` when nothing changes.
 */
export function editedCarrier(carrier: OoxmlElement | undefined, template: OoxmlElement, localName: string,
                       edits: ReadonlyArray<CharFormatEdit>, partName?: string): OoxmlElement | undefined {
    const work: OoxmlElement = carrier === undefined ?
        { kind: 'element', namespaceUri: template.namespaceUri, localName,
            prefixHint: template.prefixHint === undefined ? 'a' : template.prefixHint, attributes: [], children: [] } :
        cloneElement(carrier);
    applyCharFormatEdits(work, edits, partName);
    if (carrier === undefined) {
        return work.attributes.length === 0 && work.children.length === 0 ? undefined : work;
    }
    return serializeXml(work) === serializeXml(carrier) ? undefined : work;
}

/**
 * @param {OoxmlElement} run - Run, field or break element.
 * @param {OoxmlElement} properties - Replacement `rPr`.
 * @returns {OoxmlElement} Detached clone carrying the new `rPr` as its first child (schema order).
 */
export function withProperties(run: OoxmlElement, properties: OoxmlElement): OoxmlElement {
    const copy: OoxmlElement = cloneElement(run);
    const rest: Array<OoxmlElement | OoxmlText> = copy.children.filter((child: OoxmlElement | OoxmlText): boolean =>
        !(child.kind === 'element' && child.namespaceUri === run.namespaceUri && child.localName === 'rPr'));
    const next: Array<OoxmlElement | OoxmlText> = [properties];
    rest.forEach((child: OoxmlElement | OoxmlText): void => { next.push(child); });
    asMutable(copy).children = next;
    return copy;
}

/**
 * @param {OoxmlElement} paragraph - Live paragraph under a validated canonical range owner.
 * @param {number} start - Inclusive glyph offset.
 * @param {number} end - Exclusive glyph offset.
 * @param {ReadonlyArray<CharFormatEdit>} edits - Validated edits; empty means nothing to do.
 * @param {string | undefined} partName - Diagnostic owner.
 * @param {boolean} wholeParagraph - Also edit empty runs, every hard break and `endParaRPr` (whole-shape application).
 * @returns {boolean} Whether the paragraph's children changed.
 * @throws {ShapeTextError} A range that cuts through a field, or a run with unsupported metadata at a boundary.
 * @internal
 */
export function formatParagraphRange(paragraph: OoxmlElement, start: number, end: number, edits: ReadonlyArray<CharFormatEdit>,
                                     partName: string | undefined, wholeParagraph: boolean): boolean {
    if (edits.length === 0) { return false; }
    const content: TextRangeContent = readTextRangeContent(paragraph);
    const ns: string = paragraph.namespaceUri;
    const selected: Selected[] = [];
    content.map.runs.forEach((run: HaystackRun, index: number): void => {
        const element: OoxmlElement = arrayAt(content.elements, index);
        const from: number = Math.max(0, start - run.startInHaystack);
        const to: number = Math.min(run.text.length, end - run.startInHaystack);
        const zeroLength: boolean = run.text.length === 0;
        if (zeroLength) {
            const at: number = run.startInHaystack;
            const inside: boolean = wholeParagraph ? at >= start && at <= end : at > start && at < end;
            if (inside) { selected.push({ element, text: '', start: 0, end: 0 }); }
            return;
        }
        if (from >= to) { return; }
        if (element.localName === 'fld' && (from !== 0 || to !== run.text.length)) {
            throw new ShapeTextError('Partial field formatting requires a whole field selection', partNameOptions(partName));
        }
        selected.push({ element, text: run.text, start: from, end: to });
    });
    const replacements: Map<OoxmlElement, ReadonlyArray<OoxmlElement>> = new Map();
    selected.forEach((node: Selected): void => {
        const properties: OoxmlElement | undefined = editedCarrier(findChild(node.element, ns, 'rPr'), node.element, 'rPr', edits, partName);
        if (properties === undefined) { return; }
        const changed: OoxmlElement = withProperties(node.element, properties);
        if (node.start === 0 && node.end === node.text.length) { replacements.set(node.element, [changed]); return; }
        assertSplittable(node.element, ns, partName);
        const pieces: OoxmlElement[] = [];
        if (node.start > 0) {
            const before: OoxmlElement = cloneElement(node.element);
            setText(before, node.text.slice(0, node.start)); pieces.push(before);
        }
        setText(changed, node.text.slice(node.start, node.end)); pieces.push(changed);
        if (node.end < node.text.length) {
            const after: OoxmlElement = cloneElement(node.element);
            setText(after, node.text.slice(node.end)); pieces.push(after);
        }
        replacements.set(node.element, pieces);
    });
    const children: Array<OoxmlElement | OoxmlText> = [];
    paragraph.children.forEach((child: OoxmlElement | OoxmlText): void => {
        const replacement: ReadonlyArray<OoxmlElement> | undefined = child.kind === 'element' ? replacements.get(child) : undefined;
        if (replacement) { replacement.forEach((node: OoxmlElement): void => { children.push(node); }); } else { children.push(child); }
    });
    let changed: boolean = replacements.size > 0;
    if (wholeParagraph) {
        const existing: OoxmlElement | undefined = findChild(paragraph, ns, 'endParaRPr');
        const edited: OoxmlElement | undefined = editedCarrier(existing, paragraph, 'endParaRPr', edits, partName);
        if (edited !== undefined) {
            const at: number = existing === undefined ? -1 : children.indexOf(existing);
            if (at >= 0) { children.splice(at, 1, edited); } else { children.push(edited); }
            changed = true;
        }
    }
    if (!changed) { return false; }
    asMutable(paragraph).children = children;
    return true;
}
