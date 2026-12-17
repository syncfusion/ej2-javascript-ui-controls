/**
 * A selection that may span several paragraphs of one text body (task 8.1).
 */
import { OoxmlElement, OoxmlText } from '../xml/dom';
import { DML_NS } from '../shapes/constants';
import { ShapeTextError, partNameOptions } from '../shapes/errors';
import { ownerNamespace } from '../xml/office-dialect';
import { arrayAt } from '../util/es5-compat';
import { readTextRangeContent } from './text-range-content';
import { TextFormatHost, TextFormatSegment, TextFont, readSegmentsState } from './text-font-format';
import { TextFormattingState } from './text-format-types';

/**
 * @param {OoxmlElement} txBody - Live text body.
 * @returns {OoxmlElement[]} Direct `a:p` children in document order.
 * @internal
 */
export function listParagraphElements(txBody: OoxmlElement): OoxmlElement[] {
    const ns: string = ownerNamespace(txBody.namespaceUri, DML_NS);
    return txBody.children.filter((child: OoxmlElement | OoxmlText): child is OoxmlElement =>
        child.kind === 'element' && child.namespaceUri === ns && child.localName === 'p');
}

/**
 * A range from `(startParagraphIndex, startOffset)` to `(endParagraphIndex, endOffset)` in one text body. Offsets are
 * UTF-16 glyph offsets as in {@link TextRange}. Obtain through {@link TextBody.getTextSpan}.
 *
 * @remarks Formatting writes through {@link TextSpan.font} cover the selected part of the first and last paragraph and
 * all of the paragraphs between (a fully covered paragraph also takes its end-of-paragraph run properties). The handle
 * validates its indices on each use; a stale handle throws {@link ShapeTextError}.
 *
 * @public
 */
export class TextSpan {
    /** Zero-based first paragraph. */
    readonly startParagraphIndex: number;
    /** Inclusive glyph offset in the first paragraph. */
    readonly startOffset: number;
    /** Zero-based last paragraph (not before the first). */
    readonly endParagraphIndex: number;
    /** Exclusive glyph offset in the last paragraph. */
    readonly endOffset: number;
    private readonly txBody: OoxmlElement;
    private readonly partName: string | undefined;
    private readonly onMutate: (() => void) | undefined;
    private fontInstance: TextFont | undefined;
    /**
     * @param {OoxmlElement} txBody - Live text body.
     * @param {number} startParagraphIndex - First paragraph.
     * @param {number} startOffset - Inclusive offset in the first paragraph.
     * @param {number} endParagraphIndex - Last paragraph.
     * @param {number} endOffset - Exclusive offset in the last paragraph.
     * @param {string} partName - Diagnostic owner.
     * @param {Function} onMutate - Document mutation hook.
     * @internal
     */
    constructor(txBody: OoxmlElement, startParagraphIndex: number, startOffset: number, endParagraphIndex: number,
                endOffset: number, partName?: string, onMutate?: () => void) {
        this.txBody = txBody; this.partName = partName; this.onMutate = onMutate;
        this.startParagraphIndex = startParagraphIndex; this.startOffset = startOffset;
        this.endParagraphIndex = endParagraphIndex; this.endOffset = endOffset;
        this.segmentsNow();
    }
    /**
     * Direct character formatting of the span: assign a property to format it, assign `undefined` to clear it.
     *
     * @returns {TextFont} Live facade; see {@link TextFont}.
     */
    get font(): TextFont {
        if (this.fontInstance === undefined) {
            this.fontInstance = new TextFont(this.hostNow());
        }
        return this.fontInstance;
    }
    /**
     * Direct character formatting of the span with a `mixed` marker per property.
     *
     * @returns {TextFormattingState} Snapshot at call time.
     */
    get formatting(): TextFormattingState { return readSegmentsState(this.hostNow()); }
    private hostNow(): TextFormatHost {
        return { partName: this.partName, onMutate: this.onMutate, segments: (): ReadonlyArray<TextFormatSegment> => this.segmentsNow() };
    }
    /**
     * Current segments, validating the handle.
     *
     * @returns {ReadonlyArray<TextFormatSegment>} Paragraph slices covered by the span.
     * @internal
     */
    segmentsNow(): ReadonlyArray<TextFormatSegment> {
        const paragraphs: OoxmlElement[] = listParagraphElements(this.txBody);
        const fail = (): ShapeTextError => new ShapeTextError('Invalid or stale text span', partNameOptions(this.partName));
        if (!Number.isSafeInteger(this.startParagraphIndex) || !Number.isSafeInteger(this.endParagraphIndex) ||
            this.startParagraphIndex < 0 || this.endParagraphIndex < this.startParagraphIndex ||
            this.endParagraphIndex >= paragraphs.length) { throw fail(); }
        const result: TextFormatSegment[] = [];
        for (let index: number = this.startParagraphIndex; index <= this.endParagraphIndex; index++) {
            const paragraph: OoxmlElement = arrayAt(paragraphs, index);
            const length: number = readTextRangeContent(paragraph).text.length;
            const start: number = index === this.startParagraphIndex ? this.startOffset : 0;
            const end: number = index === this.endParagraphIndex ? this.endOffset : length;
            if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || end > length) { throw fail(); }
            result.push({ paragraph, start, end, whole: start === 0 && end === length &&
                (this.endParagraphIndex > this.startParagraphIndex || length > 0) });
        }
        return result;
    }
}
