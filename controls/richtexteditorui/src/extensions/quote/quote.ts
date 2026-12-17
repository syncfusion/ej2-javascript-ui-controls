/**
 * Quote extension.
 *
 * `quoteExtension` is the unbound headless definition used by apps and `extend`.
 * `createQuoteExtension` binds the RTE block plugin to one editor.
 */

import { ExtensionDefinition, blockquoteExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { BlockCommandPlugin } from '../formats/plugin/block-formats';

/**
 * Binds Quote to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createQuoteExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {}, (editor: RichTextEditorUI): void => {
        new BlockCommandPlugin(editor.baseEditorCore, {
            blockQuote: (core: IEditorCoreOptions): void => {
                core.editor.commands.toggleBlockQuote();
            }
        });
    });
}

/**
 * Quote extension. Pass it in `extensions` to load it.
 */
export const quoteExtension: EditorExtensionDefinition = defineExtensionExport(headless, createQuoteExtension);
