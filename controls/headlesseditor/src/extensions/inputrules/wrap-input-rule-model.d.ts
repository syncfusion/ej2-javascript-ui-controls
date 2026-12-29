import { InputRuleContext, InputRuleDefinition } from '../../core/extensions/types';

/**
* Defines configuration options for creating a block wrapping input rule.
*/

export interface CreateWrappingRuleOptionsModel {
    /**
    * Unique identifier for the rule.
    */
    id: string;
    /**
    * Regular expression pattern to match in the input text.
    */
    pattern: RegExp;
    /**
    * Target wrapper node type (e.g., 'bulletList', 'orderedList', 'blockquote').
    */
    target: string;
    /**
    * If set to true, enables undo support for the rule. @default true
    */
    allowUndo?: boolean;
}

