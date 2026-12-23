import type { Command } from '../../core/commands/types';
import { defineExtension } from '../../core/extensions/define-extension';
import type { ExtensionDefinition, ExtensionScope } from '../../core/extensions/types';
import type { HeadlessEditor } from '../../headless-editor/headless-editor';
import { clearCopiedFormatCommand, copyFormatCommand, pasteFormatCommand, stopFormatPainterCommand } from './commands';
import { DEFAULT_EXCLUDED_MARKS } from './helpers/filter';
import { registerFormatPainterOptions, unregisterFormatPainterOptions } from './helpers/options-registry';
import { createFormatPainterPointerPlugin } from './plugins/pointer-plugin';
import { FormatPainterOptions, FormatPainterStorage } from './types';

/**
 * Headless Format Painter extension.
 *
 * Copies inline and block formatting into editor-local storage and exposes
 * commands for applying or clearing that storage. It adds no schema nodes or
 * marks; its only plugin reflects the painter mode on the mounted editor root
 * and, when enabled, pastes after a pointer selection.
 */
export const formatPainterExtension: ExtensionDefinition<FormatPainterOptions, FormatPainterStorage> =
    defineExtension<FormatPainterOptions, FormatPainterStorage>({
        name: 'formatPainter',

        defineOptions(): FormatPainterOptions {
            return {
                exclude: { marks: DEFAULT_EXCLUDED_MARKS.slice() },
                shortcuts: { copy: 'Mod-Alt-c', paste: 'Mod-Alt-v' },
                escape: 'stop',
                autoApplyOn: 'none',
                activeAttribute: 'data-format-painter'
            };
        },

        addStorage(): FormatPainterStorage {
            return { mode: 'idle', copied: null };
        },

        commands(): Command[] {
            return [copyFormatCommand, pasteFormatCommand, stopFormatPainterCommand, clearCopiedFormatCommand];
        },

        keyboardShortcuts(this: ExtensionScope<FormatPainterOptions>): Record<string, () => boolean> {
            const options: FormatPainterOptions = this.options as FormatPainterOptions;
            const shortcuts: Record<string, () => boolean> = {};
            const copyKey: string | false | undefined = options.shortcuts?.copy;
            const pasteKey: string | false | undefined = options.shortcuts?.paste;
            if (copyKey) {
                shortcuts[copyKey as string] = (): boolean => this.editor.commands.copyFormat({ mode: 'none' });
            }
            if (pasteKey) {
                shortcuts[pasteKey as string] = (): boolean => this.editor.commands.pasteFormat();
            }
            if (options.escape !== 'none') {
                shortcuts['Escape'] = (): boolean => {
                    const storage: FormatPainterStorage = this.editor.storage.formatPainter as FormatPainterStorage;
                    if (storage.mode === 'idle') {
                        return false;
                    }
                    return options.escape === 'clear'
                        ? this.editor.commands.clearCopiedFormat()
                        : this.editor.commands.stopFormatPainter();
                };
            }
            return shortcuts;
        },

        plugins(this: ExtensionScope<FormatPainterOptions>): readonly unknown[] {
            return [createFormatPainterPointerPlugin(this.editor as HeadlessEditor, this.options as FormatPainterOptions)];
        },

        onReady(this: ExtensionScope<FormatPainterOptions, FormatPainterStorage>): void {
            registerFormatPainterOptions(this.editor as HeadlessEditor, this.options as FormatPainterOptions);
        },

        onDestroy(this: ExtensionScope<FormatPainterOptions, FormatPainterStorage>): void {
            unregisterFormatPainterOptions(this.editor as HeadlessEditor);
            const storage: FormatPainterStorage = this.storage as FormatPainterStorage;
            storage.mode = 'idle';
            storage.copied = null;
        }
    });

export default formatPainterExtension;
