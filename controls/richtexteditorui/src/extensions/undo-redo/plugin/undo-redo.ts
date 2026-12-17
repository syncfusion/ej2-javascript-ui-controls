/**
 * Undo and redo plugin. Handles the Undo and Redo actions.
 */

import { IEditorCoreOptions } from '../../../core/base/interface';
import * as events from '../../../core/constants';
import { CommandPlugin } from '../../command-plugin';

/**
 * Handles the Undo and Redo actions.
 *
 * @hidden
 */
export class UndoRedoPlugin extends CommandPlugin {
    constructor(parent: IEditorCoreOptions) {
        super(parent, events.undoRedoExecution, {
            undo: (core: IEditorCoreOptions): void => {
                core.editor.commands.undo();
            },
            redo: (core: IEditorCoreOptions): void => {
                core.editor.commands.redo();
            }
        }, false);
    }
}
