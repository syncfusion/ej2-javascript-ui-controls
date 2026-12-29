import { defineExtension } from '../../core/extensions/define-extension';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { NodeContent } from '../../core/schema/types/content-expression';
import type { Command } from '../../core/commands/types';
import {    DOMOutputDescriptor,    ExtensionDefinition,    ExtensionDOMSpecs,    ExtensionOptions,    ExtensionScope,    NodeViewConstructor,    NodeViewDescriptor,    InputRuleDefinition} from '../../core/extensions/types';
import { toggleTaskListCommand } from '../task-list/commands/toggle-task-list';
import { toggleTaskCheckedCommand } from '../task-list/commands/toggle-task-checked';
import { createWrappingRule } from '../inputrules/wrap-input-rule';
import { HeadlessEditor } from '../../headless-editor/index';
import { isTextAlign, textAlignAttribute } from '../common/text-align-attributes';
import { parseBlockFormat, BlockFormatDefault } from '../common/block-format-attributes';

/**
* Options for the task list extension.
*
* Defines the HTML attributes applied to task list container and item elements,
* along with the nested content policy for task items.
*
* @interface TaskListExtensionOptions
*/

export interface TaskListExtensionOptionsModel {
    /**
    * HTML attributes applied to the `<ul data-type="taskList">` container element.
    *
    * @default {}
    * @type {Readonly<Record<string, string>>}
    */
    htmlAttributes?: Readonly<Record<string, string>>;
    /**
    * HTML attributes applied to task item `<li>` elements.
    *
    * @default {}
    * @type {Readonly<Record<string, string>>}
    */
    itemHtmlAttributes?: Readonly<Record<string, string>>;
    /**
    * When true, task items allow nested block content (lists, blockquotes, etc.)
    * after the leading paragraph. When false, content is restricted to `paragraph+`.
    *
    * @default true
    */
    nested?: boolean;
}

