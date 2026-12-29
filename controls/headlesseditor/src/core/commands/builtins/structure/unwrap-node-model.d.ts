import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMNode } from '../../../../pm/pm-guard';
import { PMEditorState, PMTransaction } from '../../../../pm/pm-guard';
import { safeNodeAt } from '../../shared/safe-node-at';

/**
* unwrap-node.ts — Internal command: hoist a node's children up one level,
* replacing the container node.
*
* Payload:
*   from — PM integer position of the wrapper's open token
*   to   — PM integer position of the wrapper's close token
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface UnwrapNodePayloadModel {
    /**
    * unwrap-node.ts — Internal command: hoist a node's children up one level,
    * replacing the container node.
    *
    * Payload:
    *   from — PM integer position of the wrapper's open token
    *   to   — PM integer position of the wrapper's close token
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    from: number;
    to: number;
}

