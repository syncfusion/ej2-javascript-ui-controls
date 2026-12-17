/**
 * Font family extension.
 *
 * `fontFamilyExtension` is the unbound headless definition used by apps and `extend`.
 * `createFontFamilyExtension` binds the shortcut map and the RTE plugin to one editor.
 */

import { ExtensionDefinition, fontFamilyExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { FontFamilyCommand } from '../../controller/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

/**
 * Binds Font family to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createFontFamilyExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor))
    }, (editor: RichTextEditorUI): void => {
        new InlineCommandPlugin(editor.baseEditorCore, {
            setFontFamily: (core: IEditorCoreOptions, args: Object): void => {
                const family: string = (args as FontFamilyCommand).family as string;
                if (!family || family === 'Default') {
                    core.editor.commands.unsetFontFamily();
                } else {
                    core.editor.commands.setFontFamily({ family: family });
                }
            }
        });
    });
}

/**
 * Font family extension. Pass it in `extensions` to load Font family only.
 */
export const fontFamilyExtension: EditorExtensionDefinition = defineExtensionExport(headless, createFontFamilyExtension);
