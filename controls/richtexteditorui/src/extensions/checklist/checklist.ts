/**
 * Checklist extension.
 *
 * Adds the headless task-list schema and binds the `checklist` key binding to the editor.
 * The Checklist action itself is routed by the list plugin, so load `listExtension` with this extension.
 */

import { ExtensionDefinition, taskListExtension } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';

/**
 * Binds the checklist shortcut to one editor. Checklist has no RTE plugin of its own.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut.
 * @returns {ExtensionDefinition<Object>} Bound checklist extension.
 */
function createChecklistExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, taskListExtension, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'checklist'))
    });
}

/**
 * Checklist extension. Pass it in `extensions` together with `listExtension`.
 */
export const checklistExtension: EditorExtensionDefinition = defineExtensionExport(taskListExtension, createChecklistExtension);
