import { InputRuleContext, InputRuleDefinition } from '../../core/extensions/types';

/**
* Defines configuration options for creating a text block transformation input rule.
*/

export interface CreateTextBlockRuleOptionsModel {
    /**
    * Unique identifier for the rule.
    */
    id: string;
    /**
    * Regular expression pattern to match in the input text.
    */
    pattern: RegExp;
    /**
    * Target block node type to transform the current block into (e.g., 'heading', 'codeBlock').
    */
    target: string;
    /**
    * If set to true, enables undo support for the rule. @default true
    */
    allowUndo?: boolean;
}

