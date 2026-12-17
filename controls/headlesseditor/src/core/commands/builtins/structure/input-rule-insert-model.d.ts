import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMNodeType, PMEditorState, PMTransaction } from '../../../../pm/pm-guard';

export interface InputRuleInsertPayloadModel {
    nodeType: string;
    attrs?: Record<string, unknown>;
    matchStart: number;
    matchEnd: number;
}

