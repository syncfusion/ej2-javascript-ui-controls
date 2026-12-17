/**
 * Text editing command (plan section 2.3): `text.edit`.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * One command covers typing, deleting, replacing a selection and pressing Enter, so
 * each user action is a single history step:
 *
 * 1. remove the range from `target` (paragraph, offset) to (`args.endPara`, `args.endOffset`);
 * 2. insert `args.text` at `target`;
 * 3. split the paragraph after the inserted text when `args.paragraphBreak` is true.
 *
 * Backspace and Delete are removals of the previous or next character, or of the
 * paragraph break (a range that ends in the next paragraph).
 */

import { FormatProps, readFormatProps, toLibraryFormat } from './format-commands';
import { Presentation, Shape, Slide, TextBody } from '@syncfusion/ej2-pptx';
import { Command, CommandHandler, JsonObject } from './command-types';

/** Command type of the text edit. @private */
export const TEXT_EDIT: string = 'text.edit';

/**
 * Arguments of {@link TEXT_EDIT}.
 *
 * @private
 */
export interface TextEditArgs {
    /** Paragraph where the removed range ends; defaults to the target paragraph. */
    readonly endPara?: number;
    /** Offset where the removed range ends; defaults to the target offset (nothing removed). */
    readonly endOffset?: number;
    /** Text to insert at the target; no line breaks. */
    readonly text?: string;
    /** Split the paragraph after the inserted text. */
    readonly paragraphBreak?: boolean;
    /** Character format for the inserted text (a caret's pending format). */
    readonly format?: FormatProps;
}

/**
 * Builds a `text.edit` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @param {number} para - Paragraph index of the start
 * @param {number} offset - UTF-16 offset of the start
 * @param {TextEditArgs} args - What to remove, insert and split
 * @returns {Command} The command
 * @private
 */
export function createTextEditCommand(
    id: string, clientId: string, slideId: string, shapeId: string, para: number, offset: number, args: TextEditArgs
): Command {
    const json: JsonObject = {};
    if (args.endPara !== undefined) { json.endPara = args.endPara; }
    if (args.endOffset !== undefined) { json.endOffset = args.endOffset; }
    if (args.text !== undefined) { json.text = args.text; }
    if (args.paragraphBreak !== undefined) { json.paragraphBreak = args.paragraphBreak; }
    if (args.format !== undefined) { json.format = JSON.parse(JSON.stringify(args.format)) as JsonObject; }
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: TEXT_EDIT, target: { shapeId, para, offset }, args: json };
}

/**
 * Handler for {@link TEXT_EDIT}.
 *
 * @private
 */
export const textEditHandler: CommandHandler = {
    type: TEXT_EDIT,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (command: Command): string => {
        const args: TextEditArgs = readArgs(command);
        if (args.paragraphBreak) {
            return 'New paragraph';
        }
        return args.text ? 'Typing' : 'Delete';
    },
    apply: (presentation: Presentation, command: Command): void => {
        const target: Command['target'] = command.target;
        if (target.shapeId === undefined || target.para === undefined || target.offset === undefined) {
            throw new Error('text.edit needs a shape, paragraph and offset.');
        }
        const body: TextBody = findTextBody(presentation, command.scope.id, target.shapeId);
        const args: TextEditArgs = readArgs(command);
        applyTextEdit(body, target.para, target.offset, args);
    }
};

/**
 * Applies a text edit to a body.
 *
 * @param {TextBody} body - Text body
 * @param {number} para - Start paragraph
 * @param {number} offset - Start offset
 * @param {TextEditArgs} args - Edit
 * @returns {void}
 * @private
 */
export function applyTextEdit(body: TextBody, para: number, offset: number, args: TextEditArgs): void {
    const endPara: number = args.endPara === undefined ? para : args.endPara;
    const endOffset: number = args.endOffset === undefined ? offset : args.endOffset;
    if (endPara < para || (endPara === para && endOffset < offset)) {
        throw new Error('The end of the range is before its start.');
    }
    if (endPara === para) {
        if (endOffset > offset) {
            body.getTextRange(para, offset, endOffset).removeText();
        }
    } else {
        const startLength: number = body.getTextRange(para).text.length;
        if (offset < startLength) {
            body.getTextRange(para, offset, startLength).removeText();
        }
        if (endOffset > 0) {
            body.getTextRange(endPara, 0, endOffset).removeText();
        }
        for (let middle: number = endPara - 1; middle > para; middle--) {
            body.paragraphs.removeAt(middle);
        }
        body.removeParagraphBreakAt(para);
    }
    let caret: number = offset;
    if (args.text) {
        // Typing at the end of a paragraph continues the last run's formatting, as in PowerPoint.
        body.getTextRange(para, offset, offset).insertText(args.text, args.format ?
            { formatting: 'previous-run', format: toLibraryFormat(args.format) } : { formatting: 'previous-run' });
        caret += args.text.length;
    }
    if (args.paragraphBreak) {
        body.insertParagraphBreakAt(para, caret);
    }
}

/**
 * Reads and validates the command arguments.
 *
 * @param {Command} command - Command
 * @returns {TextEditArgs} Arguments
 */
function readArgs(command: Command): TextEditArgs {
    const raw: Command['args'] = command.args;
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new Error('text.edit arguments must be an object.');
    }
    return readTextEditArgs(raw);
}

/**
 * Reads edit arguments out of command JSON (shared by `text.edit` and `table.cellEdit`).
 *
 * @param {JsonObject} raw - Argument object
 * @returns {TextEditArgs} Arguments
 * @private
 */
export function readTextEditArgs(raw: JsonObject): TextEditArgs {
    const result: { endPara?: number; endOffset?: number; text?: string; paragraphBreak?: boolean; format?: FormatProps } = {};
    if (typeof raw.endPara === 'number') { result.endPara = raw.endPara; }
    if (typeof raw.endOffset === 'number') { result.endOffset = raw.endOffset; }
    if (typeof raw.text === 'string') { result.text = raw.text; }
    if (typeof raw.paragraphBreak === 'boolean') { result.paragraphBreak = raw.paragraphBreak; }
    if (raw.format && typeof raw.format === 'object' && !Array.isArray(raw.format)) { result.format = readFormatProps(raw.format); }
    return result;
}

/**
 * Resolves a shape's text body by slide part name and shape id.
 *
 * @param {Presentation} presentation - Live presentation (handles must not outlive the command)
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @returns {TextBody} The text body
 * @private
 */
export function findTextBody(presentation: Presentation, slideId: string, shapeId: string): TextBody {
    for (let i: number = 0; i < presentation.slides.length; i++) {
        const slide: Slide = presentation.slides[i];
        if (slide.partName === slideId) {
            const shape: Shape | undefined = slide.shapes.getById(shapeId);
            const body: TextBody | undefined = shape ? shape.textBody : undefined;
            if (!body) {
                throw new Error('Shape ' + shapeId + ' has no text body.');
            }
            return body;
        }
    }
    throw new Error('Slide ' + slideId + ' was not found.');
}
