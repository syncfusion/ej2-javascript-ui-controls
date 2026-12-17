/**
 * Formatting state of the selection for the ribbon (plan tasks 8.2 and 9.2): effective values read through the library, with
 * `'mixed'` where the selection differs. Read in the document host, handed to the UI as plain JSON.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 */

import { getNotes, Presentation, Shape, Slide, Table, TextBody } from '@syncfusion/ej2-pptx';
import { FormatRange } from '../commands/format-commands';

/** The mixed marker. @private */
export type Mixed = 'mixed';

/**
 * What the ribbon shows for the current selection.
 *
 * @private
 */
export interface FormatState {
    /** Bold. */
    readonly bold: boolean | Mixed;
    /** Italic. */
    readonly italic: boolean | Mixed;
    /** Underlined (any style). */
    readonly underline: boolean | Mixed;
    /** Struck through (any style). */
    readonly strike: boolean | Mixed;
    /** Size in points. */
    readonly fontSize: number | Mixed | undefined;
    /** Typeface name. */
    readonly fontName: string | Mixed | undefined;
    /** Displayed colour as `#RRGGBB`. */
    readonly color: string | Mixed | undefined;
    /** Alignment: `l`, `ctr`, `r`, `just`. */
    readonly align: string | Mixed;
    /** Kind of bullet in effect: `none`, `character`, `numbered`, `picture`. */
    readonly bullet: string | Mixed;
    /** Numbering style when numbered. */
    readonly numberStyle: string | undefined;
    /** Indent level. */
    readonly indentLevel: number | Mixed;
}

const MIXED: Mixed = 'mixed';

/** Size of table cell text when nothing says otherwise. */
const DEFAULT_CELL_SIZE_PT: number = 18;

/** Size of notes text when nothing says otherwise (the notes master's body default). */
const DEFAULT_NOTES_SIZE_PT: number = 12;

/**
 * @param {Array} values - Values of each paragraph or run
 * @returns {*} The common value, or the mixed marker
 */
function common<T>(values: T[]): T | Mixed {
    for (let i: number = 1; i < values.length; i++) {
        if (values[i] !== values[0]) {
            return MIXED;
        }
    }
    return values[0];
}

/**
 * A caret position.
 *
 * @private
 */
export interface TextPoint {
    /** Paragraph. */
    readonly para: number;
    /** Offset in the paragraph. */
    readonly offset: number;
}

/**
 * Reads the formatting state of a selection.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @param {FormatRange | null} range - Selected range, or null
 * @param {boolean} whole - True when the whole shape is selected
 * @param {TextPoint | undefined} caret - Caret position when collapsed
 * @param {number} first - First paragraph of the selection
 * @param {number} last - Last paragraph of the selection
 * @returns {FormatState | undefined} The state, or undefined when the shape has no text
 * @private
 */
export function readFormatState(
    presentation: Presentation, slideId: string, shapeId: string, range: FormatRange | null, whole: boolean,
    caret: TextPoint | undefined, first: number, last: number
): FormatState | undefined {
    let slide: Slide | undefined;
    for (let i: number = 0; i < presentation.slides.length; i++) {
        if (presentation.slides[i].partName === slideId) {
            slide = presentation.slides[i];
        }
    }
    const shape: Shape | undefined = slide ? slide.shapes.getById(shapeId) : undefined;
    const body: TextBody | undefined = shape ? shape.textBody : undefined;
    if (!slide || !shape || !body) {
        return undefined;
    }
    const lastPara: number = Math.max(0, body.paragraphs.length - 1);
    let span: ReturnType<TextBody['getTextSpan']>;
    if (whole) {
        span = body.getTextSpan(0, 0, lastPara, body.getTextRange(lastPara).text.length);
    } else if (range) {
        span = body.getTextSpan(range.sp, range.so, range.ep, range.eo);
    } else {
        const at: TextPoint = caret ? caret : { para: 0, offset: 0 };
        span = body.getTextSpan(at.para, at.offset, at.para, at.offset);
    }
    const effective: ReturnType<Slide['resolveTextFormatting']> = slide.resolveTextFormatting(shape, span);
    const paragraphs: Array<ReturnType<Slide['resolveParagraphFormat']>> = [];
    for (let p: number = Math.min(first, lastPara); p <= Math.min(Math.max(first, last), lastPara); p++) {
        paragraphs.push(slide.resolveParagraphFormat(shape, p));
    }
    const color: ReturnType<Slide['resolveTextFormatting']>['color'] = effective.color;
    return {
        bold: effective.bold === 'mixed' ? MIXED : !!effective.bold,
        italic: effective.italic === 'mixed' ? MIXED : !!effective.italic,
        underline: effective.underline === 'mixed' ? MIXED : effective.underline !== 'none',
        strike: effective.strikeType === 'mixed' ? MIXED : effective.strikeType !== 'noStrike',
        fontSize: effective.fontSize,
        fontName: effective.fontName,
        color: color === 'mixed' ? MIXED : color.rgb,
        align: common(paragraphs.map((p: ReturnType<Slide['resolveParagraphFormat']>): string => p.horizontalAlignment)),
        bullet: common(paragraphs.map((p: ReturnType<Slide['resolveParagraphFormat']>): string => p.bullet.kind)),
        numberStyle: paragraphs.length > 0 && paragraphs[0].bullet.kind === 'numbered' ? paragraphs[0].bullet.style : undefined,
        indentLevel: common(paragraphs.map((p: ReturnType<Slide['resolveParagraphFormat']>): number => p.indentLevel))
    };
}

/**
 * Reads the formatting state of a selection inside a table cell. A cell carries its own (direct) formatting, so a value that is not
 * written is shown as the default: off, left aligned, no bullet, level 0, 18 pt.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Table shape id
 * @param {number} row - Row
 * @param {number} column - Column
 * @param {FormatRange | null} range - Selected range, or null for all the cell's text (a caret)
 * @param {number} first - First paragraph of the selection
 * @param {number} last - Last paragraph of the selection
 * @param {TextPoint | undefined} caret - Caret position when collapsed and not inside a word
 * @returns {FormatState | undefined} The state, or undefined when the table or cell is not found
 * @private
 */
export function readCellFormatState(
    presentation: Presentation, slideId: string, shapeId: string, row: number, column: number, range: FormatRange | null,
    first: number, last: number, caret?: TextPoint
): FormatState | undefined {
    let slide: Slide | undefined;
    for (let i: number = 0; i < presentation.slides.length; i++) {
        if (presentation.slides[i].partName === slideId) {
            slide = presentation.slides[i];
        }
    }
    const shape: Shape | undefined = slide ? slide.shapes.getById(shapeId) : undefined;
    if (!shape || shape.kind !== 'table') {
        return undefined;
    }
    const body: TextBody = (shape as Table).getCell(row, column).textBody;
    const lastPara: number = Math.max(0, body.paragraphs.length - 1);
    const firstPara: number = Math.min(first, lastPara);
    const endPara: number = Math.min(Math.max(first, last), lastPara);
    const span: ReturnType<TextBody['getTextSpan']> = range ?
        body.getTextSpan(range.sp, range.so, range.ep, range.eo) : caret ?
            body.getTextSpan(Math.min(caret.para, lastPara), caret.offset, Math.min(caret.para, lastPara), caret.offset) :
            body.getTextSpan(0, 0, lastPara, body.getTextRange(lastPara).text.length);
    const font: ReturnType<TextBody['getTextSpan']>['font']['formatting'] = span.font.formatting;
    const paragraphs: ReturnType<TextBody['getParagraphRange']>['state'] = body.getParagraphRange(firstPara, endPara).state;
    const color: typeof font.color = font.color;
    const bullet: typeof paragraphs.bullet = paragraphs.bullet;
    return {
        bold: font.bold === 'mixed' ? MIXED : font.bold === true,
        italic: font.italic === 'mixed' ? MIXED : font.italic === true,
        underline: font.underline === 'mixed' ? MIXED : font.underline !== undefined && font.underline !== 'none',
        strike: font.strikeType === 'mixed' ? MIXED : font.strikeType !== undefined && font.strikeType !== 'noStrike',
        fontSize: font.fontSize === undefined ? DEFAULT_CELL_SIZE_PT : font.fontSize,
        fontName: font.fontName,
        color: color === 'mixed' ? MIXED : color !== undefined && color.kind === 'rgb' ? color.rgb : undefined,
        align: paragraphs.horizontalAlignment === 'mixed' ? MIXED : paragraphs.horizontalAlignment === undefined ?
            'l' : paragraphs.horizontalAlignment,
        bullet: bullet === 'mixed' ? MIXED : bullet === undefined ? 'none' : bullet.kind,
        numberStyle: bullet !== undefined && bullet !== 'mixed' && bullet.kind === 'numbered' ? bullet.style : undefined,
        indentLevel: paragraphs.indentLevel === 'mixed' ? MIXED : paragraphs.indentLevel === undefined ? 0 : paragraphs.indentLevel
    };
}

/**
 * Reads the formatting state of a selection inside the notes of a slide. Notes carry only their own (direct) formatting, so a value
 * that is not written is shown as the notes default: off, left aligned, no bullet, level 0.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {FormatRange | null} range - Selected range, or null
 * @param {TextPoint | undefined} caret - Caret position when collapsed
 * @param {number} first - First paragraph of the selection
 * @param {number} last - Last paragraph of the selection
 * @returns {FormatState | undefined} The state, or undefined when the slide has no notes text
 * @private
 */
export function readNotesFormatState(
    presentation: Presentation, slideId: string, range: FormatRange | null, caret: TextPoint | undefined, first: number, last: number
): FormatState {
    let slide: Slide | undefined;
    for (let i: number = 0; i < presentation.slides.length; i++) {
        if (presentation.slides[i].partName === slideId) {
            slide = presentation.slides[i];
        }
    }
    const notes: ReturnType<typeof getNotes> = slide ? getNotes(slide, presentation.packagePartAccess()) : undefined;
    const body: TextBody | undefined = notes ? notes.bodyTextBody : undefined;
    // Notes text without its own typeface uses the theme's body (minor) font; "+mn-lt" / "+mj-lt" are references to the theme fonts.
    const scheme: Presentation['theme'] = presentation.theme;
    const minor: string | undefined = scheme && scheme.fontScheme.minor.latin.typeface ? scheme.fontScheme.minor.latin.typeface : undefined;
    const major: string | undefined = scheme && scheme.fontScheme.major.latin.typeface ? scheme.fontScheme.major.latin.typeface : undefined;
    const typeface: (direct: string | undefined | Mixed) => string | Mixed | undefined = (direct: string | undefined | Mixed):
    string | Mixed | undefined => direct === '+mn-lt' || direct === undefined ? minor : direct === '+mj-lt' ? major : direct;
    const plain: FormatState = {
        bold: false, italic: false, underline: false, strike: false, fontSize: DEFAULT_NOTES_SIZE_PT, fontName: minor,
        color: undefined, align: 'l', bullet: 'none', numberStyle: undefined, indentLevel: 0
    };
    if (!body || body.paragraphs.length === 0) {
        return plain;
    }
    const lastPara: number = body.paragraphs.length - 1;
    const at: TextPoint = caret ? caret : { para: Math.min(first, lastPara), offset: 0 };
    const span: ReturnType<TextBody['getTextSpan']> = range ?
        body.getTextSpan(range.sp, range.so, range.ep, range.eo) : body.getTextSpan(at.para, at.offset, at.para, at.offset);
    const font: ReturnType<TextBody['getTextSpan']>['font']['formatting'] = span.font.formatting;
    const paragraphs: ReturnType<TextBody['getParagraphRange']>['state'] =
        body.getParagraphRange(Math.min(first, lastPara), Math.min(Math.max(first, last), lastPara)).state;
    const color: typeof font.color = font.color;
    const bullet: typeof paragraphs.bullet = paragraphs.bullet;
    return {
        bold: font.bold === 'mixed' ? MIXED : font.bold === true,
        italic: font.italic === 'mixed' ? MIXED : font.italic === true,
        underline: font.underline === 'mixed' ? MIXED : font.underline !== undefined && font.underline !== 'none',
        strike: font.strikeType === 'mixed' ? MIXED : font.strikeType !== undefined && font.strikeType !== 'noStrike',
        fontSize: font.fontSize === undefined ? DEFAULT_NOTES_SIZE_PT : font.fontSize,
        fontName: typeface(font.fontName),
        color: color === 'mixed' ? MIXED : color !== undefined && color.kind === 'rgb' ? color.rgb : undefined,
        align: paragraphs.horizontalAlignment === 'mixed' ? MIXED : paragraphs.horizontalAlignment === undefined ?
            'l' : paragraphs.horizontalAlignment,
        bullet: bullet === 'mixed' ? MIXED : bullet === undefined ? 'none' : bullet.kind,
        numberStyle: bullet !== undefined && bullet !== 'mixed' && bullet.kind === 'numbered' ? bullet.style : undefined,
        indentLevel: paragraphs.indentLevel === 'mixed' ? MIXED : paragraphs.indentLevel === undefined ? 0 : paragraphs.indentLevel
    };
}
