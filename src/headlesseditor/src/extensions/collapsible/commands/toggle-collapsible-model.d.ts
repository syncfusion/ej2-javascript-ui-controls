import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNodeType, PMNode, PMSchema, TextSelection, PMSelection, ResolvedPos } from '../../../pm/pm-guard';
import { isBlockConvertible } from '../../../core/commands/common';
import { appendTrailingParagraphIfFinal } from '../../common/insert-trailing-paragraph';

/**
* Payload for the toggleCollapsible command.
*
* @property {'heading' | 'paragraph'} triggerType - The node type of the
*   collapsible trigger child. This determines which block type is used as the
*   first child of the created collapsible container.
* @property {number} [level] - Heading level (1-6). Only used when triggerType
*   is 'heading'. Defaults to 1.
*/

export interface ToggleCollapsiblePayloadModel {
    /**
    * Payload for the toggleCollapsible command.
    *
    * @property {'heading' | 'paragraph'} triggerType - The node type of the
    *   collapsible trigger child. This determines which block type is used as the
    *   first child of the created collapsible container.
    * @property {number} [level] - Heading level (1-6). Only used when triggerType
    *   is 'heading'. Defaults to 1.
    */
    triggerType: 'heading' | 'paragraph';
    level?: number;
}

