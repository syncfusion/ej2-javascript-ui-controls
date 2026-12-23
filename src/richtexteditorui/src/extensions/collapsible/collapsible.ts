/**
 * Collapsible extension.
 *
 * `collapsibleExtension` is the unbound headless definition used by apps and `extend`.
 * `createCollapsibleExtension` binds the RTE block plugin to one editor.
 */

import { ExtensionDefinition, collapsibleExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { IEditorCoreOptions } from '../../core/base/interface';
import { ToggleCollapsiblePayload } from '@syncfusion/ej2-headless-editor/src/extensions/collapsible';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { CommandPlugin } from '../command-plugin';
import { blockExecution } from '../../core/constants';

/**
 * Binds Collapsible to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createCollapsibleExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {}, (editor: RichTextEditorUI): void => {
        new CommandPlugin(editor.baseEditorCore, blockExecution, {
            collapsible: (core: IEditorCoreOptions, args: Object): void => {
                core.editor.commands.toggleCollapsible(args as ToggleCollapsiblePayload);
            }
        }, true);
    });
}

/**
 * Collapsible extension. Pass it in `extensions` to load it.
 */
export const collapsibleExtension: EditorExtensionDefinition = defineExtensionExport(headless, createCollapsibleExtension);
