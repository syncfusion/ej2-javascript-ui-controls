import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { EditorNode } from '../../../model/editor-node';
import { NodeMapper } from '../../../../pm/adapters/node-mapper';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMTransaction, PMEditorState, PMSchema, PMNode } from '../../../../pm/pm-guard';
import { safeNodeAt } from '../../shared/safe-node-at';

/**
* insert-node.ts — Internal command: insert an EditorNode into the document.
*
* Payload:
*   parentPos — PM integer position of the target parent's open token
*   index     — zero-based insertion index within the parent's children
*   node      — the Syncfusion EditorNode subtree to insert
*
* PM boundary: this file is inside src/commands/builtins/ and may import
* from src/pm/ per the Shape C boundary rule.
*/

export interface InsertNodePayloadModel {
    /**
    * insert-node.ts — Internal command: insert an EditorNode into the document.
    *
    * Payload:
    *   parentPos — PM integer position of the target parent's open token
    *   index     — zero-based insertion index within the parent's children
    *   node      — the Syncfusion EditorNode subtree to insert
    *
    * PM boundary: this file is inside src/commands/builtins/ and may import
    * from src/pm/ per the Shape C boundary rule.
    */
    parentPos: number;
    index: number;
    node: EditorNode;
}

