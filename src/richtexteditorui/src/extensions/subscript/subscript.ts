/**
 * Subscript extension.
 *
 * `subscriptExtension` is the unbound headless definition used by apps and `extend`.
 * `createSubscriptExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, subscriptExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Subscript to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createSubscriptExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'subscript'))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            subscript: (core: IEditorCoreOptions): void => {
                core.editor.commands.toggleSubscript();
            }
        });
    });
}

/**
 * Subscript extension. Pass it in `extensions` to load Subscript only.
 */
export const subscriptExtension: EditorExtensionDefinition = defineExtensionExport(headless, createSubscriptExtension);
