import { InputRuleContext, InputRuleDefinition } from '../../core/extensions/types';

/**
* Defines configuration options for creating a node insertion input rule.
*/

export interface CreateNodeRuleOptionsModel {
    /**
    * Unique identifier for the rule.
    */
    id: string;
    /**
    * Regular expression pattern to match in the input text.
    */
    pattern: RegExp;
    /**
    * Target node type name to insert (e.g., 'horizontalRule', 'image').
    */
    target: string;
    /**
    * If set to true, enables undo support for the rule. @default true
    */
    allowUndo?: boolean;
}

