import { DocumentRoot } from './editor-node';
import { Selection } from './selection';

/**
* EditorState — a pure Syncfusion-owned view of the current editor snapshot.
*
* Passed to every command via `CommandContext`. Built internally by
* `ImmediateExecutor` and `ChainExecutor` from PM state — PM types never
* escape this boundary.
*/

export interface EditorStateModel {
    /** The current document root. */
    document: DocumentRoot;
    /** The current selection (cursor / range). */
    selection: Selection;
    /** Whether the editor is currently mounted to the DOM. */
    isMounted: boolean;
}

