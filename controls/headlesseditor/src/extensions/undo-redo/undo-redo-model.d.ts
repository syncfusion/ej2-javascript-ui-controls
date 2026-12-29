import { defineExtension } from '../../core/extensions/define-extension';
import { ExtensionDefinition } from '../../core/extensions/types';
import { undoCommand, redoCommand } from './commands/index';
import type { Command } from '../../core/commands/types';

/**
* History plugin configuration options.
*/

export interface UndoRedoOptionsModel {
    /**
    * Specifies the depth of the undo history stack.
    *
    * This value is passed to the ProseMirror history plugin and specifies
    * the number of history entries to retain. Due to ProseMirror's
    * depth-overflow handling, the history can temporarily contain more
    * entries than the configured depth. Older entries are removed when
    * the depth-overflow threshold (20 entries) is reached and the history
    * is updated.
    */
    depth?: number;
    /** Time in milliseconds after which new edits form a new history group (default: 300) */
    newGroupDelay?: number;
}

