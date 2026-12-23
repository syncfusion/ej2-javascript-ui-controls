import { PMEditorState, PMMark, PMNode, PMPlugin, PMPluginKey, PMSchema, PMTransaction } from '../../../pm/pm-guard';
import { isQuietRemoval, isUndoBoundary, isUndoClose } from '../../../pm/adapters/undo-boundary';
import { getYUndoState } from '../y-prosemirror/yjs-guard';

/**
* Types required by a shared document that the local schema cannot represent.
*
* @public
*/

export interface CollaborationSchemaMismatchModel {
    /** Node type names the document uses but this editor does not have. */
    missingNodes: string[];
    /** Mark type names the document uses but this editor does not have. */
    missingMarks: string[];
    /** Node types this editor has, but defined differently (shape or attributes) from the document's. */
    changedNodes: string[];
    /** Mark types this editor has, but defined differently (attributes) from the document's. */
    changedMarks: string[];
}

/** Structural view of the Y.Map used by the guard. */

export interface SchemaMetaMapModel {
    /** Structural view of the Y.Map used by the guard. */
    get(key: string): unknown;
    set(key: string, value: unknown): void;
    has(key: string): boolean;
    keys(): IterableIterator<string>;
    observe(handler: (event: { keysChanged: Set<string> }) => void): void;
    unobserve(handler: (event: { keysChanged: Set<string> }) => void): void;
    doc: { transact(fn: () => void, origin?: unknown): void } | null;
}

