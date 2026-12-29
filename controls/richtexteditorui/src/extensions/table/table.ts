/**
 * Table extension.
 *
 * `tableExtension` is the unbound headless definition used by apps and `extend`.
 * `createTableExtension` binds the table shortcut, the table popup module, and the
 * RTE table plugin to one editor. This file is the only importer of both.
 */

import { ExtensionDefinition, tableExtension as headlessTable } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { TableModule } from './table-module';
import { Table } from './plugin/table';

/**
 * Binds table to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut, popup, and plugin.
 * @returns {ExtensionDefinition<Object>} Bound table extension.
 */
function createTableExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headlessTable, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'table')),
        // tableSettings.resize turns the column resize handles on or off.
        defineOptions(): { resize: boolean; freezeRowMode: string; showRowNumbers: boolean; htmlAttributes: Object } {
            const freezeRowMode: string = editor.tableSettings && editor.tableSettings.freezeRowMode === 'none' ? 'none' : 'pushOff';
            const resize: boolean = !(editor.tableSettings && editor.tableSettings.resize === false);
            return {
                resize: resize,
                freezeRowMode: freezeRowMode,
                showRowNumbers: editor.tableSettings && editor.tableSettings.showRowNumbers === true,
                htmlAttributes: {}
            };
        }
    }, (editor: RichTextEditorUI): void => {
        editor.tableModule = new TableModule(editor, editor.localeObj);
        new Table(editor.baseEditorCore);
    });
}

/**
 * Table extension. Pass it in `extensions` to load tables.
 */
export const tableExtension: EditorExtensionDefinition = defineExtensionExport(headlessTable, createTableExtension);
