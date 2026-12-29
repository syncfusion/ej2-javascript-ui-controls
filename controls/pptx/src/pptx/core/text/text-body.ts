import { readTextBodyDirectProperties } from './read-text-body-properties';
import { TextRange, TextRangeAnchor } from './text-range';
import { readTextRangeContent } from './text-range-content';
import { mergeParagraphs, splitParagraph } from './text-edit-operations';
import { ownerNamespace } from '../xml/office-dialect';
import { TextSpan, listParagraphElements } from './text-span';
import { TextFont, TextFormatHost, TextFormatSegment, readSegmentsState } from './text-font-format';
import { TextFormattingState } from './text-format-types';
import { ParagraphRange } from './paragraph-range';
/**
 * Shape text body (`txBody` / `CT_TextBody`) — direct paragraphs and text parts.
 */
import { asMutable, findChild, MutableOoxmlElement, getAttr } from '../shapes/dom-utils';
import { DML_NS } from '../shapes/constants';
import { ShapeTextError, partNameOptions } from '../shapes/errors';
import { SecurityLimits } from '../security/limits';
import { OoxmlAttribute, OoxmlElement } from '../xml/index';
import { Paragraph } from './paragraph';
import { PictureMediaAccess } from '../pictures/media-access';
import { assertNotLastParagraph, createParagraphCollection, ParagraphCollection } from './paragraph-collection';
import { arrayAt } from '../util/es5-compat';
import { OoxmlText } from '../xml/dom';
import {
    TextBodyProperties
} from './text-layout-types';

/**
 * Text body bound to a shape's `txBody`.
 *
 * @remarks
 * Exposes **direct** paragraph and run structure only. Inheritance resolution
 * (layout / master / theme) is out of scope for this surface.
 *
 * Spec: `dml-main.xsd` `CT_TextBody` — `bodyPr`, optional `lstStyle`, one or more `p`.
 */
export class TextBody {
    private readonly txBody: OoxmlElement;
    private readonly partName: string | undefined;
    private readonly limits: SecurityLimits;
    /** Optional mutation hook forwarded to paragraphs/text parts. */
    private readonly onMutate: (() => void) | undefined;
    /** Slide media access for picture bullets. */
    private readonly media: PictureMediaAccess | undefined;
    /** Cached {@link ParagraphCollection} proxy bound to this text body. */
    private paragraphsCollection: ParagraphCollection | undefined;
    private fontInstance: TextFont | undefined;
    /**
     * @internal
     * @param {OoxmlElement} txBody - Live `p:txBody` or `a:txBody` element.
     * @param {SecurityLimits} limits - Security limits forwarded to text parts.
     * @param {string} partName - Slide part name for diagnostics.
     * @param {*} onMutate - Optional callback invoked after a successful text mutation.
     */
    constructor(txBody: OoxmlElement, limits: SecurityLimits, partName?: string, onMutate?: () => void,
                media?: PictureMediaAccess) {
        this.txBody = txBody;
        this.limits = limits;
        this.partName = partName;
        this.onMutate = onMutate;
        this.media = media;
    }
    /**
     * Live `txBody` element this body is bound to.
     *
     * @internal
     * @returns {OoxmlElement} The result.
     */
    getElement(): OoxmlElement {
        return this.txBody;
    }
    /**
     * Mutation hook forwarded to paragraphs and text parts, if any.
     *
     * @internal
     * @returns {(() => void) | undefined} The result.
     */
    getOnMutate(): (() => void) | undefined {
        return this.onMutate;
    }
    /**
     * Sets the shrink amounts of an existing "shrink text on overflow" (`a:normAutofit`) body. A scale of 100 and a
     * reduction of 0 remove the attributes (the schema defaults). Throws when the body does not use normal autofit.
     *
     * @internal Editor-only: the editor recomputes the fit while the user types; documents are never re-fitted on open.
     * @param {number} fontScalePercent - Font scale, 1 to 100.
     * @param {number} lineSpacingReductionPercent - Line spacing reduction, 0 to 100.
     * @param {boolean} createIfMissing - When the autofit is inherited (a placeholder), write a direct `a:normAutofit` first.
     * @returns {void}
     */
    setNormalAutofitScale(fontScalePercent: number, lineSpacingReductionPercent: number, createIfMissing: boolean = false): void {
        const bodyPr: OoxmlElement = findChild(this.txBody, DML_NS, 'bodyPr');
        let normal: OoxmlElement = bodyPr === undefined ? undefined : findChild(bodyPr, DML_NS, 'normAutofit');
        if (normal === undefined && createIfMissing && bodyPr !== undefined) {
            // The choice is written in schema order: after prstTxWarp, in place of any other autofit element.
            const children: Array<OoxmlElement | OoxmlText> = (bodyPr.children as Array<OoxmlElement | OoxmlText>).filter(
                (c: OoxmlElement | OoxmlText): boolean => !(c.kind === 'element' && c.namespaceUri === DML_NS &&
                    (c.localName === 'noAutofit' || c.localName === 'spAutoFit')));
            let at: number = 0;
            children.forEach((c: OoxmlElement | OoxmlText, index: number): void => {
                if (c.kind === 'element' && c.namespaceUri === DML_NS && c.localName === 'prstTxWarp') {
                    at = index + 1;
                }
            });
            normal = { kind: 'element', namespaceUri: DML_NS, localName: 'normAutofit', attributes: [], children: [], prefixHint: 'a' };
            children.splice(at, 0, normal);
            asMutable(bodyPr).children = children;
        }
        if (normal === undefined) {
            throw new ShapeTextError('The text body does not use shrink-on-overflow autofit', partNameOptions(this.partName));
        }
        if (!Number.isFinite(fontScalePercent) || fontScalePercent < 1 || fontScalePercent > 100 ||
            !Number.isFinite(lineSpacingReductionPercent) || lineSpacingReductionPercent < 0 || lineSpacingReductionPercent > 100) {
            throw new ShapeTextError('Autofit scale values are out of range', partNameOptions(this.partName));
        }
        const kept: OoxmlAttribute[] = normal.attributes.filter(
            (a: OoxmlAttribute): boolean => !(a.namespaceUri === '' && (a.localName === 'fontScale' || a.localName === 'lnSpcReduction')));
        if (fontScalePercent !== 100) {
            kept.push({ namespaceUri: '', prefix: '', localName: 'fontScale', value: String(Math.round(fontScalePercent * 1000)) });
        }
        if (lineSpacingReductionPercent !== 0) {
            kept.push({ namespaceUri: '', prefix: '', localName: 'lnSpcReduction', value: String(Math.round(lineSpacingReductionPercent * 1000)) });
        }
        const before: string = normal.attributes.map((a: OoxmlAttribute): string => a.localName + '=' + a.value).join(';');
        const after: string = kept.map((a: OoxmlAttribute): string => a.localName + '=' + a.value).join(';');
        if (before !== after) {
            asMutable(normal).attributes = kept;
            if (this.onMutate !== undefined) {
                this.onMutate();
            }
        }
    }
    /**
     * Direct, unresolved `a:bodyPr` layout values.
     *
     * @remarks Insets and column spacing are converted from EMU to points. The
     * getter never fabricates schema defaults and never mutates the XML tree.
     * Unknown attributes and children remain preserved for round trip.
     * @returns {TextBodyProperties} Sparse direct text-body properties.
     */
    get directProperties(): TextBodyProperties {
        return readTextBodyDirectProperties(this.txBody);
    }
    /**
     * Direct paragraphs (`a:p`) under this body, in document order, with append and
     * remove mutation surfaces.
     *
     * @remarks Reading returns a {@link ParagraphCollection} over the live `a:p` children of this text body (re-evaluated on access). Use
     * {@link ParagraphCollection.add} to append a constructed {@link Paragraph}, or {@link TextBody.addParagraph} for the single-statement
     * quick path. Use {@link ParagraphCollection.remove} / {@link ParagraphCollection.removeAt} to detach and discard an `a:p` (TASK-1082).
     * Removing the last paragraph is rejected (a text body must contain one or more `a:p`; `CT_TextBody`). Index access
     * (`textBody.paragraphs[0]`), `length`, and iteration behave like the underlying readonly array (R3.1 / R5.5).
     * @returns {ParagraphCollection} The result.
     */
    get paragraphs(): ParagraphCollection {
        if (this.paragraphsCollection === undefined) {
            this.paragraphsCollection = createParagraphCollection(() => this.collectParagraphs(),
                                                                  (paragraph: Paragraph) => this.addParagraphNode(paragraph),
                                                                  (paragraph: Paragraph) => this.removeParagraphNode(paragraph),
                                                                  (index: number) => this.removeParagraphAt(index));
        }
        return this.paragraphsCollection;
    }
    /**
     * Selects glyph offsets in one live paragraph, including fields. Hard breaks
     * have zero advance, matching existing layout; caret affinity disambiguates boundaries.
     *
     * @param {number} paragraphIndex - Zero-based paragraph in this body.
     * @param {number} startOffset - Inclusive UTF-16 glyph offset, default zero.
     * @param {number} endOffset - Exclusive offset, default end of paragraph.
     * @param {string} affinity - Before/after zero-advance boundary, default after.
     * @param {number} breakOffset - Optional count of hard breaks at this offset preceding a caret.
     * @returns {TextRange} Canonical live range; does not create or mutate XML.
     * @throws {ShapeTextError} Invalid paragraph, offset or surrogate boundary.
     */
    getTextRange(paragraphIndex: number, startOffset: number = 0, endOffset?: number,
                 affinity: 'before' | 'after' = 'after', breakOffset?: number): TextRange {
        const paragraph: Paragraph | undefined = arrayAt(this.paragraphs, paragraphIndex);
        if (!Number.isSafeInteger(paragraphIndex) || paragraphIndex < 0 || !paragraph) {
            throw new ShapeTextError('Invalid text range paragraph index', partNameOptions(this.partName));
        }
        const element: OoxmlElement = paragraph.getElement();
        const end: number = endOffset === undefined ? readTextRangeContent(element).text.length : endOffset;
        const attached: () => boolean = (): boolean =>
            this.txBody.children.some((child: OoxmlElement | OoxmlText): boolean => child === element);
        return new TextRange(element, startOffset, end, this.partName, attached, affinity, this.onMutate, breakOffset,
                             this.limits, this.txBody);
    }
    /**
     * Selects text across paragraphs, for formatting through {@link TextSpan.font}.
     *
     * @param {number} startParagraphIndex - Zero-based first paragraph.
     * @param {number} startOffset - Inclusive UTF-16 glyph offset in the first paragraph.
     * @param {number} endParagraphIndex - Zero-based last paragraph.
     * @param {number} endOffset - Exclusive glyph offset in the last paragraph.
     * @returns {TextSpan} Live span; does not create or mutate XML.
     * @throws {ShapeTextError} Invalid paragraph indices or offsets.
     */
    getTextSpan(startParagraphIndex: number, startOffset: number, endParagraphIndex: number, endOffset: number): TextSpan {
        return new TextSpan(this.txBody, startParagraphIndex, startOffset, endParagraphIndex, endOffset, this.partName, this.onMutate);
    }
    /**
     * Direct character formatting of the whole body: every run, field and break of every paragraph, plus each
     * paragraph's end-of-paragraph run properties. Assign a property to format everything, `undefined` to clear it.
     *
     * @remarks One mutation notification per assignment, none when nothing changes. Direct values only; list styles,
     * placeholders and the theme are not touched.
     * @returns {TextFont} Live facade; see {@link TextFont}.
     */
    get font(): TextFont {
        if (this.fontInstance === undefined) { this.fontInstance = new TextFont(this.fontHost()); }
        return this.fontInstance;
    }
    /**
     * Direct character formatting of the whole body with a `mixed` marker per property.
     *
     * @returns {TextFormattingState} Snapshot at call time.
     */
    get formatting(): TextFormattingState { return readSegmentsState(this.fontHost()); }
    private fontHost(): TextFormatHost {
        return { partName: this.partName, onMutate: this.onMutate, segments: (): ReadonlyArray<TextFormatSegment> =>
            listParagraphElements(this.txBody).map((paragraph: OoxmlElement): TextFormatSegment =>
                ({ paragraph, start: 0, end: readTextRangeContent(paragraph).text.length, whole: true })) };
    }
    /**
     * Selects paragraphs `firstIndex` to `lastIndex` for alignment, bullet, numbering and indent-level operations.
     *
     * @remarks Decisions that depend on inherited list styles (bullet on/off margins) see only direct values here; use
     * {@link Slide.getParagraphRange} for the inheritance-aware variant.
     * @param {number} firstIndex - Zero-based first paragraph.
     * @param {number} lastIndex - Zero-based last paragraph, inclusive; defaults to `firstIndex`.
     * @returns {ParagraphRange} Live range; does not create or mutate XML.
     * @throws {ShapeTextError} Invalid indices.
     */
    getParagraphRange(firstIndex: number, lastIndex: number = firstIndex): ParagraphRange {
        return new ParagraphRange(this.txBody, firstIndex, lastIndex, this.partName, this.onMutate, undefined, this.limits);
    }
    /**
     * Splits a paragraph in two at a glyph offset, as when the user presses Enter.
     *
     * @remarks Both paragraphs keep the paragraph properties (bullets, alignment, indent) and
     * end-of-paragraph run properties of the original. A run cut by the offset becomes two runs with the
     * same properties. Content that starts at the offset, including a hard break, moves to the new
     * paragraph. A field cut by the offset is rejected. Earlier handles for this paragraph are stale.
     * @param {number} paragraphIndex - Zero-based paragraph to split.
     * @param {number} offset - UTF-16 glyph offset; zero puts all text in the new paragraph, the text length adds an empty one.
     * @returns {void} Commits one atomic change; the new paragraph has index `paragraphIndex + 1`.
     * @throws {ShapeTextError} Invalid paragraph or offset, or an offset inside a field; nothing is changed.
     */
    insertParagraphBreakAt(paragraphIndex: number, offset: number): void {
        const paragraph: Paragraph | undefined = arrayAt(this.paragraphs, paragraphIndex);
        if (!Number.isSafeInteger(paragraphIndex) || paragraphIndex < 0 || !paragraph) {
            throw new ShapeTextError('Invalid paragraph index', partNameOptions(this.partName));
        }
        const element: OoxmlElement = paragraph.getElement();
        splitParagraph(this.txBody, element, readTextRangeContent(element), offset, this.limits, this.partName);
        if (this.onMutate) { this.onMutate(); }
    }
    /**
     * Joins a paragraph with the next one, as when the user presses Backspace at the start of the later paragraph.
     *
     * @remarks The merged paragraph keeps the first paragraph's properties; the later paragraph's runs
     * follow the first paragraph's. Earlier handles for both paragraphs are stale.
     * @param {number} paragraphIndex - Zero-based index of the first of the two paragraphs.
     * @returns {void} Commits one atomic change; the caret belongs at the first paragraph's former text length.
     * @throws {ShapeTextError} Invalid index or no following paragraph; nothing is changed.
     */
    removeParagraphBreakAt(paragraphIndex: number): void {
        const first: Paragraph | undefined = arrayAt(this.paragraphs, paragraphIndex);
        const second: Paragraph | undefined = arrayAt(this.paragraphs, paragraphIndex + 1);
        if (!Number.isSafeInteger(paragraphIndex) || paragraphIndex < 0 || !first || !second) {
            throw new ShapeTextError('There is no paragraph break at this index', partNameOptions(this.partName));
        }
        mergeParagraphs(this.txBody, first.getElement(), second.getElement(), this.limits, this.partName);
        if (this.onMutate) { this.onMutate(); }
    }
    /**
     * Rebinds a captured range after supported formatting-only run changes or clone/reopen.
     * Outer document/paragraph revisions remain the editor owner's responsibility.
     *
     * @param {number} paragraphIndex - Same source paragraph under the current owner revision.
     * @param {TextRangeAnchor} anchor - Captured canonical glyph offsets and content identity.
     * @returns {TextRange} Reconciled handle; text/field/break changes reject as stale.
     * @throws {ShapeTextError} Invalid or stale anchor; never guesses a nearby paragraph.
     */
    resolveTextRange(paragraphIndex: number, anchor: TextRangeAnchor): TextRange {
        if (!anchor || typeof anchor !== 'object' || typeof anchor.contentKey !== 'string' ||
            (anchor.affinity !== 'before' && anchor.affinity !== 'after')) { throw new ShapeTextError('Invalid text range anchor'); }
        const range: TextRange = this.getTextRange(paragraphIndex, anchor.startOffset, anchor.endOffset, anchor.affinity, anchor.breakOffset);
        if (range.anchor.contentKey !== anchor.contentKey) { throw new ShapeTextError('stale text range anchor', partNameOptions(this.partName)); }
        return range;
    }
    /**
     *
     * @returns {*} The result.
     */
    private collectParagraphs(): ReadonlyArray<Paragraph> {
        const result: Paragraph[] = [];
        for (let i: number = 0; i < this.txBody.children.length; i++) {
            const child: OoxmlElement | OoxmlText = arrayAt(this.txBody.children, i);
            if (child.kind === 'element' && child.namespaceUri === ownerNamespace(this.txBody.namespaceUri, DML_NS) && child.localName === 'p') {
                result.push(new Paragraph(child, this.limits, this.partName, this.onMutate, this.media));
            }

        }
        return result;
    }
    /**
     * Appends a new empty paragraph (`a:p`) and returns its handle.
     *
     * @remarks When the existing last `a:p` is **empty** (no `a:r` / `a:br` / `a:fld` run content — `dml-main.xsd`
     * `EG_TextRun`), it is reused instead of appending another `a:p`, so authoring text into a seeded empty
     * paragraph (table cells, notes bodies) does not leave a stray blank paragraph above the new run (R5.6 —
     * appending targets the existing last paragraph). Otherwise a minimal `a:p` with no children is appended;
     * empty `CT_TextParagraph` is schema-valid (optional `pPr`, `EG_TextRun*`, `endParaRPr`). Existing `bodyPr` /
     * `lstStyle` / sibling paragraphs are left untouched. Use {@link Paragraph.addTextPart} to add runs.
     * Syncfusion-style alias: `AddParagraph()`.
     * @returns {Paragraph} Live {@link Paragraph} bound to the appended (or reused) `a:p`.
     */
    addParagraph(text?: string): Paragraph {
        // Reuse the last paragraph when it carries no run content (R5.6).
        const last: OoxmlElement | undefined = findLastParagraph(this.txBody);
        if (last !== undefined && paragraphHasNoRunContent(last)) {
            const reused: Paragraph = new Paragraph(last, this.limits, this.partName, this.onMutate, this.media);
            if (text !== undefined) {
                reused.addTextPart(text);
            }
            return reused;
        }
        // Empty CT_TextParagraph is schema-valid (all children optional).
        const p: OoxmlElement = dmlEl('p', [], []);
        asMutable(this.txBody).children.push(p);
        if (this.onMutate != null) {
            this.onMutate();
        }
        const paragraph: Paragraph = new Paragraph(p, this.limits, this.partName, this.onMutate, this.media);
        if (text !== undefined) {
            paragraph.addTextPart(text);
        }
        return paragraph;
    }
    /**
     * Grafts a detached {@link Paragraph} (typically `new Paragraph()`) into this
     * text body and returns a live handle bound to the parent body's limits / part
     * name / mutation hook.
     *
     * Used by {@link ParagraphCollection.add}. The detached `a:p` element held by
     * the incoming {@link Paragraph} is appended after the last existing `a:p`
     * (preserving `bodyPr` / `lstStyle` schema order — `dml-main.xsd`
     * `CT_TextBody`).
     *
     * @internal
     * @param {Paragraph} paragraph - The paragraph value.
     * @returns {Paragraph} The same {@link Paragraph} instance, re-bound to the live text body.
     */
    addParagraphNode(paragraph: Paragraph): Paragraph {
        const pElement: OoxmlElement = paragraph.getElement();
        asMutable(this.txBody).children.push(pElement);
        paragraph.bindTo(this.limits, this.partName, this.onMutate, this.media);
        if (this.onMutate != null) {
            this.onMutate();
        }
        return paragraph;
    }
    /**
     * Detaches and discards the live `a:p` that backs `paragraph` from this text
     * body. Match is by element identity (the `a:p` held by `paragraph` must be a
     * child of this text body).
     *
     * Used by {@link ParagraphCollection.remove} (TASK-1082).
     *
     * @remarks Removing the last remaining paragraph is rejected with {@link ShapeTextError}: `CT_TextBody` requires one or more `a:p`
     * (`dml-main.xsd`, `minOccurs="1"`). A detached `Paragraph` whose element is not a child of this text body throws {@link
     * ShapeTextError}.
     * @internal
     * @param {Paragraph} paragraph - The paragraph value.
     * @returns {void} Nothing.
     */
    removeParagraphNode(paragraph: Paragraph): void {
        const paragraphs: ReadonlyArray<Paragraph> = this.collectParagraphs();
        assertNotLastParagraph(paragraphs.length, this.partName);
        const target: OoxmlElement = paragraph.getElement();
        const mutable: MutableOoxmlElement = asMutable(this.txBody);
        const idx: number = mutable.children.findIndex((c: OoxmlElement | OoxmlText) => c.kind === 'element' && c.namespaceUri === DML_NS &&
            c.localName === 'p' && c === target);
        if (idx === -1) {
            throw new ShapeTextError('Cannot remove a paragraph that is not a child of this text body', partNameOptions(this.partName));
        }
        mutable.children.splice(idx, 1);
        if (this.onMutate != null) {
            this.onMutate();
        }
    }
    /**
     * Detaches and discards the `a:p` at `index`, shifting later paragraphs up.
     * `index` is the zero-based position in the paragraph walk.
     *
     * Used by {@link ParagraphCollection.removeAt} (TASK-1082).
     *
     * @remarks Removing the last remaining paragraph (index `0` of a one-paragraph body) is rejected with {@link ShapeTextError}:
     * `CT_TextBody` requires one or more `a:p` (`dml-main.xsd`, `minOccurs="1"`). Out-of-range `index` throws {@link ShapeTextError}.
     * @internal
     * @param {number} index - The index value.
     * @returns {void} Nothing.
     */
    removeParagraphAt(index: number): void {
        // Guard against non-integer and NaN before any mutation.
        if (!Number.isInteger(index) || index < 0) {
            throw new ShapeTextError(`removeAt index must be a non-negative integer (got ${String(index)})`,
                                     partNameOptions(this.partName));
        }
        const paragraphs: ReadonlyArray<Paragraph> = this.collectParagraphs();
        assertNotLastParagraph(paragraphs.length, this.partName);
        if (index >= paragraphs.length) {
            throw new ShapeTextError(`removeAt index ${index} is out of range (paragraphs length ${paragraphs.length})`,
                                     partNameOptions(this.partName));
        }
        const target: Paragraph = arrayAt(paragraphs, index);
        if (target === undefined) {
            // Unreachable post-integer/range guard; keeps the type checker honest.
            throw new ShapeTextError(`removeAt index ${index} resolved no paragraph`, partNameOptions(this.partName));
        }
        const targetElement: OoxmlElement = target.getElement();
        const mutable: MutableOoxmlElement = asMutable(this.txBody);
        const elIdx: number = mutable.children.findIndex((c: OoxmlElement | OoxmlText) => c.kind === 'element' &&
            c.namespaceUri === DML_NS &&
            c.localName === 'p' &&
            c === targetElement);
        // Unreachable given the walk is authoritative; defensive for hostile trees.
        if (elIdx === -1) {
            throw new ShapeTextError(`removeAt index ${index} did not locate its a:p in the text body`, partNameOptions(this.partName));
        }
        mutable.children.splice(elIdx, 1);
        if (this.onMutate != null) {
            this.onMutate();
        }
    }
}

/**
 * Builds a DrawingML element with conventional `a:` prefix hint.
 *
 * @internal
 * @param {string} localName - The localName value.
 * @param {*} attributes - The attributes value.
 * @param {*} children - The children value.
 * @returns {OoxmlElement} The result.
 */
function dmlEl(localName: string, attributes: ReadonlyArray<OoxmlAttribute>,
               children: ReadonlyArray<OoxmlElement['children'][number]>): OoxmlElement {
    return {
        kind: 'element' as 'element',
        namespaceUri: DML_NS,
        localName,
        attributes,
        children,
        prefixHint: 'a'
    };
}
/**
 * Returns the last `a:p` child of `txBody`, if any.
 *
 * @internal
 * @param {OoxmlElement} txBody - Live `txBody` element.
 * @returns {OoxmlElement | undefined} Last paragraph element.
 */
function findLastParagraph(txBody: OoxmlElement): OoxmlElement | undefined {
    const pNamespace: string = ownerNamespace(txBody.namespaceUri, DML_NS);
    const children: ReadonlyArray<OoxmlElement | OoxmlText> = txBody.children;
    for (let i: number = children.length - 1; i >= 0; i--) {
        const child: OoxmlElement | OoxmlText = arrayAt(children, i);
        if (child.kind === 'element' && child.namespaceUri === pNamespace && child.localName === 'p') {
            return child;
        }
    }
    return undefined;
}
/**
 * True when `a:p` carries no run content (`a:r` / `a:br` / `a:fld` — `dml-main.xsd`
 * `EG_TextRun`). `pPr` / `endParaRPr` only is still empty.
 *
 * @internal
 * @param {OoxmlElement} p - Paragraph element.
 * @returns {boolean} Empty of run content.
 */
function paragraphHasNoRunContent(p: OoxmlElement): boolean {
    return !p.children.some((child: OoxmlElement | OoxmlText): boolean =>
        child.kind === 'element' && child.namespaceUri === DML_NS &&
        (child.localName === 'br' || child.localName === 'fld' || (child.localName === 'r' && !runHasEmptyText(child))));
}
/**
 * True when an `a:r` run holds no characters, such as the empty run a notes body is seeded with. Such a run shows
 * nothing, so a paragraph that only has empty runs counts as empty.
 *
 * @param {OoxmlElement} run - The `a:r` element.
 * @returns {boolean} True when every `a:t` child of the run is empty.
 */
function runHasEmptyText(run: OoxmlElement): boolean {
    return run.children.every((child: OoxmlElement | OoxmlText): boolean =>
        child.kind !== 'element' || child.localName !== 't' ||
        child.children.every((node: OoxmlElement | OoxmlText): boolean => node.kind !== 'text' || node.text.length === 0));
}
/**
 * Locates `txBody` under a shape element (`p:sp` or similar).
 *
 * Prefer PresentationML `p:txBody`; fall back to DrawingML `a:txBody` if present.
 *
 * @internal
 * @param {OoxmlElement} shapeElement - The shapeElement value.
 * @param {string} pmlNs - The pmlNs value.
 * @returns {OoxmlElement | undefined} The result.
 */
export function findTxBody(shapeElement: OoxmlElement, pmlNs: string): OoxmlElement | undefined {
    return (findChild(shapeElement, pmlNs, 'txBody') !== null &&
        findChild(shapeElement, pmlNs, 'txBody') !== undefined ? findChild(shapeElement, pmlNs, 'txBody') : findChild(shapeElement, DML_NS, 'txBody'));
}
