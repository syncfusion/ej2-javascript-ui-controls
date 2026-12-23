/**
 * Alignment extension.
 *
 * `alignmentExtension` is the unbound headless text-align definition used by apps
 * and `extend`. `createAlignmentExtension` binds the RTE alignment plugin to one editor.
 */

import { ExtensionDefinition, textAlignExtension } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { Alignment } from './plugin/alignment';

/**
 * Binds alignment to one editor. When the inline-code binding uses Ctrl+E, the
 * headless center-align shortcut is disabled so inline code wins.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound alignment extension.
 */
function createAlignmentExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, textAlignExtension, {
        keyboardShortcuts(): Record<string, () => boolean> {
            const inlineBinding: string | undefined = KeyBindingRegistry.getResolvedKeyBinding(editor, 'inlinecode');
            const inlineShortcut: string | undefined = inlineBinding
                ? KeyBindingRegistry.toHeadlessShortcut(inlineBinding)
                : undefined;
            const alignShortcut: string = KeyBindingRegistry.toHeadlessShortcut('ctrl+e');
            if (inlineShortcut !== alignShortcut) {
                return {};
            }
            // The editor keymap reads 'Mod-e' and the inline-code key 'Ctrl-e' as the
            // same key, and keeps only one of them. Route 'Mod-e' to the inline-code
            // handler so Ctrl+E applies inline code instead of doing nothing.
            const inlineHandler: (event?: KeyboardEvent) => void =
                KeyBindingRegistry.getKeyboardShortcutMap(editor, 'inlinecode')[inlineShortcut as string];
            return { 'Mod-e': inlineHandler as unknown as () => boolean };
        }
    }, (editor: RichTextEditorUI): void => {
        new Alignment(editor.baseEditorCore);
    });
}

/**
 * Alignment extension. Pass it in `extensions` to load text alignment.
 */
export const alignmentExtension: EditorExtensionDefinition = defineExtensionExport(textAlignExtension, createAlignmentExtension);
