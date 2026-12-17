import { defineExtension } from '../../core/extensions/define-extension';
import { ExtensionDefinition } from '../../core/extensions/types';
import { clearFormattingCommand } from './commands/clear-formatting';
import type { Command } from '../../core/commands/types';

/**
 * Clear Formatting extension.
 *
 * Provides a `clearFormatting` command to remove formatting from the current selection.
 * Marks are cleared by default, and nodes are cleared when `clearNodes` is enabled.
 *
 * Features:
 * - `clearFormatting` command
 * - Ctrl/Cmd + \ keyboard shortcut
 * - No schema or DOM rendering
 *
 * @type {ExtensionDefinition}
 *
 * @example
 * ```typescript
 * // Create editor with clear formatting extension
 * const editor = HeadlessEditor.create({
 *   extensions: [basicExtensions, clearFormattingExtension]
 * });
 *
 * // Apply mixed formatting to text
 * editor.commands.toggleBold();
 * editor.commands.toggleHeading(2);
 *
 * editor.commands.clearFormatting(); // Clear marks
 * editor.commands.clearFormatting({ clearNodes: true }); // Clear marks and nodes
 * editor.commands.clearFormatting({ clearMarks: false, clearNodes: true }); // Clear nodes only
 * // Press Ctrl/Cmd + \ for keyboard access
 * ```
 *
 * @see clearFormattingCommand for direct command usage
 */
export const clearFormattingExtension: ExtensionDefinition = defineExtension({
    /**
     * Unique extension identifier used to register and reference this extension.
     *
     * @type {string}
     */
    name: 'clearFormatting',

    /**
     * Contributes the `clearFormatting` command.
     *
     * @returns {Command[]} Array containing the `clearFormatting` command.
     */
    commands(): Command[] {
        return [clearFormattingCommand];
    },

    /**
     * Registers keyboard shortcuts for clearing formatting.
     *
     * Maps Ctrl/Cmd + \\ to the clearFormatting command, allowing users to quickly
     * remove all formatting with a standard keyboard shortcut.
     *
     * @returns {Object} Keyboard shortcut mapping.
     */
    keyboardShortcuts(): Record<string, () => boolean> {
        return {
            'Mod-\\': () => this.editor.commands.clearFormatting()
        };
    }
});

export default clearFormattingExtension;
