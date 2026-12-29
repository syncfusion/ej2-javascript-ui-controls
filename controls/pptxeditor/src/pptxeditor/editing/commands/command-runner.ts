/**
 * Atomic command runner (plan D3, section 2.3).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * Every command runs through `DocumentHost.mutate`: snapshot the slides it may
 * touch, apply, snapshot again for redo, record one history step. If the handler
 * throws, the touched slides are restored, the revision does not change and no
 * history step is recorded.
 */

import { Presentation } from '@syncfusion/ej2-pptx';
import { DocumentHost } from '../document-host';
import { Command, CommandHandler, CommandResult, isJsonValue, JsonValue } from './command-types';
import { History, PartSnapshot } from './history';
import { NotesPartState, StructuralChange } from './structural';

/**
 * Runs commands against a document host and records history.
 *
 * @private
 */
export class CommandRunner {
    private readonly handlers: { [type: string]: CommandHandler } = {};
    private readonly host: DocumentHost;
    private readonly history: History;

    /**
     * Creates a runner.
     *
     * @param {DocumentHost} host - Document host
     * @param {History} history - History that receives successful steps
     */
    public constructor(host: DocumentHost, history: History) {
        this.host = host;
        this.history = history;
    }

    /**
     * Adds the handler for a command type. A type can have only one handler.
     *
     * @param {CommandHandler} handler - Handler
     * @returns {void}
     */
    public addHandler(handler: CommandHandler): void {
        if (this.handlers[handler.type]) {
            throw new Error('A handler for command type "' + handler.type + '" is already added.');
        }
        this.handlers[handler.type] = handler;
    }

    /**
     * Runs a command. Never throws for a rejected command: the result says why.
     *
     * @param {Command} command - The command
     * @param {JsonValue} selectionBefore - Selection to restore on undo
     * @param {JsonValue} selectionAfter - Selection to restore on redo
     * @param {boolean} amend - Fold the change into the newest history step instead of adding one
     * @returns {Promise.<CommandResult>} The outcome
     */
    public async execute(
        command: Command, selectionBefore?: JsonValue, selectionAfter?: JsonValue, amend: boolean = false
    ): Promise<CommandResult> {
        const handler: CommandHandler | undefined = this.handlers[command.type];
        if (!handler) {
            return reject('Unknown command type "' + command.type + '".');
        }
        const commandType: string = command.type;
        if (!isJsonValue(command)) {
            return reject('Command "' + commandType + '" is not plain JSON data.');
        }
        if (handler.applyStructural) {
            return this.executeStructural(handler, command, selectionBefore, selectionAfter);
        }
        const slideIds: string[] = handler.touchedSlideIds(command);
        const notesIds: string[] = handler.notesSlideIds ? handler.notesSlideIds(command) : [];
        try {
            await this.host.mutate((presentation: Presentation): void => {
                const before: PartSnapshot[] = presentation.snapshotPartsXml(slideIds);
                const notesBefore: NotesPartState[] = notesIds.length > 0 ? presentation.snapshotNotesXml(notesIds) : [];
                try {
                    handler.apply(presentation, command);
                } catch (error) {
                    presentation.restorePartsXml(before);
                    if (notesIds.length > 0) {
                        presentation.restoreNotesXml(notesBefore);
                    }
                    throw error;
                }
                const notesAfter: NotesPartState[] = notesIds.length > 0 ? presentation.snapshotNotesXml(notesIds) : [];
                const amendedNotes: NotesPartState[] | undefined = notesIds.length > 0 ? notesAfter : undefined;
                if (amend && this.history.amendLast(presentation.snapshotPartsXml(slideIds), selectionAfter, amendedNotes)) {
                    return;
                }
                this.history.push({
                    label: handler.label(command),
                    slideIds,
                    before,
                    after: presentation.snapshotPartsXml(slideIds),
                    selectionBefore,
                    selectionAfter,
                    ...(notesIds.length > 0 ? { notesBefore, notesAfter } : {})
                });
            }, slideIds, false, notesIds.length > 0);
        } catch (error) {
            return reject(error instanceof Error ? error.message : 'The command failed.');
        }
        return { success: true, changedSlideIds: slideIds };
    }

    /**
     * Runs a command that changes the slide list. The handler reports how to undo and redo it; nothing is rolled back by XML
     * snapshots, so a handler that fails must leave the deck as it found it (the library operations validate before they change).
     *
     * @param {CommandHandler} handler - Structural handler
     * @param {Command} command - The command
     * @param {JsonValue} selectionBefore - Selection to restore on undo
     * @param {JsonValue} selectionAfter - Selection to restore on redo
     * @returns {Promise.<CommandResult>} The outcome
     */
    private async executeStructural(
        handler: CommandHandler, command: Command, selectionBefore?: JsonValue, selectionAfter?: JsonValue
    ): Promise<CommandResult> {
        let focus: string | undefined;
        try {
            await this.host.mutate((presentation: Presentation): void => {
                const change: StructuralChange | undefined = handler.applyStructural ?
                    handler.applyStructural(presentation, command) : undefined;
                if (!change) {
                    throw new Error('The command has no structural handler.');
                }
                focus = change.focusPartName;
                this.history.push({
                    label: handler.label(command), slideIds: [], before: [], after: [], selectionBefore, selectionAfter, structural: change
                });
            }, [], true);
        } catch (error) {
            return reject(error instanceof Error ? error.message : 'The command failed.');
        }
        return { success: true, changedSlideIds: focus === undefined ? [] : [focus] };
    }
}

/**
 * Builds the result of a rejected command.
 *
 * @param {string} reason - Why it was rejected
 * @returns {CommandResult} Failure result
 */
function reject(reason: string): CommandResult {
    return { success: false, reason, changedSlideIds: [] };
}
