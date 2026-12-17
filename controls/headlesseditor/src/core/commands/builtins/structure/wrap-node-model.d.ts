import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNodeType, PMNode } from '../../../../pm/pm-guard';
import { safeNodeAt } from '../../shared/safe-node-at';

/**
* wrap-node.ts — Internal command: wrap an existing node in a new container.
*
* Payload:
*   from         — PM integer position of the node's open token
*   to           — PM integer position of the node's close token
*   wrapperType  — PM node type name (e.g. 'blockquote')
*   wrapperAttrs — optional attributes for the wrapper node
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface WrapNodePayloadModel {
    /**
    * wrap-node.ts — Internal command: wrap an existing node in a new container.
    *
    * Payload:
    *   from         — PM integer position of the node's open token
    *   to           — PM integer position of the node's close token
    *   wrapperType  — PM node type name (e.g. 'blockquote')
    *   wrapperAttrs — optional attributes for the wrapper node
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    from: number;
    to: number;
    wrapperType: string;
    wrapperAttrs?: Record<string, unknown>;
}

