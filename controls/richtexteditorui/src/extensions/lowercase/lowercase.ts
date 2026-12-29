/**
 * Lower case extension.
 *
 * `toLowerCaseExtension` is the unbound headless definition used by apps and `extend`.
 * `createLowercaseExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, toLowerCaseExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Lower case to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createLowercaseExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'lowercase'))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            lowercase: (core: IEditorCoreOptions): void => {
                core.editor.commands.toLowerCase();
            }
        });
    });
}

/**
 * Lower case extension. Pass it in `extensions` to load Lower case only.
 */
export const toLowerCaseExtension: EditorExtensionDefinition = defineExtensionExport(headless, createLowercaseExtension);
