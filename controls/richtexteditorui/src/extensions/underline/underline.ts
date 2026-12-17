/**
 * Underline extension.
 *
 * `underlineExtension` is the unbound headless definition used by apps and `extend`.
 * `createUnderlineExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, underlineExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Underline to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createUnderlineExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'underline'))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            underline: (core: IEditorCoreOptions): void => {
                core.editor.commands.toggleUnderline();
            }
        });
    });
}

/**
 * Underline extension. Pass it in `extensions` to load Underline only.
 */
export const underlineExtension: EditorExtensionDefinition = defineExtensionExport(headless, createUnderlineExtension);
