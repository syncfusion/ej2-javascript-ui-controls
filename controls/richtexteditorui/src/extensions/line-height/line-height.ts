/**
 * Line height extension.
 *
 * `lineHeightExtension` is the unbound headless definition used by apps and `extend`.
 * `createLineHeightExtension` binds the RTE line-height plugin to one editor.
 */

import { ExtensionDefinition, lineHeightExtension as headlessLineHeight } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { LineHeight as LineHeightPlugin } from './plugin/line-height';

/**
 * Binds line height to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the plugin.
 * @returns {ExtensionDefinition<Object>} Bound line-height extension.
 */
function createLineHeightExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headlessLineHeight, {}, (editor: RichTextEditorUI): void => {
        new LineHeightPlugin(editor.baseEditorCore);
    });
}

/**
 * Line height extension. Pass it in `extensions` to load line height.
 */
export const lineHeightExtension: EditorExtensionDefinition = defineExtensionExport(headlessLineHeight, createLineHeightExtension);
