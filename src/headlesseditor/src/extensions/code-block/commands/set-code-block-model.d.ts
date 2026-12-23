import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNodeType, PMNode, pmSetBlockType } from '../../../pm/pm-guard';
import { appendTrailingParagraphIfFinal, focusAfterBlock } from '../../common/insert-trailing-paragraph';

/**
* set-code-block.ts — Public facade: convert the current block to a code block.
*/

export interface SetCodeBlockPayloadModel {
    /**
    * set-code-block.ts — Public facade: convert the current block to a code block.
    */
    language?: string;
}

