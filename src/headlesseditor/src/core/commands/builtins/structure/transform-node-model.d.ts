import { Command, CommandContext } from '../../types';
import { IntegrationManager } from '../../../../pm/integration/integration-manager';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNodeType, PMSchema, PMNode } from '../../../../pm/pm-guard';
import { safeNodeAt } from '../../shared/safe-node-at';

/**
* transform-node.ts — Internal command: change a node's type while
* preserving its children and attributes (merged with new attrs).
*
* Payload:
*   from    — PM integer position of the node's open token
*   newType — target PM node type name
*   newAttrs — optional attribute overrides for the new type
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface TransformNodePayloadModel {
    /**
    * transform-node.ts — Internal command: change a node's type while
    * preserving its children and attributes (merged with new attrs).
    *
    * Payload:
    *   from    — PM integer position of the node's open token
    *   newType — target PM node type name
    *   newAttrs — optional attribute overrides for the new type
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    from: number;
    newType: string;
    newAttrs?: Record<string, unknown>;
}

