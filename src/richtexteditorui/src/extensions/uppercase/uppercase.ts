/**
 * Upper case extension.
 *
 * `toUpperCaseExtension` is the unbound headless definition used by apps and `extend`.
 * `createUppercaseExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, toUpperCaseExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Upper case to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createUppercaseExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'uppercase'))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            uppercase: (core: IEditorCoreOptions): void => {
                core.editor.commands.toUpperCase();
            }
        });
    });
}

/**
 * Upper case extension. Pass it in `extensions` to load Upper case only.
 */
export const toUpperCaseExtension: EditorExtensionDefinition = defineExtensionExport(headless, createUppercaseExtension);
