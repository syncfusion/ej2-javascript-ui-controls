/**
 * Font size extension.
 *
 * `fontSizeExtension` is the unbound headless definition used by apps and `extend`.
 * `createFontSizeExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, fontSizeExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { FontSizeCommand } from '../../controller/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Font size to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createFontSizeExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            setFontSize: (core: IEditorCoreOptions, args: Object): void => {
                const size: string = (args as FontSizeCommand).size as string;
                if (!size || size === 'Default') {
                    core.editor.commands.unsetFontSize();
                } else {
                    core.editor.commands.setFontSize({ size: size });
                }
            }
        });
    });
}

/**
 * Font size extension. Pass it in `extensions` to load Font size only.
 */
export const fontSizeExtension: EditorExtensionDefinition = defineExtensionExport(headless, createFontSizeExtension);
