/**
 * Superscript extension.
 *
 * `superscriptExtension` is the unbound headless definition used by apps and `extend`.
 * `createSuperscriptExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, superscriptExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Superscript to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createSuperscriptExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'superscript'))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            superscript: (core: IEditorCoreOptions): void => {
                core.editor.commands.toggleSuperscript();
            }
        });
    });
}

/**
 * Superscript extension. Pass it in `extensions` to load Superscript only.
 */
export const superscriptExtension: EditorExtensionDefinition = defineExtensionExport(headless, createSuperscriptExtension);
