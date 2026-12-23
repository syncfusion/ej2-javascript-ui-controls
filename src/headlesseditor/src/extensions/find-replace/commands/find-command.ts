/**
 * Find command.
 *
 * Searches the document, highlights every match, and selects the first one.
 */

import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import { EditorEvent } from '../../../core/events/editor-event';
import {
    FindOptions,
    FindStartEventArgs,
    SearchResult,
    FIND_START
} from '../types';
import { clearSearch } from './clear-search-command';
import { commitSearchTransaction, emitSearchUpdate, readSearchResult, readSelectionScope } from './search-session';
import { readSearchHandle } from '../search-handle';
import type { SearchPluginHandle } from '../plugins/search-plugin';

/**
 * Searches the document and highlights every match.
 * An empty term clears the search. An invalid regular expression returns
 * `{ valid: false }` and does not throw.
 *
 * @param {HeadlessEditor} editor - Editor that owns the document.
 * @param {string} text - Term to find.
 * @param {FindOptions} [options] - Match case, whole word, regex, selection scope.
 * @returns {SearchResult} Matches and the active index.
 */
export function executeFind(editor: HeadlessEditor, text: string, options?: FindOptions): SearchResult {
    const searchText: string = text ?? '';
    const resolved: FindOptions = {
        matchCase: options?.matchCase === true,
        regex: options?.regex === true,
        wholeWord: options?.wholeWord === true,
        searchInSelection: options?.searchInSelection === true
    };
    const event: EditorEvent<FindStartEventArgs> = {
        type: FIND_START,
        payload: { searchText: searchText, options: resolved }
    };
    editor.eventBus.publish(event);
    if (!searchText) {
        return clearSearch(editor);
    }
    const handle: SearchPluginHandle | undefined = readSearchHandle(editor);
    if (!handle) {
        return readSearchResult(editor, searchText, resolved);
    }
    const current: { from: number; to: number; empty: boolean } = editor.getSelection();
    // Keep the earlier scope when the selection is only the match the last search selected.
    const scope: { from: number; to: number } | undefined = resolved.searchInSelection ? readSelectionScope(editor, current) : undefined;
    const selection: { from: number; to: number; empty: boolean } = scope
        ? { from: scope.from, to: scope.to, empty: false }
        : current;
    const applied: boolean = commitSearchTransaction(editor, handle.applyQuery(
        editor.integration.getState(),
        searchText,
        {
            matchCase: resolved.matchCase,
            regex: resolved.regex,
            wholeWord: resolved.wholeWord,
            searchInSelection: resolved.searchInSelection && !selection.empty,
            selectionFrom: selection.from,
            selectionTo: selection.to
        }
    ));
    if (!applied) {
        return readSearchResult(editor, searchText, resolved);
    }
    return emitSearchUpdate(editor, searchText, resolved);
}
