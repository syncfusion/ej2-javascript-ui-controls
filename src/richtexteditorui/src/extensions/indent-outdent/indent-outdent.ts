/**
 * Indent and outdent extension.
 *
 * `indentOutdentExtension` is the unbound headless definition used by apps and `extend`.
 * `createIndentOutdentExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, indentOutdentExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Indent and outdent to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createIndentOutdentExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'indents', 'outdents'))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            indent: (core: IEditorCoreOptions): void => {
                core.editor.commands.indent();
            },
            outdent: (core: IEditorCoreOptions): void => {
                core.editor.commands.outdent();
            }
        });
    });
}

/**
 * Indent and outdent extension. Pass it in `extensions` to load Indent and outdent only.
 */
export const indentOutdentExtension: EditorExtensionDefinition = defineExtensionExport(headless, createIndentOutdentExtension);
