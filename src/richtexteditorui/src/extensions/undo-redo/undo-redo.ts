/**
 * Undo and redo. Part of the always-on history infrastructure.
 */

import { ExtensionDefinition, undoRedoExtension } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { bindExtension, shortcutsOf } from '../define';
import { UndoRedoPlugin } from './plugin/undo-redo';

/**
 * Binds undo and redo to one editor, using `undoRedoSteps` and `undoRedoTimer`.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the history settings and plugin.
 * @returns {ExtensionDefinition<Object>} Bound undo/redo extension.
 * @hidden
 */
export function createUndoRedoExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    const configured: ExtensionDefinition<Object> = undoRedoExtension.configure({
        depth: editor.undoRedoSteps,
        newGroupDelay: editor.undoRedoTimer
    } as Object);
    return bindExtension(editor, configured, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'undo', 'redo'))
    }, (editor: RichTextEditorUI): void => {
        new UndoRedoPlugin(editor.baseEditorCore);
    });
}
