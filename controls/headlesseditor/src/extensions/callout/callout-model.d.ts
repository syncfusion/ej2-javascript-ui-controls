import { defineExtension } from '../../core/extensions/define-extension';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { NodeContent } from '../../core/schema/types/content-expression';
import type { Command } from '../../core/commands/types';
import {    DOMOutputDescriptor,    ExtensionDefinition,    ExtensionDOMSpecs,    ExtensionOptions,    ExtensionScope,    NodeViewConstructor,    NodeViewDescriptor,    InputRuleDefinition} from '../../core/extensions/types';
import { createWrappingRule } from '../inputrules/wrap-input-rule';
import { toggleCalloutCommand } from './commands/toggle-callout';
import { getSvgIcon } from '../../core/utils/common';

/**
* Resolves the variant stored on a callout node's attribute map.
*
* A missing or non-string attribute resolves to the extension's configured
* default variant (already validated by {@link resolveDefaultVariant}).
*
* @param {unknown} variant - The raw `variant` attribute value.
* @param {string} defaultVariant - The resolved extension default variant.
* @returns {string} The effective variant for rendering.
*/

export interface CalloutExtensionOptionsModel {
    /**
    * HTML attributes applied to the outer callout element.
    */
    htmlAttributes?: Readonly<Record<string, string>>;
    /**
    * Default variant used when no variant is specified.
    */
    defaultVariant?: string;
}

