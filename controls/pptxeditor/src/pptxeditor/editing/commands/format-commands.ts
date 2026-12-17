/**
 * Font and paragraph formatting commands (plan groups 8 and 9): `text.format` and `para.format`.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * Both are JSON, id-addressed and one history step each. The values are what the library writes: a theme colour stays a
 * theme reference, and a `null` clears a property back to the inherited value. Nothing here touches XML.
 */

import { Presentation, Shape, Slide, Table, TextBody, TextFormattingOptions } from '@syncfusion/ej2-pptx';
import { Command, CommandHandler, JsonObject, JsonValue } from './command-types';
import { nextFontSize } from '../formatting/font-steps';

/** Command type of character formatting. @private */
export const TEXT_FORMAT: string = 'text.format';
/** Command type of paragraph formatting. @private */
export const PARA_FORMAT: string = 'para.format';

/**
 * A text colour: RGB, or a reference to a theme colour (with optional luminance modifiers, in percent).
 *
 * @private
 */
export type ColorProp = { kind: 'rgb'; rgb: string } | { kind: 'theme'; theme: string; lumMod?: number; lumOff?: number };

/**
 * Character formatting to apply. A member left out is not touched; `null` clears it back to the inherited value.
 *
 * @private
 */
export interface FormatProps {
    /** Bold. */
    bold?: boolean | null;
    /** Italic. */
    italic?: boolean | null;
    /** Underline style (`sng`, `none`, ...). */
    underline?: string | null;
    /** Strikethrough (`sngStrike`, `noStrike`, ...). */
    strike?: string | null;
    /** Size in points. */
    fontSize?: number | null;
    /** Latin typeface. */
    fontName?: string | null;
    /** Colour. */
    color?: ColorProp | null;
    /**
     * Internal: sizes to step each run up (positive) or down (negative) from its own current size, as Increase and Decrease Font
     * Size do. Ignored when `fontSize` is given.
     */
    fontSizeStep?: number;
}

/**
 * A text range as paragraph and offset of both ends.
 *
 * @private
 */
export interface FormatRange {
    /** Start paragraph. */
    readonly sp: number;
    /** Start offset. */
    readonly so: number;
    /** End paragraph. */
    readonly ep: number;
    /** End offset. */
    readonly eo: number;
}

/**
 * A table cell addressed by row and column.
 *
 * @private
 */
export interface FormatCell {
    /** Row. */
    readonly row: number;
    /** Column. */
    readonly column: number;
}

/**
 * Bullet to apply to paragraphs.
 *
 * @private
 */
export type BulletProp = { kind: 'none' } | { kind: 'character'; character: string; fontName?: string } | { kind: 'numbered'; style: string };

/**
 * Paragraph formatting to apply.
 *
 * @private
 */
export interface ParagraphProps {
    /** Alignment (`l`, `ctr`, `r`, `just`); `null` clears. */
    align?: string | null;
    /** Bullet; `null` clears back to the inherited bullet. */
    bullet?: BulletProp | null;
    /** `1` increases the indent level, `-1` decreases it. */
    indent?: number;
    /** Restart numbering at this value; `null` continues the list. */
    restart?: number | null;
}

/**
 * Converts command properties to the library's formatting options (`null` becomes an explicit clear).
 *
 * @param {FormatProps} props - Command properties
 * @returns {TextFormattingOptions} Library options
 * @private
 */
export function toLibraryFormat(props: FormatProps): TextFormattingOptions {
    const out: { [key: string]: unknown } = {};
    const copy: (from: keyof FormatProps, to: string) => void = (from: keyof FormatProps, to: string): void => {
        const value: unknown = props[from];
        if (value !== undefined) {
            out[to] = value === null ? undefined : value;
        }
    };
    copy('bold', 'bold');
    copy('italic', 'italic');
    copy('underline', 'underline');
    copy('strike', 'strikeType');
    copy('fontSize', 'fontSize');
    copy('fontName', 'fontName');
    copy('color', 'color');
    return out as TextFormattingOptions;
}

/**
 * Reads format properties out of command JSON.
 *
 * @param {JsonValue | undefined} raw - JSON object
 * @returns {FormatProps} Properties
 * @private
 */
export function readFormatProps(raw: JsonValue | undefined): FormatProps {
    const out: FormatProps = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return out;
    }
    const source: { [key: string]: JsonValue } = raw;
    ['bold', 'italic'].forEach((key: string): void => {
        if (typeof source[key] === 'boolean' || source[key] === null) { (out as { [k: string]: unknown })[key] = source[key]; }
    });
    ['underline', 'strike', 'fontName'].forEach((key: string): void => {
        if (typeof source[key] === 'string' || source[key] === null) { (out as { [k: string]: unknown })[key] = source[key]; }
    });
    if (typeof source.fontSize === 'number' || source.fontSize === null) {
        out.fontSize = source.fontSize as number | null;
    }
    if (typeof source.fontSizeStep === 'number' && isFinite(source.fontSizeStep)) {
        out.fontSizeStep = Math.trunc(source.fontSizeStep);
    }
    const color: JsonValue | undefined = source.color;
    if (color === null) {
        out.color = null;
    } else if (color && typeof color === 'object' && !Array.isArray(color)) {
        if (color.kind === 'rgb' && typeof color.rgb === 'string') {
            out.color = { kind: 'rgb', rgb: color.rgb };
        } else if (color.kind === 'theme' && typeof color.theme === 'string') {
            out.color = {
                kind: 'theme', theme: color.theme,
                ...(typeof color.lumMod === 'number' ? { lumMod: color.lumMod } : {}),
                ...(typeof color.lumOff === 'number' ? { lumOff: color.lumOff } : {})
            };
        }
    }
    return out;
}

/**
 * Builds a `text.format` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @param {FormatRange | null} range - Text range, or null for the whole shape
 * @param {FormatProps} props - Properties
 * @param {FormatCell} cell - Table cell the range is in (the shape is then a table), when formatting cell text
 * @returns {Command} The command
 * @private
 */
export function createTextFormatCommand(
    id: string, clientId: string, slideId: string, shapeId: string, range: FormatRange | null, props: FormatProps,
    cell?: FormatCell
): Command {
    const args: JsonObject = { props: JSON.parse(JSON.stringify(props)) as JsonObject };
    if (cell) {
        args.cell = { row: cell.row, column: cell.column };
    }
    if (range) {
        args.range = { sp: range.sp, so: range.so, ep: range.ep, eo: range.eo };
    }
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: TEXT_FORMAT, target: { shapeId }, args };
}

/**
 * Handler for {@link TEXT_FORMAT}.
 *
 * @private
 */
export const textFormatHandler: CommandHandler = {
    type: TEXT_FORMAT,
    touchedSlideIds: (command: Command): string[] => command.scope.kind === 'notes' ? [] : [command.scope.id],
    notesSlideIds: (command: Command): string[] => command.scope.kind === 'notes' ? [command.scope.id] : [],
    label: (command: Command): string => command.scope.kind === 'notes' ? 'Format notes' : 'Format',
    apply: (presentation: Presentation, command: Command): void => {
        const shapeId: string | undefined = command.target.shapeId;
        const raw: Command['args'] = command.args;
        const inNotes: boolean = command.scope.kind === 'notes';
        if ((shapeId === undefined && !inNotes) || raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
            throw new Error('text.format needs a shape and arguments.');
        }
        const body: TextBody | undefined = inNotes ? notesBodyOf(presentation, command.scope.id) :
            formatBodyOf(presentation, command.scope.id, shapeId === undefined ? '' : shapeId, raw.cell);
        if (!body) {
            throw new Error('The shape has no text.');
        }
        const props: FormatProps = readFormatProps(raw.props);
        const rangeValue: JsonValue | undefined = raw.range;
        const target: { font: TextFontLike } = rangeValue && typeof rangeValue === 'object' && !Array.isArray(rangeValue) ?
            body.getTextSpan(Number(rangeValue.sp), Number(rangeValue.so), Number(rangeValue.ep), Number(rangeValue.eo)) :
            body;
        const font: TextFontLike = target.font;
        const set: <T>(value: T | null | undefined, write: (v: T | undefined) => void) => void =
            <T>(value: T | null | undefined, write: (v: T | undefined) => void): void => {
                if (value !== undefined) {
                    write(value === null ? undefined : value);
                }
            };
        set(props.bold, (v: boolean | undefined): void => { font.bold = v; });
        set(props.italic, (v: boolean | undefined): void => { font.italic = v; });
        set(props.underline, (v: string | undefined): void => { font.underline = v; });
        set(props.strike, (v: string | undefined): void => { font.strikeType = v; });
        set(props.fontSize, (v: number | undefined): void => { font.fontSize = v; });
        if (props.fontSize === undefined && props.fontSizeStep !== undefined && props.fontSizeStep !== 0) {
            const defaultSize: (span: ReturnType<TextBody['getTextSpan']>) => number | undefined = inNotes ? (): number => 12 :
                raw.cell ? (): number => 18 : shapeSizeResolver(presentation, command.scope.id, shapeId === undefined ? '' : shapeId);
            const last: number = body.paragraphs.length - 1;
            const bounds: FormatRange = rangeValue && typeof rangeValue === 'object' && !Array.isArray(rangeValue) ?
                { sp: Number(rangeValue.sp), so: Number(rangeValue.so), ep: Number(rangeValue.ep), eo: Number(rangeValue.eo) } :
                { sp: 0, so: 0, ep: last, eo: body.getTextRange(last).text.length };
            stepRunSizes(body, bounds, props.fontSizeStep, defaultSize);
        }
        set(props.fontName, (v: string | undefined): void => { font.fontName = v; });
        set(props.color, (v: ColorProp | undefined): void => { font.color = v; });
    }
};

/**
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @returns {Function} Reads the inherited size of a span of the shape's text
 */
function shapeSizeResolver(
    presentation: Presentation, slideId: string, shapeId: string
): (span: ReturnType<TextBody['getTextSpan']>) => number | undefined {
    const slide: Slide = findFormatSlide(presentation, slideId);
    const shape: Shape = findFormatShape(presentation, slideId, shapeId);
    return (span: ReturnType<TextBody['getTextSpan']>): number | undefined => {
        const size: number | 'mixed' | undefined = slide.resolveTextFormatting(shape, span).fontSize;
        return typeof size === 'number' ? size : undefined;
    };
}

/**
 * Steps the size of every run in a range from its own current size.
 *
 * @param {TextBody} body - Text body
 * @param {FormatRange} bounds - Range
 * @param {number} steps - Steps up (positive) or down (negative)
 * @param {Function} inherited - Size a run without its own size shows
 * @returns {void}
 */
function stepRunSizes(
    body: TextBody, bounds: FormatRange, steps: number, inherited: (span: ReturnType<TextBody['getTextSpan']>) => number | undefined
): void {
    const groups: Array<{ para: number; start: number; end: number; size: number | undefined }> = [];
    for (let para: number = bounds.sp; para <= bounds.ep; para++) {
        const length: number = body.getTextRange(para).text.length;
        const to: number = para === bounds.ep ? bounds.eo : length;
        for (let at: number = para === bounds.sp ? bounds.so : 0; at < to; at++) {
            const direct: number | 'mixed' | undefined = body.getTextSpan(para, at, para, at + 1).font.formatting.fontSize;
            const size: number | undefined = typeof direct === 'number' ? direct : undefined;
            const previous: { para: number; start: number; end: number; size: number | undefined } | undefined = groups[groups.length - 1];
            if (previous && previous.para === para && previous.end === at && previous.size === size) {
                previous.end = at + 1;
            } else {
                groups.push({ para, start: at, end: at + 1, size });
            }
        }
    }
    const direction: number = steps > 0 ? 1 : -1;
    groups.forEach((group: { para: number; start: number; end: number; size: number | undefined }): void => {
        const span: ReturnType<TextBody['getTextSpan']> = body.getTextSpan(group.para, group.start, group.para, group.end);
        let size: number | undefined = group.size === undefined ? inherited(span) : group.size;
        for (let i: number = 0; i < Math.abs(steps); i++) {
            size = nextFontSize(size, direction);
        }
        span.font.fontSize = size;
    });
}

/** The members of the library's range font the commands write (its property types are string unions). */
interface TextFontLike {
    bold: boolean | undefined;
    italic: boolean | undefined;
    underline: string | undefined;
    strikeType: string | undefined;
    fontSize: number | undefined;
    fontName: string | undefined;
    color: ColorProp | undefined;
}

/**
 * Builds a `para.format` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @param {number} first - First paragraph
 * @param {number} last - Last paragraph
 * @param {ParagraphProps} props - Properties
 * @param {FormatCell} cell - Table cell the paragraphs are in (the shape is then a table), when formatting cell text
 * @returns {Command} The command
 * @private
 */
export function createParagraphFormatCommand(
    id: string, clientId: string, slideId: string, shapeId: string, first: number, last: number, props: ParagraphProps,
    cell?: FormatCell
): Command {
    const args: JsonObject = { first, last, props: JSON.parse(JSON.stringify(props)) as JsonObject };
    if (cell) {
        args.cell = { row: cell.row, column: cell.column };
    }
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: PARA_FORMAT, target: { shapeId }, args };
}

/** Whether a paragraph shows a bullet or number, and at which level. */
interface ListInfo {
    readonly bulleted: boolean;
    readonly level: number;
}

/**
 * The paragraphs a bullet or number style applies to: the selection plus the rest of the contiguous list around it.
 * The list runs up and down from the selection over bulleted paragraphs of its level or deeper, and ends at a plain or
 * shallower paragraph. Deeper paragraphs inside it keep their own bullets. A selection that is not in a list stays as it is.
 *
 * @param {number} count - Paragraphs in the body
 * @param {number} first - First selected paragraph
 * @param {number} last - Last selected paragraph
 * @param {Function} info - Reads a paragraph's bullet state and level
 * @returns {number[]} Paragraph indices, ascending
 */
function listIndices(count: number, first: number, last: number, info: (index: number) => ListInfo): number[] {
    const found: number[] = [];
    for (let i: number = first; i <= last; i++) {
        found.push(i);
    }
    const walk: (from: number, step: number, anchor: number) => number[] = (from: number, step: number, anchor: number): number[] => {
        const start: ListInfo = info(anchor);
        const out: number[] = [];
        if (!start.bulleted) {
            return out;
        }
        for (let i: number = from; i >= 0 && i < count; i += step) {
            const item: ListInfo = info(i);
            if (!item.bulleted || item.level < start.level) {
                break;
            }
            if (item.level === start.level) {
                out.push(i);
            }
        }
        return out;
    };
    return walk(first - 1, -1, first).concat(found, walk(last + 1, 1, last)).sort((a: number, b: number): number => a - b);
}

/**
 * Handler for {@link PARA_FORMAT}.
 *
 * @private
 */
export const paragraphFormatHandler: CommandHandler = {
    type: PARA_FORMAT,
    touchedSlideIds: (command: Command): string[] => command.scope.kind === 'notes' ? [] : [command.scope.id],
    notesSlideIds: (command: Command): string[] => command.scope.kind === 'notes' ? [command.scope.id] : [],
    label: (command: Command): string => command.scope.kind === 'notes' ? 'Paragraph in notes' : 'Paragraph',
    apply: (presentation: Presentation, command: Command): void => {
        const shapeId: string | undefined = command.target.shapeId;
        const raw: Command['args'] = command.args;
        const inNotes: boolean = command.scope.kind === 'notes';
        if ((shapeId === undefined && !inNotes) || raw === null || typeof raw !== 'object' || Array.isArray(raw) ||
            typeof raw.first !== 'number' || typeof raw.last !== 'number' || !raw.props || typeof raw.props !== 'object' || Array.isArray(raw.props)) {
            throw new Error('para.format needs a shape, a paragraph range and properties.');
        }
        const props: { [key: string]: JsonValue } = raw.props;
        // Notes have no slide-level inheritance to consult, so their range is the text body's own (direct values only).
        const cellBody: TextBody | undefined = inNotes ? undefined :
            formatBodyOf(presentation, command.scope.id, shapeId === undefined ? '' : shapeId, raw.cell, true);
        const directBody: TextBody | undefined = inNotes ? notesBodyOf(presentation, command.scope.id) : cellBody;
        const shapeOf: () => Shape = (): Shape => findFormatShape(presentation, command.scope.id, shapeId === undefined ? '' : shapeId);
        const rangeOf: (first: number, last: number) => ReturnType<Slide['getParagraphRange']> =
            (first: number, last: number): ReturnType<Slide['getParagraphRange']> => directBody ?
                directBody.getParagraphRange(first, last) :
                findFormatSlide(presentation, command.scope.id).getParagraphRange(shapeOf(), first, last);
        const range: ReturnType<Slide['getParagraphRange']> = rangeOf(raw.first, raw.last);
        if (props.align !== undefined) {
            range.horizontalAlignment = props.align === null ? undefined : (props.align as typeof range.horizontalAlignment);
        }
        const bullet: JsonValue | undefined = props.bullet;
        if (bullet === null) {
            range.bullet = undefined;
        } else if (bullet && typeof bullet === 'object' && !Array.isArray(bullet)) {
            let next: typeof range.bullet = undefined;
            if (bullet.kind === 'none') {
                next = { kind: 'none' };
            } else if (bullet.kind === 'character' && typeof bullet.character === 'string') {
                const fontName: { fontName?: string } = typeof bullet.fontName === 'string' ? { fontName: bullet.fontName } : {};
                next = { kind: 'character', character: bullet.character, ...fontName };
            } else if (bullet.kind === 'numbered' && typeof bullet.style === 'string') {
                next = { kind: 'numbered', style: bullet.style as never };
            }
            if (next) {
                if (next.kind === 'none') {
                    range.bullet = next;
                } else {
                    // A bullet or number style chosen for one item converts the whole contiguous list, as PowerPoint does.
                    const body: TextBody | undefined = directBody || shapeOf().textBody;
                    const info: (index: number) => ListInfo = (index: number): ListInfo => {
                        if (!directBody) {
                            const resolved: ReturnType<Slide['resolveParagraphFormat']> =
                                findFormatSlide(presentation, command.scope.id).resolveParagraphFormat(shapeOf(), index);
                            return { bulleted: resolved.isBulleted, level: resolved.indentLevel };
                        }
                        const state: ReturnType<Slide['getParagraphRange']>['state'] = rangeOf(index, index).state;
                        const direct: typeof state.bullet = state.bullet;
                        return {
                            bulleted: !!direct && direct !== 'mixed' && direct.kind !== 'none',
                            level: typeof state.indentLevel === 'number' ? state.indentLevel : 0
                        };
                    };
                    listIndices(body ? body.paragraphs.length : 0, raw.first, raw.last, info)
                        .forEach((index: number): void => { rangeOf(index, index).bullet = next; });
                }
            }
        }
        if (props.indent === 1) {
            range.increaseIndentLevel();
        } else if (props.indent === -1) {
            range.decreaseIndentLevel();
        }
        if (typeof props.restart === 'number') {
            range.restartNumbering(props.restart);
        } else if (props.restart === null) {
            range.continueNumbering();
        }
    }
};

/**
 * Builds a `text.format` command for the notes of a slide.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {FormatRange | null} range - Text range, or null for all the notes
 * @param {FormatProps} props - Properties
 * @returns {Command} The command
 * @private
 */
export function createNotesTextFormatCommand(
    id: string, clientId: string, slideId: string, range: FormatRange | null, props: FormatProps
): Command {
    const command: Command = createTextFormatCommand(id, clientId, slideId, '', range, props);
    return { ...command, scope: { kind: 'notes', id: slideId }, target: {} };
}

/**
 * Builds a `para.format` command for the notes of a slide.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {number} first - First paragraph
 * @param {number} last - Last paragraph
 * @param {ParagraphProps} props - Properties
 * @returns {Command} The command
 * @private
 */
export function createNotesParagraphFormatCommand(
    id: string, clientId: string, slideId: string, first: number, last: number, props: ParagraphProps
): Command {
    const command: Command = createParagraphFormatCommand(id, clientId, slideId, '', first, last, props);
    return { ...command, scope: { kind: 'notes', id: slideId }, target: {} };
}

/**
 * The body text of a slide's notes; the notes slide is created when the slide has none.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @returns {TextBody} The notes body
 * @private
 */
export function notesBodyOf(presentation: Presentation, slideId: string): TextBody {
    return findFormatSlide(presentation, slideId).addNotesSlide().notesTextBody;
}

/**
 * The text body a format command writes: the shape's, or that of the addressed table cell.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @param {JsonValue | undefined} cell - `{ row, column }` for a table cell
 * @param {boolean} onlyCell - True to return `undefined` rather than the shape's body when no cell is addressed
 * @returns {TextBody | undefined} The body
 */
function formatBodyOf(
    presentation: Presentation, slideId: string, shapeId: string, cell: JsonValue | undefined, onlyCell: boolean = false
): TextBody | undefined {
    if (cell && typeof cell === 'object' && !Array.isArray(cell)) {
        const shape: Shape = findFormatShape(presentation, slideId, shapeId);
        if (shape.kind !== 'table') {
            throw new Error('Shape ' + shapeId + ' is not a table.');
        }
        return (shape as Table).getCell(Number(cell.row), Number(cell.column)).textBody;
    }
    return onlyCell ? undefined : findFormatShape(presentation, slideId, shapeId).textBody;
}

/**
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @returns {Slide} The slide
 */
function findFormatSlide(presentation: Presentation, slideId: string): Slide {
    for (let i: number = 0; i < presentation.slides.length; i++) {
        if (presentation.slides[i].partName === slideId) {
            return presentation.slides[i];
        }
    }
    throw new Error('Slide ' + slideId + ' was not found.');
}

/**
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @returns {Shape} The shape
 */
function findFormatShape(presentation: Presentation, slideId: string, shapeId: string): Shape {
    const shape: Shape | undefined = findFormatSlide(presentation, slideId).shapes.getById(shapeId);
    if (!shape) {
        throw new Error('Shape ' + shapeId + ' was not found.');
    }
    return shape;
}
