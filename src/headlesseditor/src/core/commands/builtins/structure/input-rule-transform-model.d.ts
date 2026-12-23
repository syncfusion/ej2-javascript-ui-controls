import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNodeType } from '../../../../pm/pm-guard';

export interface InputRuleTransformPayloadModel {
    nodeType: string;
    attrs?: Record<string, unknown>;
    matchStart: number;
    matchEnd: number;
}

