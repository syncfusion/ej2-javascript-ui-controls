import { defineExtension } from '../../core/extensions/define-extension';
import type { Command } from '../../core/commands/types';
import type { ExtensionDefinition } from '../../core/extensions/types';
import { setTextAlignCommand, unsetTextAlignCommand } from './commands/text-align';

/**
* Configuration options for the text align extension.
*
* Defines the HTML attributes and block node types where text alignment
* applies. Consumers can override the default block types to limit or
* extend alignment support.
*
* @interface TextAlignOptions
*/

export interface TextAlignOptionsModel {
    /**
    * The block node types where text alignment is allowed.
    *
    * Mirrors Tiptap's `TextAlign.types` option. Consumers override this
    * when they want to limit alignment to a subset of block types or to
    * add support for additional ones (for example, a custom `callout`
    * node).
    *
    * @default ['paragraph', 'heading', 'listItem', 'taskItem']
    */
    types?: string[];
}

