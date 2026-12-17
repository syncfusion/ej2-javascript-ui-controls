/**
 * Session state for one editor's Find and Replace search.
 *
 * The plugin stores the engine query. This module stores the options the
 * public result reports, and the last active index used by update events.
 */

import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import { commitSearchTransaction } from '../plugins/search-plugin';
import { EditorEvent } from '../../../core/events/editor-event';
import {
    ActiveMatchChangeEventArgs,
    FindOptions,
    FindReplaceStorage,
    FindUpdateEventArgs,
    MatchInfo,
    SearchResult,
    ACTIVE_MATCH_CHANGE,
    FIND_UPDATE
} from '../types';
import type { SearchMatchRange, SearchPluginHandle, SearchSnapshot } from '../plugins/search-plugin';
import { readSearchHandle } from '../search-handle';

/**
 * Query options remembered for one editor until search is cleared.
 */
export interface SearchSession {
    searchText: string;
    options: FindOptions;
    lastIndex: number;
}

const sessions: WeakMap<HeadlessEditor, SearchSession> = new WeakMap<HeadlessEditor, SearchSession>();

/**
 * Range a "search in selection" run was limited to, plus the selection the search left behind.
 * A search selects its active match, so without this a repeat search would take that
 * one-match selection as its scope. Kept across `clearSearch` on purpose.
 */
/** A document range, in editor positions. */
export interface SelectionRange {
    from: number;
    to: number;
}

interface SelectionScope {
    range: { from: number; to: number };
    selection: { from: number; to: number };
}

const scopes: WeakMap<HeadlessEditor, SelectionScope> = new WeakMap<HeadlessEditor, SelectionScope>();

/**
 * Returns the remembered range when the selection is still the one the last search left,
 * meaning the user has not made a new selection since.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @param {SelectionRange} selection - Current editor selection.
 * @returns {SelectionRange | undefined} Range to keep searching, or undefined.
 */
export function readSelectionScope(editor: HeadlessEditor, selection: SelectionRange): SelectionRange | undefined {
    const scope: SelectionScope | undefined = scopes.get(editor);
    if (scope && scope.selection.from === selection.from && scope.selection.to === selection.to) {
        return scope.range;
    }
    return undefined;
}

/**
 * Remembers or drops the selection scope after a search command.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @param {FindOptions} options - Options of the search that just ran.
 * @returns {void}
 */
function updateSelectionScope(editor: HeadlessEditor, options: FindOptions): void {
    const handle: SearchPluginHandle | undefined = readSearchHandle(editor);
    const range: { from: number; to: number } | null = options.searchInSelection === true && handle
        ? handle.searchRange(editor.integration.getState())
        : null;
    if (!range) {
        scopes.delete(editor);
        return;
    }
    const selection: { from: number; to: number } = editor.getSelection();
    scopes.set(editor, { range: range, selection: { from: selection.from, to: selection.to } });
}

export { commitSearchTransaction };

/**
 * Returns the active search for this editor, if one is running.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @returns {SearchSession | undefined} Stored query, or undefined when inactive.
 */
export function readSearchSession(editor: HeadlessEditor): SearchSession | undefined {
    return sessions.get(editor);
}

/**
 * Returns the active search, or undefined when find has not run.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @returns {SearchSession | undefined} Stored query.
 */
export function requireActiveSearch(editor: HeadlessEditor): SearchSession | undefined {
    return sessions.get(editor);
}

/**
 * Drops the stored query after clear.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @returns {void}
 */
export function clearSearchSession(editor: HeadlessEditor): void {
    sessions.delete(editor);
}

/**
 * Reads a stable block id at a document position, when the schema provides one.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @param {number} from - Match start.
 * @returns {string | undefined} Block id, or undefined when none is stored.
 */
function blockIdAt(editor: HeadlessEditor, from: number): string | undefined {
    try {
        const state: { doc: { resolve: (pos: number) => { depth: number; node: (depth: number) => { attrs?: { id?: unknown } } } } } =
            editor.integration.getState() as unknown as {
                doc: { resolve: (pos: number) => { depth: number; node: (depth: number) => { attrs?: { id?: unknown } } } };
            };
        const resolved: { depth: number; node: (depth: number) => { attrs?: { id?: unknown } } } = state.doc.resolve(from);
        for (let depth: number = resolved.depth; depth > 0; depth--) {
            const id: unknown = resolved.node(depth).attrs?.id;
            if (typeof id === 'string' && id.length > 0) {
                return id;
            }
        }
    } catch {
        return undefined;
    }
    return undefined;
}

/**
 * Reads the plugin snapshot and shapes it as a public search result.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @param {string} searchText - Term the caller searched for.
 * @param {FindOptions} options - Options the caller passed.
 * @returns {SearchResult} Current matches.
 */
export function readSearchResult(editor: HeadlessEditor, searchText: string, options: FindOptions): SearchResult {
    const handle: SearchPluginHandle | undefined = readSearchHandle(editor);
    const snapshot: SearchSnapshot = handle
        ? handle.snapshot(editor.integration.getState())
        : { valid: true, totalMatches: 0, activeMatchIndex: -1, matches: [], searchText: '' };
    const matches: MatchInfo[] = snapshot.matches.map((match: SearchMatchRange, index: number): MatchInfo => ({
        id: 'm' + index + '-' + match.from + '-' + match.to,
        from: match.from,
        to: match.to,
        text: match.text,
        blockId: blockIdAt(editor, match.from)
    }));
    return {
        searchText: searchText,
        options: options,
        valid: snapshot.valid,
        error: snapshot.error,
        totalMatches: snapshot.totalMatches,
        activeMatchIndex: snapshot.activeMatchIndex,
        matches: matches
    };
}

/**
 * Publishes find update events and remembers the active index.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @param {string} searchText - Term that produced this result.
 * @param {FindOptions} options - Options that produced this result.
 * @returns {SearchResult} Result after the last dispatch.
 */
export function emitSearchUpdate(editor: HeadlessEditor, searchText: string, options: FindOptions): SearchResult {
    const previous: SearchSession | undefined = sessions.get(editor);
    const previousIndex: number = previous ? previous.lastIndex : -1;
    const result: SearchResult = readSearchResult(editor, searchText, options);
    const storage: FindReplaceStorage | undefined = editor.storage.findReplace as FindReplaceStorage | undefined;
    if (storage) {
        storage.searchTerm = result.searchText;
        storage.results = result.matches;
        storage.currentIndex = result.activeMatchIndex >= 0 ? result.activeMatchIndex : null;
        storage.valid = result.valid;
        storage.error = result.error;
    }
    const activeMatch: MatchInfo | null = result.activeMatchIndex >= 0
        ? result.matches[result.activeMatchIndex] ?? null
        : null;
    const update: EditorEvent<FindUpdateEventArgs> = {
        type: FIND_UPDATE,
        payload: {
            searchText: result.searchText,
            totalMatches: result.totalMatches,
            activeMatchIndex: result.activeMatchIndex,
            activeMatch: activeMatch,
            valid: result.valid,
            error: result.error
        }
    };
    editor.eventBus.publish(update);
    if (result.activeMatchIndex !== previousIndex) {
        const change: EditorEvent<ActiveMatchChangeEventArgs> = {
            type: ACTIVE_MATCH_CHANGE,
            payload: {
                previousIndex: previousIndex,
                currentIndex: result.activeMatchIndex,
                activeMatch: activeMatch,
                totalMatches: result.totalMatches
            }
        };
        editor.eventBus.publish(change);
    }
    updateSelectionScope(editor, options);
    sessions.set(editor, {
        searchText: searchText,
        options: options,
        lastIndex: result.activeMatchIndex
    });
    return result;
}
