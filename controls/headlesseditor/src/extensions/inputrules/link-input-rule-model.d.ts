import { InputRuleContext, InputRuleDefinition } from '../../core/extensions/types';

/**
* Defines configuration options for creating a link input rule.
*/

export interface CreateLinkRuleOptionsModel {
    /**
    * Unique identifier for the rule.
    */
    id: string;
    /**
    * Regular expression pattern to match URLs or Markdown link syntax in the input text.
    * Can match auto-links (URLs) or Markdown-style links with capturing groups for text and href.
    */
    pattern: RegExp;
    /**
    * If set to true, enables undo support for the rule. @default true
    */
    allowUndo?: boolean;
}

