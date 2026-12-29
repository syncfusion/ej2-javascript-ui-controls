/**
 * List extension (numbered and bulleted lists).
 *
 * `listExtension` is the unbound headless definition used by apps and `extend`.
 * `createListExtension` binds list shortcuts and the RTE list plugin to one editor.
 * Checklist needs `checklistExtension` as well.
 */

import { ExtensionDefinition, listExtension as headlessList } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { ListFormats } from './plugin/list-formats';

/**
 * Binds lists to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcuts and plugin.
 * @returns {ExtensionDefinition<Object>} Bound list extension.
 */
function createListExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headlessList, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'ordered-list', 'unordered-list'))
    }, (editor: RichTextEditorUI): void => {
        new ListFormats(editor.baseEditorCore);
    });
}

/**
 * List extension. Pass it in `extensions` to load lists.
 */
export const listExtension: EditorExtensionDefinition = defineExtensionExport(headlessList, createListExtension);
