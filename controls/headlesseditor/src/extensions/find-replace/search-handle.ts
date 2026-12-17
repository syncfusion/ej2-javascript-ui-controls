/**
 * Per-editor search handle.
 *
 * The plugin is created by the extension and installed through `plugins()`.
 * Commands look the handle up here. The editor class does not store it.
 */

import type { HeadlessEditor } from '../../headless-editor/headless-editor';
import type { SearchPluginHandle } from './plugins/search-plugin';

const handles: WeakMap<HeadlessEditor, SearchPluginHandle> = new WeakMap<HeadlessEditor, SearchPluginHandle>();

/**
 * Remembers the handle created for one editor.
 *
 * @param {HeadlessEditor} editor - Editor that owns the plugin.
 * @param {SearchPluginHandle} handle - Handle returned by `createSearchPlugin`.
 * @returns {void}
 *
 * @hidden
 */
export function registerSearchHandle(editor: HeadlessEditor, handle: SearchPluginHandle): void {
    handles.set(editor, handle);
}

/**
 * Returns the handle installed for this editor.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @returns {SearchPluginHandle | undefined} Handle, or undefined when the extension is not active.
 *
 * @hidden
 */
export function readSearchHandle(editor: HeadlessEditor): SearchPluginHandle | undefined {
    return handles.get(editor);
}

/**
 * Drops the handle when the editor is destroyed.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @returns {void}
 */
export function clearSearchHandle(editor: HeadlessEditor): void {
    handles.delete(editor);
}
