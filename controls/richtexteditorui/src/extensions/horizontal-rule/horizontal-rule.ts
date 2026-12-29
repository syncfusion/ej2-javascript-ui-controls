/**
 * Horizontal rule extension.
 *
 * `horizontalRuleExtension` is the unbound headless definition used by apps and `extend`.
 * `createHorizontalRuleExtension` binds the RTE block plugin to one editor.
 */

import { ExtensionDefinition, horizontalRuleExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { BlockCommandPlugin } from '../formats/plugin/block-formats';

/**
 * Binds Horizontal rule to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createHorizontalRuleExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {}, (editor: RichTextEditorUI): void => {
        new BlockCommandPlugin(editor.baseEditorCore, {
            horizontalRule: (core: IEditorCoreOptions): void => {
                core.editor.commands.setHorizontalRule();
            }
        });
    });
}

/**
 * Horizontal rule extension. Pass it in `extensions` to load it.
 */
export const horizontalRuleExtension: EditorExtensionDefinition = defineExtensionExport(headless, createHorizontalRuleExtension);
