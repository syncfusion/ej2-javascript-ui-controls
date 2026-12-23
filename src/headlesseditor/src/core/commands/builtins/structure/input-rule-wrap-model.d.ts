import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNodeType, findWrapping, canJoin , PMNode, PMNodeRange, PMResolvedPos } from '../../../../pm/pm-guard';

export interface InputRuleWrapPayloadModel {
    nodeType: string;
    attrs?: Record<string, unknown>;
    matchStart: number;
    matchEnd: number;
}

