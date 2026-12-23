import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNode } from '../../../pm/pm-guard';
import { normalizeLineHeight } from '../../common/line-height-attributes';

/**
* Payload for `setLineHeight`.
*/

export interface SetLineHeightPayloadModel {
    /**
    * Positive unitless line-height multiplier, such as `1.5`, `3`, or `4`.
    */
    lineHeight: string;
}

