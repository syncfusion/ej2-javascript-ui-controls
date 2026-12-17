import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNode } from '../../../../pm/pm-guard';
import { safeNodeAt } from '../../shared/safe-node-at';

/**
* duplicate-node.ts — Internal command: deep-copy a node subtree and
* insert the clone immediately after the original.
*
* Payload:
*   from — PM integer position of the node's open token
*   to   — PM integer position of the node's close token (`from` + nodeSize)
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface DuplicateNodePayloadModel {
    /**
    * duplicate-node.ts — Internal command: deep-copy a node subtree and
    * insert the clone immediately after the original.
    *
    * Payload:
    *   from — PM integer position of the node's open token
    *   to   — PM integer position of the node's close token (`from` + nodeSize)
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    from: number;
    to: number;
}

