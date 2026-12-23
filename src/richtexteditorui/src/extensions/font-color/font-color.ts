/**
 * Font color extension.
 *
 * `fontColorExtension` is the unbound headless definition used by apps and `extend`.
 * `createFontColorExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, fontColorExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { ColorCommand } from '../../controller/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Font color to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createFontColorExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            fontColor: (core: IEditorCoreOptions, args: Object): void => {
                if ((args as ColorCommand).color === '') {
                    core.editor.commands.unsetColor();
                } else {
                    core.editor.commands.setColor({ color: (args as ColorCommand).color });
                }
            }
        });
    });
}

/**
 * Font color extension. Pass it in `extensions` to load Font color only.
 */
export const fontColorExtension: EditorExtensionDefinition = defineExtensionExport(headless, createFontColorExtension);
