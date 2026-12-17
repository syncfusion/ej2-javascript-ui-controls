/**
 * Character formatting facade shared by {@link TextRange}, {@link TextSpan} and {@link TextBody}.
 *
 * @remarks Writes go through one atomic pass: every touched paragraph's `children` array is replaced (never edited in
 * place), a failure restores the arrays already replaced, and the document mutation hook runs exactly once, and only when
 * something changed.
 */
import { OoxmlElement, OoxmlText } from '../xml/dom';
import { asMutable, findChild } from '../shapes/dom-utils';
import { arrayAt } from '../util/es5-compat';
import { CharFormatEdit, colorKey, DirectCharFormat, normalizeFormatOptions, readDirectCharFormat } from './char-format-edit';
import { formatParagraphRange } from './write-text-range-format';
import { TextRangeContent, readTextRangeContent } from './text-range-content';
import { HaystackRun } from './find/types';
import { TextStrikeTypeValue, TextUnderlineTypeValue } from './font-types';
import { TEXT_FORMAT_MIXED, TextColorSetting, TextColorState, TextFormatValue, TextFormattingOptions,
    TextFormattingState } from './text-format-types';

/** One paragraph slice that a formatting read or write covers. @internal */
export interface TextFormatSegment {
    readonly paragraph: OoxmlElement;
    readonly start: number;
    readonly end: number;
    /** Fully covered paragraph: also empty runs, every break and `endParaRPr`. */
    readonly whole: boolean;
}

/** Live binding of a facade to its owner. @internal */
export interface TextFormatHost {
    readonly partName: string | undefined;
    readonly onMutate: (() => void) | undefined;
    /** Current segments; throws when the owner is stale. */
    segments(): ReadonlyArray<TextFormatSegment>;
}

/**
 * Writes validated edits to every segment atomically.
 *
 * @param {TextFormatHost} host - Owner binding.
 * @param {ReadonlyArray<CharFormatEdit>} edits - Validated edits.
 * @returns {boolean} Whether anything changed (the hook has then run once).
 * @internal
 */
export function writeSegments(host: TextFormatHost, edits: ReadonlyArray<CharFormatEdit>): boolean {
    const saved: Array<{ readonly element: OoxmlElement; readonly children: ReadonlyArray<OoxmlElement | OoxmlText> }> = [];
    let changed: boolean = false;
    try {
        host.segments().forEach((segment: TextFormatSegment): void => {
            const before: ReadonlyArray<OoxmlElement | OoxmlText> = segment.paragraph.children;
            if (formatParagraphRange(segment.paragraph, segment.start, segment.end, edits, host.partName, segment.whole)) {
                saved.push({ element: segment.paragraph, children: before }); changed = true;
            }
        });
    } catch (error) {
        saved.forEach((entry): void => { asMutable(entry.element).children = entry.children.slice(); });
        throw error;
    }
    if (changed && host.onMutate) { host.onMutate(); }
    return changed;
}

/**
 * Content indices (into the canonical run/field/break list of the paragraph) a segment's formatting is read from:
 * runs and fields overlapping the range; for a caret the run before it (what typing continues), else the one after.
 * Empty when the segment has no text, in which case `endParaRPr` is the carrier.
 *
 * @param {TextFormatSegment} segment - Paragraph slice.
 * @returns {number[]} Indices into {@link TextRangeContent.elements}.
 * @internal
 */
export function segmentContentIndices(segment: TextFormatSegment): number[] {
    const content: TextRangeContent = readTextRangeContent(segment.paragraph);
    const result: number[] = [];
    const point: boolean = segment.start === segment.end;
    let pick: number = -1;
    content.map.runs.forEach((run: HaystackRun, index: number): void => {
        const element: OoxmlElement = arrayAt(content.elements, index);
        if (element.localName === 'br' || run.text.length === 0) { return; }
        const from: number = run.startInHaystack; const to: number = from + run.text.length;
        if (point) {
            if (segment.start > from && segment.start <= to) { pick = index; }
            if (pick < 0 && segment.start === from) { pick = index; }
        } else if (from < segment.end && to > segment.start) { result.push(index); }
    });
    if (point && pick >= 0) { result.push(pick); }
    return result;
}

/**
 * @param {TextFormatSegment} segment - Paragraph slice.
 * @returns {Array<OoxmlElement | undefined>} Direct carriers; `undefined` is a run without `rPr`.
 */
function carriers(segment: TextFormatSegment): Array<OoxmlElement | undefined> {
    const content: TextRangeContent = readTextRangeContent(segment.paragraph);
    const ns: string = segment.paragraph.namespaceUri;
    const result: Array<OoxmlElement | undefined> = segmentContentIndices(segment).map(
        (index: number): OoxmlElement | undefined => findChild(arrayAt(content.elements, index), ns, 'rPr'));
    if (result.length === 0) { result.push(findChild(segment.paragraph, ns, 'endParaRPr')); }
    return result;
}

/**
 * @param {TextFormatHost} host - Owner binding.
 * @returns {TextFormattingState} Common-or-mixed direct state.
 * @internal
 */
export function readSegmentsState(host: TextFormatHost): TextFormattingState {
    const formats: DirectCharFormat[] = [];
    host.segments().forEach((segment: TextFormatSegment): void => {
        carriers(segment).forEach((carrier: OoxmlElement | undefined): void => { formats.push(readDirectCharFormat(carrier)); });
    });
    if (formats.length === 0) { formats.push(readDirectCharFormat(undefined)); }
    const common = <T>(pick: (f: DirectCharFormat) => T | undefined, key: (value: T | undefined) => string): TextFormatValue<T> => {
        const first: T | undefined = pick(formats[0]);
        for (let i: number = 1; i < formats.length; i++) {
            if (key(pick(formats[i])) !== key(first)) { return TEXT_FORMAT_MIXED; }
        }
        return first;
    };
    const plain = (value: boolean | string | number | undefined): string => value === undefined ? '\u0000' : typeof value + ':' + String(value);
    return {
        bold: common<boolean>((f: DirectCharFormat) => f.bold, plain),
        italic: common<boolean>((f: DirectCharFormat) => f.italic, plain),
        underline: common<TextUnderlineTypeValue>((f: DirectCharFormat) => f.underline, plain),
        strikeType: common<TextStrikeTypeValue>((f: DirectCharFormat) => f.strikeType, plain),
        fontSize: common<number>((f: DirectCharFormat) => f.fontSize, plain),
        fontName: common<string>((f: DirectCharFormat) => f.fontName, plain),
        color: common<TextColorState>((f: DirectCharFormat) => f.color, colorKey)
    };
}

/**
 * Direct character formatting of a range, span or whole text body.
 *
 * @remarks Reading a property returns the common **direct** value, or `undefined` when no selected run has one or when
 * the runs differ; read {@link TextFont.formatting} to tell "mixed" from "inherited". Assigning a value writes it to every selected run
 * (splitting runs at the range boundaries); assigning `undefined` clears it back to inherited. Writes never resolve
 * inherited or theme values, are a no-op without a mutation notification when nothing changes, and notify once
 * otherwise. A collapsed range has no glyphs: writes are ignored (a caret's pending format is passed to
 * `TextRange.insertText`).
 *
 * @public
 */
export class TextFont {
    private readonly host: TextFormatHost;
    /**
     * @param {TextFormatHost} host - Live binding to the owning range.
     * @internal
     */
    constructor(host: TextFormatHost) { this.host = host; }
    /** Direct state with a `mixed` marker per property. @returns {TextFormattingState} Snapshot at call time. */
    get formatting(): TextFormattingState { return readSegmentsState(this.host); }
    /** Bold; `undefined` clears. @returns {boolean | undefined} Common direct value. */
    get bold(): boolean | undefined { return single(this.formatting.bold); }
    set bold(value: boolean | undefined) { this.write({ bold: value }); }
    /** Italic; `undefined` clears. @returns {boolean | undefined} Common direct value. */
    get italic(): boolean | undefined { return single(this.formatting.italic); }
    set italic(value: boolean | undefined) { this.write({ italic: value }); }
    /** Underline style (`TextUnderlineType`); `undefined` clears. @returns {TextUnderlineTypeValue | undefined} Common direct value. */
    get underline(): TextUnderlineTypeValue | undefined { return single(this.formatting.underline); }
    set underline(value: TextUnderlineTypeValue | undefined) { this.write({ underline: value }); }
    /** Strikethrough (`TextStrikeType`); `undefined` clears. @returns {TextStrikeTypeValue | undefined} Common direct value. */
    get strikeType(): TextStrikeTypeValue | undefined { return single(this.formatting.strikeType); }
    set strikeType(value: TextStrikeTypeValue | undefined) { this.write({ strikeType: value }); }
    /** Font size in points (1 to 4000); `undefined` clears. @returns {number | undefined} Common direct value. */
    get fontSize(): number | undefined { return single(this.formatting.fontSize); }
    set fontSize(value: number | undefined) { this.write({ fontSize: value }); }
    /** Latin typeface; `undefined` clears. @returns {string | undefined} Common direct value. */
    get fontName(): string | undefined { return single(this.formatting.fontName); }
    set fontName(value: string | undefined) { this.write({ fontName: value }); }
    /**
     * Solid text colour, RGB or theme reference (never resolved); `undefined` clears any direct glyph fill.
     *
     * @returns {TextColorSetting | undefined} Common direct value, `undefined` for a non-solid or mixed fill.
     */
    get color(): TextColorSetting | undefined {
        const value: TextFormatValue<TextColorState> = this.formatting.color;
        return value === undefined || value === TEXT_FORMAT_MIXED || value.kind === 'other' ? undefined : value;
    }
    set color(value: TextColorSetting | undefined) { this.write({ color: value }); }
    private write(options: TextFormattingOptions): void { writeSegments(this.host, normalizeFormatOptions(options, this.host.partName)); }
}

/**
 * @param {*} value - Common-or-mixed value.
 * @returns {*} The value, or `undefined` for mixed.
 */
function single<T>(value: TextFormatValue<T>): T | undefined {
    return value === TEXT_FORMAT_MIXED ? undefined : value;
}
