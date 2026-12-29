import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { pmSetBlockType } from '../../../pm/pm-guard';
import { PMCommand, PMEditorState, PMTransaction, PMNodeType, PMNode } from '../../../pm/pm-guard';
import { preserveBlockFormat } from '../../../core/commands/common';

/**
* Payload for the `setHeading` command.
*
* Converts the current paragraph or block element to a semantic heading at the specified level (1-6).
* Preserves existing block-level formatting such as text alignment and indentation across the transformation.
* If no block is selected or the selection spans multiple blocks, the command applies the heading level
* to the block containing the selection anchor.
*
* @interface SetHeadingPayload
*
* @example
* ```typescript
* // Convert selection to heading level 1 (h1)
* editor.commands.setHeading({ level: 1 });
*
* // Convert selection to heading level 3 (h3)
* editor.commands.setHeading({ level: 3 });
*
* // Convert to heading level 2, preserving alignment
* editor.commands.setHeading({ level: 2 });
* ```
*/

export interface SetHeadingPayloadModel {
    /**
    * The heading level to apply: 1 (h1), 2 (h2), 3 (h3), 4 (h4), 5 (h5), or 6 (h6).
    *
    * Determines the semantic heading rank in the resulting DOM. All values 1-6 map to standard HTML heading elements.
    *
    * @type {number}
    * @default 1
    */
    level: number;
}

