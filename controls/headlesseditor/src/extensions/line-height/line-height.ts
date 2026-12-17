/**
 * Line Height Extension
 *
 * Provides block-level line-height formatting. The `lineHeight` node attribute
 * and DOM rendering live on the text-block extensions (`paragraph`, `heading`).
 * This extension contributes only the commands that write that attribute.
 */
import type { Command } from '../../core/commands/types';
import { defineExtension } from '../../core/extensions/define-extension';
import type { ExtensionDefinition } from '../../core/extensions/types';
import { setLineHeightCommand, unsetLineHeightCommand } from './commands/line-height';

/**
 * Configuration options for the line height extension.
 */
export interface LineHeightOptions {
    /**
     * Block node types that may receive a line-height attribute.
     *
     * @default ['paragraph', 'heading']
     */
    types?: string[];
}

/**
 * Line height extension for the Syncfusion Headless Editor.
 *
 * Sets or clears a positive unitless line-height multiplier on the selected text
 * block. Common presets include `1`, `1.15`, `1.5`, `2`, `2.5`, and `3`, while
 * other positive unitless values are also supported. Values with
 * units, keywords, or non-positive numbers are rejected.
 *
 * @example
 * ```typescript
 * editor.commands.setLineHeight({ lineHeight: '1.5' });
 * editor.commands.unsetLineHeight();
 * ```
 */
export const lineHeightExtension: ExtensionDefinition<LineHeightOptions> = defineExtension({
    /**
     * Unique extension identifier.
     */
    name: 'lineHeight',

    /**
     * Formatting tier — same band as text alignment.
     */
    priority: 50,

    /**
     * Default options for the lineHeight extension.
     *
     * @returns {LineHeightOptions} The default configuration.
     */
    defineOptions(): LineHeightOptions {
        return {
            types: ['paragraph', 'heading']
        };
    },

    /**
     * Registers commands for applying and removing block line height.
     *
     * @returns {Command[]} The commands provided by this extension.
     */
    commands(): Command[] {
        const eligibleTypes: readonly string[] = this.options?.types ?? [];
        return [
            setLineHeightCommand(eligibleTypes) as Command,
            unsetLineHeightCommand(eligibleTypes) as Command
        ];
    }
});

export default lineHeightExtension;
