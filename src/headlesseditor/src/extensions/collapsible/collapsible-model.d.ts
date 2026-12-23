import { defineExtension } from '../../core/extensions/define-extension';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { NodeContent } from '../../core/schema/types/content-expression';
import type { Command } from '../../core/commands/types';
import {    DOMOutputDescriptor,    ExtensionDefinition,    ExtensionDOMSpecs,    ExtensionOptions,    ExtensionScope,    NodeViewConstructor,    NodeViewDescriptor} from '../../core/extensions/types';
import { toggleCollapsibleCommand } from './commands/toggle-collapsible';
import { collapseCommand } from './commands/collapse';
import { expandCommand } from './commands/expand';
import { enterCollapsibleCommand } from './commands/enter-collapsible';
import { deleteCollapsibleCommand } from './commands/delete-collapsible';
import { splitCollapsibleCommand } from './commands/split-collapsible';
import { backspaceCollapsibleCommand } from './commands/backspace-collapsible';
import { mergeCollapsibleBackwardCommand } from './commands/merge-collapsible-backward';
import { mergeCollapsibleForwardCommand } from './commands/merge-collapsible-forward';
import { HeadlessEditor } from '../../headless-editor/index';
import { getSvgIcon } from '../../core/utils/common';

/**
* Options accepted by the Collapsible extension.
*/

export interface CollapsibleExtensionOptionsModel {
    /**
    * HTML attributes applied to the outer collapsible `<div>` container.
    * Merged with the required `data-type` and `data-collapsed` attributes.
    */
    htmlAttributes?: Readonly<Record<string, string>>;
}

