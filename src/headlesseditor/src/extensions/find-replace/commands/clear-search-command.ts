/**
 * Clear search command.
 *
 * Removes highlights and resets the stored query.
 */

import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import { EditorEvent } from '../../../core/events/editor-event';
import { FindClearEventArgs, FindReplaceStorage, SearchResult, FIND_CLEAR, emptySearchResult } from '../types';
import { clearSearchSession, commitSearchTransaction, readSearchSession, SearchSession } from './search-session';
import { readSearchHandle } from '../search-handle';
import type { SearchPluginHandle } from '../plugins/search-plugin';

/**
 * Removes search highlights and resets the stored query.
 *
 * @param {HeadlessEditor} editor - Editor that owns the search.
 * @returns {SearchResult} An empty result.
 */
export function clearSearch(editor: HeadlessEditor): SearchResult {
    const session: SearchSession | undefined = readSearchSession(editor);
    const clearedText: string = session?.searchText ?? '';
    const handle: SearchPluginHandle | undefined = readSearchHandle(editor);
    const pluginText: string = handle ? handle.snapshot(editor.integration.getState()).searchText : '';
    if (handle && (session || pluginText)) {
        commitSearchTransaction(editor, handle.clear(editor.integration.getState()));
    }
    clearSearchSession(editor);
    const storage: FindReplaceStorage | undefined = editor.storage.findReplace as FindReplaceStorage | undefined;
    if (storage) {
        storage.searchTerm = '';
        storage.results = [];
        storage.currentIndex = null;
        storage.valid = true;
        storage.error = undefined;
    }
    const event: EditorEvent<FindClearEventArgs> = {
        type: FIND_CLEAR,
        payload: { searchText: clearedText }
    };
    editor.eventBus.publish(event);
    return emptySearchResult();
}
