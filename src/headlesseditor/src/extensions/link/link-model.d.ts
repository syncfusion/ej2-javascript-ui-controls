import { defineExtension } from '../../core/extensions/define-extension';
import type { MarkDefinition } from '../../core/schema/types/mark-definition';
import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { ExtensionOptions, ExtensionDefinition, ExtensionDOMSpecs, ExtensionScope, DOMOutputDescriptor, InputRuleDefinition } from '../../core/extensions/types';
import { setLinkCommand } from './commands/set-link';
import { unsetLinkCommand } from './commands/unset-link';
import type { Command } from '../../core/commands/types';
import { PMEditorView, PMPlugin } from '../../pm/pm-guard';
import { createLinkRule } from '../inputrules/link-input-rule';

/**
* Link Extension
*
* Provides semantic link formatting (`<a>`) with:
* - setLink command (add or update links, optionally with display text)
* - unsetLink command (remove links)
* - Query APIs (isActive, getAttributes)
* - URL validation (protocol whitelist)
* - Stored marks for empty selection so the next typed character inherits
*   the link when no range is selected
*/

export interface LinkExtensionOptionsModel {
    /**
    * Determines whether links open when clicked in the editor.
    *
    * When enabled, clicking a link navigates to its target URL in a new browser
    * tab. When disabled, clicking places the cursor inside the link for editing.
    *
    * @default true
    */
    openOnClick?: boolean;
}

