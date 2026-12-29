/**
 * Callout extension.
 *
 * `calloutExtension` is the unbound headless definition used by apps and `extend`.
 * `createCalloutExtension` binds the RTE block plugin to one editor.
 */

import { ExtensionDefinition, calloutExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { IEditorCoreOptions } from '../../core/base/interface';
import { CalloutCommand } from '../../controller/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { BlockCommandPlugin } from '../formats/plugin/block-formats';

/**
 * Binds Callout to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createCalloutExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {}, (editor: RichTextEditorUI): void => {
        new BlockCommandPlugin(editor.baseEditorCore, {
            callout: (core: IEditorCoreOptions, args: Object): void => {
                core.editor.commands.toggleCallout({
                    variant: typeof args === 'string' ? args : (args as CalloutCommand).callout
                });
            }
        });
    });
}

/**
 * Callout extension. Pass it in `extensions` to load it.
 */
export const calloutExtension: EditorExtensionDefinition = defineExtensionExport(headless, createCalloutExtension);
