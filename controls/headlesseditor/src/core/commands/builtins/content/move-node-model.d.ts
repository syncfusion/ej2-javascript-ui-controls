import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMNode } from '../../../../pm/pm-guard';
import { PMEditorState, PMTransaction } from '../../../../pm/pm-guard';
import { safeNodeAt } from '../../shared/safe-node-at';

/**
* move-node.ts — Internal command: relocate a node to a new parent/index.
*
* Payload:
*   from         — PM integer position of the node's open token (will be cut)
*   to           — PM integer position of the node's close token
*   newParentPos — PM integer position of the destination parent's open token
*   newIndex     — zero-based insertion index inside the new parent
*
* Strategy: extract the node (cut) then re-insert at the destination.
* Both operations are batched on one PM transaction.
*
* PM boundary: this file is inside src/commands/builtins/ and may import
* from src/pm/ per the Shape C boundary rule.
*/

export interface MoveNodePayloadModel {
    /**
    * move-node.ts — Internal command: relocate a node to a new parent/index.
    *
    * Payload:
    *   from         — PM integer position of the node's open token (will be cut)
    *   to           — PM integer position of the node's close token
    *   newParentPos — PM integer position of the destination parent's open token
    *   newIndex     — zero-based insertion index inside the new parent
    *
    * Strategy: extract the node (cut) then re-insert at the destination.
    * Both operations are batched on one PM transaction.
    *
    * PM boundary: this file is inside src/commands/builtins/ and may import
    * from src/pm/ per the Shape C boundary rule.
    */
    from: number;
    to: number;
    newParentPos: number;
    newIndex: number;
}

