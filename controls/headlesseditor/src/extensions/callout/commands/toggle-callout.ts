/**
 * Public facade: toggle callout block on selection.
 * Delegates to toggleBlockStructure with blockType='callout'.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { toggleBlockStructureCommand } from '../../../core/commands/builtins/structure/toggle-block-structure';
import { CalloutExtensionOptions, resolveDefaultVariant } from '../callout';

export interface ToggleCalloutPayload {
    variant?: string;
}

/**
 * Builds the `toggleCallout` command bound to the extension's configured
 * options. Newly created callouts use the payload variant when provided and
 * otherwise fall back to the configured `defaultVariant` (validated, with
 * the built-in `info` fallback).
 *
 * @param {CalloutExtensionOptions} options - Configured callout extension options.
 * @returns {PMCommandInternal<ToggleCalloutPayload>} The bound toggle command.
 */
export function toggleCalloutCommand(
    options?: CalloutExtensionOptions
): PMCommandInternal<ToggleCalloutPayload> {
    const defaultVariant: string = resolveDefaultVariant(options?.defaultVariant);
    return {
        name: 'toggleCallout',
        meta: { label: 'Callout', category: 'structure' },

        canExecute(ctx: PMCommandContext, payload: ToggleCalloutPayload): boolean {
            return toggleBlockStructureCommand.canExecute?.(ctx, {
                blockType: 'callout',
                attrs: { variant: payload?.variant ?? defaultVariant }
            }) ?? false;
        },

        execute(ctx: PMCommandContext, payload: ToggleCalloutPayload): void {
            toggleBlockStructureCommand.execute(ctx, {
                blockType: 'callout',
                attrs: { variant: payload?.variant ?? defaultVariant }
            });
        }
    };
}
