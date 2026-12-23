/**
 * Italic extension.
 *
 * `italicExtension` is the unbound headless definition used by apps and `extend`.
 * `createItalicExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, italicExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Italic to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createItalicExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'italic'))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            italic: (core: IEditorCoreOptions): void => {
                core.editor.commands.toggleItalic();
            }
        });
    });
}

/**
 * Italic extension. Pass it in `extensions` to load Italic only.
 */
export const italicExtension: EditorExtensionDefinition = defineExtensionExport(headless, createItalicExtension);
