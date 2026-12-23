/**
 * Background color extension.
 *
 * `backgroundColorExtension` is the unbound headless definition used by apps and `extend`.
 * `createBackgroundColorExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, backgroundColorExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { ColorCommand } from '../../controller/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Background color to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createBackgroundColorExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            backgroundColor: (core: IEditorCoreOptions, args: Object): void => {
                if ((args as ColorCommand).color === '') {
                    core.editor.commands.unsetHighlight();
                } else {
                    core.editor.commands.setHighlight({ color: (args as ColorCommand).color });
                }
            }
        });
    });
}

/**
 * Background color extension. Pass it in `extensions` to load Background color only.
 */
export const backgroundColorExtension: EditorExtensionDefinition = defineExtensionExport(headless, createBackgroundColorExtension);
