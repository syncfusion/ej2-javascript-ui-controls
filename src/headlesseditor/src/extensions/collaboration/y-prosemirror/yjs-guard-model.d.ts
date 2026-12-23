import { createYCollab } from './create-y-collab';
import type { YCollabExports } from './create-y-collab';
import type { YjsNamespace } from '../models/collaboration';

/** Shape of the y-prosemirror undo plugin state. */

export interface UndoPluginStateModel {
    /** Shape of the y-prosemirror undo plugin state. */
    undoManager: { undo(): unknown;
    redo(): unknown;
    canUndo(): boolean;
    canRedo(): boolean;
    stopCapturing(): void;
    prevSel: unknown;
    hasUndoOps: boolean;
    hasRedoOps: boolean;
}

