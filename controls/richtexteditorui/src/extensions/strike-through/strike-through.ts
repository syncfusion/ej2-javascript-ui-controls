/**
 * Strikethrough extension.
 *
 * `strikeThroughExtension` is the unbound headless definition used by apps and `extend`.
 * `createStrikeThroughExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, strikethroughExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Strikethrough to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createStrikeThroughExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'strikethrough'))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            strikethrough: (core: IEditorCoreOptions): void => {
                core.editor.commands.toggleStrikethrough();
            }
        });
    });
}

/**
 * Strikethrough extension. Pass it in `extensions` to load Strikethrough only.
 */
export const strikeThroughExtension: EditorExtensionDefinition = defineExtensionExport(headless, createStrikeThroughExtension);
