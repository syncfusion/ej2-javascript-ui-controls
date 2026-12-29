/**
 * Bold extension.
 *
 * `boldExtension` is the unbound headless definition used by apps and `extend`.
 * `createBoldExtension` binds the bold shortcut and the RTE bold plugin to one editor.
 */

import { ExtensionDefinition, boldExtension as headlessBold } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { BoldPlugin } from './plugin/inline-formats';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';

/**
 * Binds bold to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound bold extension.
 */
function createBoldExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headlessBold, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'bold'))
    }, (editor: RichTextEditorUI): void => {
        new BoldPlugin(editor.baseEditorCore);
    });
}

/**
 * Bold extension. Pass it in `extensions` to load bold only.
 */
export const boldExtension: EditorExtensionDefinition = defineExtensionExport(headlessBold, createBoldExtension);
