import { defineExtension } from '../../core/extensions/define-extension';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { NodeContent } from '../../core/schema/types/content-expression';
import type { Command } from '../../core/commands/types';
import {    DOMOutputDescriptor,    ExtensionDefinition,    ExtensionDOMSpecs,    ExtensionOptions,    ExtensionScope,    InputRuleDefinition} from '../../core/extensions/types';
import { toggleBulletListCommand } from './commands/toggle-bullet-list';
import { toggleOrderedListCommand } from './commands/toggle-ordered-list';
import { toggleListTypeCommand } from './commands/toggle-list-type';
import { splitListItemCommand } from './commands/split-list-item';
import { indentListItemCommand } from './commands/indent-list-item';
import { outdentListItemCommand } from './commands/outdent-list-item';
import { joinListBackwardCommand } from './commands/join-list-backward';
import { deleteListItemCommand } from './commands/delete-list-item';
import { setOrderedListTypeCommand } from './commands/set-ordered-list-type';
import { createWrappingRule } from '../inputrules/wrap-input-rule';
import { mergeAlignStyle, textAlignAttribute } from '../common/text-align-attributes';
import { parseBlockFormat, BlockFormatDefault } from '../common/block-format-attributes';
import {    DEFAULT_BULLET_LIST_STYLE,    DEFAULT_ORDERED_LIST_STYLE,    bulletListStyleTypeAttribute,    orderedListStyleTypeAttribute,    mergeListStyleTypeStyle,    parseListStyleType} from '../common/list-style-attributes';
import { setBulletListTypeCommand } from './commands/set-bullet-list-type';
import { PMPlugin } from '../../pm/pm-guard';
import { createListMarkerStylePlugin } from './plugins/list-marker-style-plugin';

/**
* Options accepted by the List extension.
*/

export interface ListExtensionOptionsModel {
    /** HTML attributes applied to the list container elements (`<ul>`, `<ol>`). */
    htmlAttributes?: Readonly<Record<string, string>>;
    /** HTML attributes applied to list item elements (`<li>`). */
    itemHtmlAttributes?: Readonly<Record<string, string>>;
}

