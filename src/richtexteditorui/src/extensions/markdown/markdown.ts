/**
 * Markdown extension.
 *
 * Adds Markdown support to the editor. With it loaded, `valueFormat` accepts
 * `'markdown'` and `getMarkdown()` returns the content as a Markdown string.
 *
 * Load it with the `extensions` property:
 *
 * ```ts
 * const editor = new RichTextEditorUI({ extensions: [markdownExtension] });
 * ```
 *
 * It is also part of `standardExtension`.
 */

import { ExtensionDefinition, markdownExtension as headless } from '@syncfusion/ej2-headless-editor';
import { EditorExtensionDefinition, defineExtensionExport } from '../define';

/**
 * Binds Markdown support to one editor.
 *
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createMarkdownExtension(): ExtensionDefinition<Object> {
    return headless;
}

/**
 * Provides Markdown functionality in the editor. Add this extension to the
 * `extensions` collection to work with Markdown content.
 */
export const markdownExtension: EditorExtensionDefinition = defineExtensionExport(headless, createMarkdownExtension);
