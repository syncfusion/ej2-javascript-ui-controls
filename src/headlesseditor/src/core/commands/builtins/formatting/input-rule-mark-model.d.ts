import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMMarkType, PMSchema } from '../../../../pm/pm-guard';

export interface InputRuleMarkPayloadModel {
    markType: string;
    text: string;
    matchStart: number;
    matchEnd: number;
    attrs?: Record<string, unknown>;
}

