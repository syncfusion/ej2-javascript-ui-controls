/**
 * Find and Replace navigation commands.
 *
 * Move the active highlight between matches.
 */

import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import type { MatchInfo, SearchResult } from '../types';
import { commitSearchTransaction, emitSearchUpdate, requireActiveSearch, SearchSession } from './search-session';
import { readSearchHandle } from '../search-handle';
import type { SearchPluginHandle } from '../plugins/search-plugin';

/**
 * Moves the active highlight to the next match, wrapping at the end.
 *
 * @param {HeadlessEditor} editor - Editor that owns the search.
 * @returns {MatchInfo | null} The new active match, or null when search is inactive.
 */
export function findNext(editor: HeadlessEditor): MatchInfo | null {
    const session: SearchSession | undefined = requireActiveSearch(editor);
    if (!session) {
        return null;
    }
    const handle: SearchPluginHandle | undefined = readSearchHandle(editor);
    const transaction: ReturnType<SearchPluginHandle['findNext']> = handle ? handle.findNext(editor.integration.getState()) : null;
    if (!transaction) {
        return null;
    }
    commitSearchTransaction(editor, transaction);
    const result: SearchResult = emitSearchUpdate(editor, session.searchText, session.options);
    return result.activeMatchIndex >= 0 ? result.matches[result.activeMatchIndex] ?? null : null;
}

/**
 * Moves the active highlight to the previous match, wrapping at the start.
 *
 * @param {HeadlessEditor} editor - Editor that owns the search.
 * @returns {MatchInfo | null} The new active match, or null when search is inactive.
 */
export function findPrevious(editor: HeadlessEditor): MatchInfo | null {
    const session: SearchSession | undefined = requireActiveSearch(editor);
    if (!session) {
        return null;
    }
    const handle: SearchPluginHandle | undefined = readSearchHandle(editor);
    const transaction: ReturnType<SearchPluginHandle['findPrevious']> = handle ? handle.findPrevious(editor.integration.getState()) : null;
    if (!transaction) {
        return null;
    }
    commitSearchTransaction(editor, transaction);
    const result: SearchResult = emitSearchUpdate(editor, session.searchText, session.options);
    return result.activeMatchIndex >= 0 ? result.matches[result.activeMatchIndex] ?? null : null;
}
