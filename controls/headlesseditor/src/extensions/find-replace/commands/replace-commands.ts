/**
 * Replace commands.
 *
 * Each successful call dispatches one transaction so undo stays a single step.
 */

import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import { EditorEvent } from '../../../core/events/editor-event';
import { ReplaceEventArgs, ReplaceResult, SearchResult, REPLACE } from '../types';
import { commitSearchTransaction, emitSearchUpdate, readSearchResult, requireActiveSearch, SearchSession } from './search-session';
import { readSearchHandle } from '../search-handle';
import type { SearchMatchRange, SearchPluginHandle } from '../plugins/search-plugin';

/**
 * Reads the editor read-only flag from the public options.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @returns {boolean} True when edits must be rejected.
 */
export function isEditorReadOnly(editor: HeadlessEditor): boolean {
    return (editor as unknown as { config: { readOnly?: boolean } }).config.readOnly === true;
}

/**
 * Replaces the active match in one undo step.
 * No-op when the editor is read-only or there is no active match.
 *
 * @param {HeadlessEditor} editor - Editor that owns the search.
 * @param {string} text - Replacement text.
 * @returns {ReplaceResult} Whether a replacement was applied.
 */
export function replace(editor: HeadlessEditor, text: string): ReplaceResult {
    const session: SearchSession | undefined = requireActiveSearch(editor);
    const handle: SearchPluginHandle | undefined = readSearchHandle(editor);
    if (!session || !handle || isEditorReadOnly(editor)) {
        return { replaced: false, replacedCount: 0 };
    }
    const before: SearchResult = readSearchResult(editor, session.searchText, session.options);
    if (!before.valid || before.totalMatches === 0 || before.activeMatchIndex < 0) {
        return { replaced: false, replacedCount: 0 };
    }
    const transaction: ReturnType<SearchPluginHandle['replaceCurrent']> = handle.replaceCurrent(editor.integration.getState(), text);
    if (!transaction || !commitSearchTransaction(editor, transaction)) {
        return { replaced: false, replacedCount: 0 };
    }
    if (!transaction.docChanged) {
        // The active match was an inline atom (e.g. a mention), which Replace
        // never modifies; the selection moved to the next replaceable match.
        emitSearchUpdate(editor, session.searchText, session.options);
        return { replaced: false, replacedCount: 0 };
    }
    const event: EditorEvent<ReplaceEventArgs> = {
        type: REPLACE,
        payload: { replacementText: text, replacedCount: 1, replaceAll: false }
    };
    editor.eventBus.publish(event);
    emitSearchUpdate(editor, session.searchText, session.options);
    return { replaced: true, replacedCount: 1 };
}

/**
 * Replaces every current match in a single undo step.
 *
 * @param {HeadlessEditor} editor - Editor that owns the search.
 * @param {string} text - Replacement text.
 * @returns {ReplaceResult} How many matches were replaced.
 */
export function replaceAll(editor: HeadlessEditor, text: string): ReplaceResult {
    const session: SearchSession | undefined = requireActiveSearch(editor);
    const handle: SearchPluginHandle | undefined = readSearchHandle(editor);
    if (!session || !handle || isEditorReadOnly(editor)) {
        return { replaced: false, replacedCount: 0 };
    }
    const before: SearchResult = readSearchResult(editor, session.searchText, session.options);
    // Matches on inline atoms (mentions) are found but never replaced.
    const replaceableCount: number = handle.snapshot(editor.integration.getState()).matches
        .filter((match: SearchMatchRange): boolean => match.replaceable).length;
    if (!before.valid || replaceableCount === 0) {
        return { replaced: false, replacedCount: 0 };
    }
    const transaction: ReturnType<SearchPluginHandle['replaceAll']> = handle.replaceAll(editor.integration.getState(), text);
    if (!transaction || !commitSearchTransaction(editor, transaction)) {
        return { replaced: false, replacedCount: 0 };
    }
    const event: EditorEvent<ReplaceEventArgs> = {
        type: REPLACE,
        payload: {
            replacementText: text,
            replacedCount: replaceableCount,
            replaceAll: true
        }
    };
    editor.eventBus.publish(event);
    emitSearchUpdate(editor, session.searchText, session.options);
    return { replaced: true, replacedCount: replaceableCount };
}
