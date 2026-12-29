import {    PMPlugin,    PMPluginKey,    PMNode,    PMDecoration,    PMDecorationSet,    PMEditorState,    PMTransaction,    TextSelection,    NodeSelection,    SearchQuery,    search as pmSearch,    getSearchState,    setSearchState,    findNext as pmFindNext,    findPrev as pmFindPrev,    replaceNext as pmReplaceNext,    replaceAll as pmReplaceAll} from '../../../pm/pm-guard';
import { compileSearchQuery, CompiledSearchQuery } from '../search-query';
import type { HeadlessEditor } from '../../../headless-editor/headless-editor';

/** One match in document coordinates. */

export interface SearchMatchRangeModel {
    /** One match in document coordinates. */
    from: number;
    to: number;
    text: string;
    /**
    * False for a match on an inline atom (for example a mention). Atoms are
    * found and navigated like text but Replace never modifies them.
    */
    replaceable: boolean;
}

/** Snapshot of the active search, with no ProseMirror types. */

export interface SearchSnapshotModel {
    /** Snapshot of the active search, with no ProseMirror types. */
    valid: boolean;
    error?: string;
    totalMatches: number;
    activeMatchIndex: number;
    matches: SearchMatchRange[];
    searchText: string;
}

/** Options accepted by the search handle. */

export interface SearchApplyOptionsModel {
    /** Options accepted by the search handle. */
    matchCase?: boolean;
    regex?: boolean;
    wholeWord?: boolean;
    searchInSelection?: boolean;
    selectionFrom?: number;
    selectionTo?: number;
}

/** PM-free operations the public controller calls. */

export interface SearchPluginHandleModel {
    /** The prosemirror-search plugin (text matches). */
    plugin: PMPlugin;
    /** Every plugin the extension installs: search plus inline-atom highlights. */
    plugins: readonly PMPlugin[];
    applyQuery(state: PMEditorState, text: string, options?: SearchApplyOptions): PMTransaction;
    findNext(state: PMEditorState): PMTransaction | null;
    findPrevious(state: PMEditorState): PMTransaction | null;
    replaceCurrent(state: PMEditorState, replacement: string): PMTransaction | null;
    replaceAll(state: PMEditorState, replacement: string): PMTransaction | null;
    clear(state: PMEditorState): PMTransaction;
    /** Range the active search is limited to, or null for the whole document. */
    searchRange(state: PMEditorState): { from: number; to: number } | null;
    snapshot(state: PMEditorState): SearchSnapshot;
}

