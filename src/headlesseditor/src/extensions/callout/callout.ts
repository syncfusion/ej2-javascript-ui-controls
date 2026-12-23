/**
 * Callout Extension
 *
 * Provides the callout block node for highlighted content such as
 * informational messages, warnings, errors, and success notices.
 *
 * Contributes:
 * - 'callout' node
 * - 'toggleCallout' command
 */
import { defineExtension } from '../../core/extensions/define-extension';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { NodeContent } from '../../core/schema/types/content-expression';
import type { Command } from '../../core/commands/types';
import {
    DOMOutputDescriptor,
    ExtensionDefinition,
    ExtensionDOMSpecs,
    ExtensionOptions,
    ExtensionScope,
    NodeViewConstructor,
    NodeViewDescriptor,
    InputRuleDefinition
} from '../../core/extensions/types';
import { createWrappingRule } from '../inputrules/wrap-input-rule';

import { toggleCalloutCommand } from './commands/toggle-callout';
import { getSvgIcon } from '../../core/utils/common';

/**
 * The six predefined Callout variants provided by the built-in
 * extension.
 *
 * This union represents only the variants the built-in Callout knows
 * how to render. The `variant` attribute on the callout node itself
 * remains a plain `string` at the schema level — a customer who
 * extends the Callout extension can store a custom variant name there
 * and render it through their own `nodeViews()` implementation.
 */
export type CalloutVariant =
    | 'info'
    | 'warning'
    | 'note'
    | 'success'
    | 'error'
    | 'tip';

/**
 * The built-in fallback variant used when no valid default is configured.
 *
 * @hidden
 */
export const CALLOUT_FALLBACK_VARIANT: CalloutVariant = 'info';

/**
 * Resolves the effective default callout variant for a configured option value.
 *
 * Single source of truth for the variant used by newly created callouts. Every
 * creation path (schema default, `domSpecs`, `nodeViews`, input rules, and the
 * `toggleCallout` command) resolves through this function. A configured value
 * is applied only when it is a {@link CalloutVariant}; a missing or unsupported
 * configuration falls back to the built-in `info` variant.
 *
 * @param {string | undefined} configured - The `defaultVariant` option value (may be missing).
 * @returns {CalloutVariant} The validated default variant (`info` when missing or unsupported).
 *
 * @hidden
 */
export function resolveDefaultVariant(configured?: string): CalloutVariant {
    switch (configured) {
    case 'info':
    case 'warning':
    case 'note':
    case 'success':
    case 'error':
    case 'tip':
        return configured;
    default:
        return CALLOUT_FALLBACK_VARIANT;
    }
}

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
function resolveVariant(variant: unknown, defaultVariant: string): string {
    return typeof variant === 'string' ? variant : defaultVariant;
}

export interface CalloutExtensionOptions {
    /**
     * HTML attributes applied to the outer callout element.
     */
    readonly htmlAttributes?: Readonly<Record<string, string>>;

    /**
     * Default variant used when no variant is specified.
     */
    readonly defaultVariant?: string;
}

/**
 * Callout built-in extension.
 */
export const calloutExtension: ExtensionDefinition<CalloutExtensionOptions> = defineExtension({
    /**
     * Unique extension identifier.
     */
    name: 'callout',

    /**
     * Tier 3 — recursive container (content: block+). Must be registered after
     * Tier 1 primary fillers to prevent `fillBefore` infinite recursion.
     */
    priority: 10,

    /**
     * Defines configurable options for the callout extension.
     *
     * @returns {CalloutExtensionOptions} Default option values.
     */
    defineOptions(): CalloutExtensionOptions {
        return {
            htmlAttributes: {},
            defaultVariant: CALLOUT_FALLBACK_VARIANT
        };
    },

    /**
     * Registers the callout node type
     *
     * @param {CalloutExtensionOptions} this - Extension scope carrying configured options.
     * @returns {NodeDefinition[]} Array containing the callout node definitions.
     */
    nodes(this: ExtensionScope<CalloutExtensionOptions>): NodeDefinition[] {
        const calloutNode: NodeDefinition = {
            name: 'callout',
            group: 'block',
            content: NodeContent.block().oneOrMore(),
            attrs: [
                {
                    name: 'variant',
                    type: 'string',
                    default: resolveDefaultVariant(this.options?.defaultVariant)
                } as AttributeDefinition
            ]
        };

        return [calloutNode];
    },

    /**
     * Registers the callout commands:
     *
     * @param {CalloutExtensionOptions} this - Extension scope carrying configured options.
     * @returns {Command[]} Array of callout commands.
     */
    commands(this: ExtensionScope<CalloutExtensionOptions>): Command[] {
        return [
            toggleCalloutCommand(this.options)
        ];
    },

    /**
     * Fallback DOM spec for `callout` — required by PMSchemaAdapter for
     * schema registration and HTML serialization. NodeView overrides rendering
     * at runtime inside the editor view.
     *
     * @param {ExtensionScope<CalloutExtensionOptions>} this - Extension scope carrying configured options.
     * @returns {ExtensionDOMSpecs} Minimal DOM spec for schema registration.
     */
    domSpecs(this: ExtensionScope<CalloutExtensionOptions>): ExtensionDOMSpecs {
        const extraAttrs: Readonly<Record<string, string>> = this.options?.htmlAttributes ?? {};
        const defaultVariant: string = resolveDefaultVariant(this.options?.defaultVariant);
        return {
            nodes: {
                callout: {
                    toDOM: (attrs: Record<string, unknown>): DOMOutputDescriptor => {
                        const variant: string = resolveVariant(attrs['variant'], defaultVariant);
                        return ['div', { ...extraAttrs, 'data-type': 'callout', 'data-variant': variant }, 0];
                    },
                    parseDOM: [
                        {
                            tag: 'div[data-type="callout"]',
                            getAttrs: (dom: Node): Record<string, unknown> => ({
                                variant: (dom as HTMLElement).getAttribute('data-variant') || defaultVariant
                            })
                        }
                    ]
                }
            }
        };
    },

    /**
     * Provides a NodeView for `callout`
     *
     * `update(attrs)` syncs `data-variant` and the button icon whenever the
     * variant changes (e.g. via a command or undo/redo).
     *
     * @param {ExtensionScope<CalloutExtensionOptions>} this - Extension scope.
     * @returns {Record<string, NodeViewConstructor>} NodeView constructors keyed by node name.
     */
    nodeViews(this: ExtensionScope<CalloutExtensionOptions>): Record<string, NodeViewConstructor> {
        const defaultVariant: string = resolveDefaultVariant(this.options?.defaultVariant);
        return {
            callout: (attrs: Record<string, unknown>): NodeViewDescriptor => {
                const variant: string = resolveVariant(attrs['variant'], defaultVariant);
                // Outer wrapper
                const outer: HTMLElement = document.createElement('div');
                outer.setAttribute('data-type', 'callout');
                outer.setAttribute('data-variant', variant);

                // Icon button — outside contentDOM, not editable text.
                // The icon is rendered from a predefined library SVG
                const iconBtn: HTMLElement = document.createElement('div');
                iconBtn.setAttribute('contenteditable', 'false');
                iconBtn.className = 'e-callout-icon';
                iconBtn.innerHTML = getSvgIcon(variant);

                // contentDOM — holds all PM block content
                const contentDiv: HTMLElement = document.createElement('div');
                contentDiv.className = 'e-callout-content';

                outer.appendChild(iconBtn);
                outer.appendChild(contentDiv);
                return {
                    dom: outer,
                    contentDOM: contentDiv,
                    update: (updatedAttrs: Record<string, unknown>): boolean => {
                        const newVariant: string = resolveVariant(updatedAttrs['variant'], defaultVariant);
                        outer.setAttribute('data-variant', newVariant);
                        iconBtn.className = 'e-callout-icon';
                        iconBtn.innerHTML = getSvgIcon(newVariant);
                        return true;
                    }
                };
            }
        };
    },

    /**
     * Contributes input rules.
     *
     * @param {ExtensionScope<CalloutExtensionOptions>} this - Extension scope carrying configured options.
     * @returns {InputRuleDefinition[]} Wrapping input rules for the callout block.
     */
    inputRules(this: ExtensionScope<CalloutExtensionOptions>): readonly InputRuleDefinition[] {
        const defaultVariant: string = resolveDefaultVariant(this.options?.defaultVariant);
        return [
            createWrappingRule({
                id: 'callout:exclaim',
                pattern: /^!!! $/,
                target: 'callout',
                attributeProvider: () => ({
                    variant: defaultVariant
                })
            }),
            createWrappingRule({
                id: 'callout:colon',
                pattern: /^::: $/,
                target: 'callout',
                attributeProvider: {
                    variant: 'note'
                }
            })
        ];
    },

    /**
     * Registers keyboard shortcuts for Callout operations.
     *
     * @returns {Object} Keyboard shortcut entry for Mod-Shift-c.
     */
    keyboardShortcuts(): Record<string, () => boolean> {
        return {
            'Mod-Shift-c': () => this.editor.commands.toggleCallout()
        };
    }
});

export default calloutExtension;
