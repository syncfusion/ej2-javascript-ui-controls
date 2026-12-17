import type { Command } from '../../core/commands/types';
import { defineExtension } from '../../core/extensions/define-extension';
import type { ExtensionDefinition } from '../../core/extensions/types';
import { setLineHeightCommand, unsetLineHeightCommand } from './commands/line-height';

/**
* Configuration options for the line height extension.
*/

export interface LineHeightOptionsModel {
    /**
    * Block node types that may receive a line-height attribute.
    *
    * @default ['paragraph', 'heading']
    */
    types?: string[];
}

