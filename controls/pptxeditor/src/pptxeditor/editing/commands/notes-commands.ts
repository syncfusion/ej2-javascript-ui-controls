/**
 * Speaker notes command (plan task 10.3): `notes.edit` edits the text of a slide's notes, creating the notes slide when the first
 * note is typed.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * It is the same edit as `text.edit` (remove a range, insert text or a paragraph break), applied to the body of the notes slide.
 * Undo restores the notes part, including the case that the notes slide did not exist yet.
 */

import { Presentation, Slide, TextBody } from '@syncfusion/ej2-pptx';
import { Command, CommandHandler, JsonObject } from './command-types';
import { applyTextEdit, readTextEditArgs } from './text-commands';
import { findSlideByPart } from './structural';

/** Command type that edits the notes of a slide. @private */
export const NOTES_EDIT: string = 'notes.edit';

/**
 * Builds a `notes.edit` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {number} para - Start paragraph
 * @param {number} offset - Start offset
 * @param {JsonObject} edit - Edit arguments as for `text.edit` (endPara, endOffset, text, paragraphBreak)
 * @returns {Command} The command
 * @private
 */
export function createNotesEditCommand(
    id: string, clientId: string, slideId: string, para: number, offset: number, edit: JsonObject
): Command {
    return { id, clientId, scope: { kind: 'notes', id: slideId }, type: NOTES_EDIT, target: { para, offset }, args: { ...edit } };
}

/**
 * Handler for {@link NOTES_EDIT}.
 *
 * @private
 */
export const notesEditHandler: CommandHandler = {
    type: NOTES_EDIT,
    touchedSlideIds: (): string[] => [],
    notesSlideIds: (command: Command): string[] => [command.scope.id],
    label: (command: Command): string => {
        const raw: Command['args'] = command.args;
        return raw && typeof raw === 'object' && !Array.isArray(raw) && raw.paragraphBreak ? 'New paragraph in notes' :
            raw && typeof raw === 'object' && !Array.isArray(raw) && raw.text ? 'Typing in notes' : 'Delete in notes';
    },
    apply: (presentation: Presentation, command: Command): void => {
        const raw: Command['args'] = command.args;
        if (command.target.para === undefined || command.target.offset === undefined ||
            raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
            throw new Error('notes.edit needs a position.');
        }
        const slide: Slide = findSlideByPart(presentation, command.scope.id);
        // The first note creates the notes slide (body placeholder, notes master); later edits reuse it.
        const body: TextBody = slide.addNotesSlide().notesTextBody;
        applyTextEdit(body, command.target.para, command.target.offset, readTextEditArgs(raw));
    }
};
