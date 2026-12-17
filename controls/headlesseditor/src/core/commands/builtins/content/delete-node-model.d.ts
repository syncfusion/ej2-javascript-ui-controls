import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction } from '../../../../pm/pm-guard';

/**
* delete-node.ts — Internal command: remove a node (and all its descendants)
* from the document.
*
* Payload:
*   from — PM integer position of the node's open token
*   to   — PM integer position of the node's close token (`from` + nodeSize)
*
* PM boundary: this file is inside src/commands/builtins/ and may import
* from src/pm/ per the Shape C boundary rule.
*/

export interface DeleteNodePayloadModel {
    /**
    * delete-node.ts — Internal command: remove a node (and all its descendants)
    * from the document.
    *
    * Payload:
    *   from — PM integer position of the node's open token
    *   to   — PM integer position of the node's close token (`from` + nodeSize)
    *
    * PM boundary: this file is inside src/commands/builtins/ and may import
    * from src/pm/ per the Shape C boundary rule.
    */
    from: number;
    to: number;
}

