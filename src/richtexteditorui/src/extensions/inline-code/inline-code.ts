/**
 * Inline code extension.
 *
 * `inlineCodeExtension` is the unbound headless definition used by apps and `extend`.
 * `createInlineCodeExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, inlineCodeExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Inline code to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createInlineCodeExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        priority: 1000,
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'inlinecode'))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            inlineCode: (core: IEditorCoreOptions): void => {
                core.editor.commands.toggleCodeMark();
            }
        });
    });
}

/**
 * Inline code extension. Pass it in `extensions` to load Inline code only.
 */
export const inlineCodeExtension: EditorExtensionDefinition = defineExtensionExport(headless, createInlineCodeExtension);
