import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { pmWrapIn, pmLift } from '../../../../pm/pm-guard';
import { PMCommand, PMEditorState, PMTransaction, PMNode, PMNodeType, PMSchema } from '../../../../pm/pm-guard';
import { safeNodeAt } from '../../shared/safe-node-at';
import { appendTrailingParagraphIfFinal } from '../../../../extensions/common/insert-trailing-paragraph';

/**
* toggle-block-structure.ts — Internal infrastructure command for toggling
* block wrappers (blockquote, callout).
*
* Uses `pmWrapIn` to wrap and `pmLift` to unwrap.
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface ToggleBlockStructurePayloadModel {
    /**
    * toggle-block-structure.ts — Internal infrastructure command for toggling
    * block wrappers (blockquote, callout).
    *
    * Uses `pmWrapIn` to wrap and `pmLift` to unwrap.
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    blockType: 'blockquote' | 'callout';
    attrs?: Record<string, unknown>;
}

