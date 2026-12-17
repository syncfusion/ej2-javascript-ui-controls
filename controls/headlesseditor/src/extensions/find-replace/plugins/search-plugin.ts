/**
 * ProseMirror search integration for Find and Replace extension.
 *
 * The only Find and Replace file that imports `prosemirror-search`, and only
 * through `pm-guard`. Callers talk to the handle returned by `createSearchPlugin`.
 */

import {
    PMPlugin,
    PMPluginKey,
    PMNode,
    PMDecoration,
    PMDecorationSet,
    PMEditorState,
    PMTransaction,
    TextSelection,
    NodeSelection,
    SearchQuery,
    search as pmSearch,
    getSearchState,
    setSearchState,
    findNext as pmFindNext,
    findPrev as pmFindPrev,
    replaceNext as pmReplaceNext,
    replaceAll as pmReplaceAll
} from '../../../pm/pm-guard';
import { compileSearchQuery, CompiledSearchQuery } from '../search-query';
import type { HeadlessEditor } from '../../../headless-editor/headless-editor';

/**
 * Commits a search transaction through the editor integration.
 *
 * @param {HeadlessEditor} editor - Editor that owns the document.
 * @param {PMTransaction} transaction - Transaction from the search plugin.
 * @returns {boolean} False when a plugin filter rejected the change.
 */
export function commitSearchTransaction(editor: HeadlessEditor, transaction: PMTransaction): boolean {
    return editor.integration.dispatch(transaction);
}

/** One match in document coordinates. */
export interface SearchMatchRange {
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
export interface SearchSnapshot {
    valid: boolean;
    error?: string;
    totalMatches: number;
    activeMatchIndex: number;
    matches: SearchMatchRange[];
    searchText: string;
}

/** Options accepted by the search handle. */
export interface SearchApplyOptions {
    matchCase?: boolean;
    regex?: boolean;
    wholeWord?: boolean;
    searchInSelection?: boolean;
    selectionFrom?: number;
    selectionTo?: number;
}

/** PM-free operations the public controller calls. */
export interface SearchPluginHandle {
    /** The prosemirror-search plugin (text matches). */
    readonly plugin: PMPlugin;
    /** Every plugin the extension installs: search plus inline-atom highlights. */
    readonly plugins: readonly PMPlugin[];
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

/** Search state as prosemirror-search stores it. */
interface ActiveSearch {
    query: SearchQuery;
    range: { from: number; to: number } | null;
}

/** Query settings copied between SearchQuery instances. */
interface QueryConfig {
    search: string;
    caseSensitive: boolean;
    regexp: boolean;
    wholeWord: boolean;
    replace?: string;
}

const ATOM_MATCH_CLASS: string = 'ProseMirror-search-match';
const ATOM_ACTIVE_MATCH_CLASS: string = 'ProseMirror-active-search-match';
const LETTER: RegExp = /\p{L}/u;

/**
 * True when the node is an inline atom with searchable text (its schema
 * `leafText`), such as a mention.
 *
 * @param {PMNode} node - Candidate node.
 * @returns {boolean} Whether search should look at its text.
 */
function isSearchableAtom(node: PMNode): boolean {
    return node.isInline && node.isAtom && !node.isText && node.textContent.length > 0;
}

/**
 * Rejects text matches that span an inline atom. prosemirror-search reads an
 * atom as one placeholder character, so an expression like `a.b` could match
 * across a mention and Replace would delete it.
 *
 * @param {PMEditorState} state - Current editor state.
 * @param {{from: number, to: number}} result - Candidate text match.
 * @returns {boolean} True when the match contains text only.
 */
function excludeAtoms(state: PMEditorState, result: { from: number; to: number }): boolean {
    let clean: boolean = true;
    if (result.to > result.from) {
        state.doc.nodesBetween(result.from, result.to, (node: PMNode): boolean => {
            if (!clean) {
                return false;
            }
            if (node.isInline && node.isAtom && !node.isText) {
                clean = false;
            }
            return true;
        });
    }
    return clean;
}

/**
 * Builds a SearchQuery that never matches across inline atoms.
 *
 * @param {QueryConfig} config - Query settings.
 * @returns {SearchQuery} The query.
 */
function buildQuery(config: QueryConfig): SearchQuery {
    return new SearchQuery({
        search: config.search,
        caseSensitive: config.caseSensitive,
        regexp: config.regexp,
        wholeWord: config.wholeWord,
        literal: false,
        replace: config.replace,
        filter: excludeAtoms
    });
}

/**
 * Reads `\n`, `\r`, `\t` and `\\` in a plain term the way prosemirror-search
 * does for a non-literal query.
 *
 * @param {string} text - Raw term.
 * @returns {string} Unquoted term.
 */
function unquote(text: string): string {
    return text.replace(/\\([nrt\\])/g, (_: string, ch: string): string =>
        ch === 'n' ? '\n' : ch === 'r' ? '\r' : ch === 't' ? '\t' : '\\');
}

/**
 * Builds the expression used to test inline atom text, mirroring how
 * prosemirror-search reads the query.
 *
 * @param {SearchQuery} query - Active query.
 * @returns {RegExp | null} Global expression, or null when it cannot compile.
 */
function atomPattern(query: SearchQuery): RegExp | null {
    const source: string = query.regexp
        ? query.search
        : unquote(query.search).replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
    const flags: string = query.caseSensitive ? 'g' : 'gi';
    try {
        return new RegExp(source, flags + 'u'); // eslint-disable-line security/detect-non-literal-regexp
    } catch {
        try {
            return new RegExp(source, flags); // eslint-disable-line security/detect-non-literal-regexp
        } catch {
            return null;
        }
    }
}

/**
 * Word boundary test matching prosemirror-search: a boundary unless letters
 * sit on both sides.
 *
 * @param {string} text - Atom text.
 * @param {number} index - Offset between two characters.
 * @returns {boolean} Whether the offset is a word boundary.
 */
function isWordBoundary(text: string, index: number): boolean {
    return index === 0 || index === text.length ||
        !LETTER.test(text.charAt(index - 1)) || !LETTER.test(text.charAt(index));
}

/**
 * Tests whether an inline atom's text matches the query.
 *
 * @param {string} text - Atom text (its `leafText`, e.g. `@Ann Lee`).
 * @param {RegExp} pattern - Global expression from `atomPattern`.
 * @param {boolean} wholeWord - Require letter boundaries around the hit.
 * @returns {boolean} Whether the atom is a match.
 */
function atomMatches(text: string, pattern: RegExp, wholeWord: boolean): boolean {
    pattern.lastIndex = 0;
    let hit: RegExpExecArray | null = pattern.exec(text);
    while (hit) {
        const start: number = hit.index;
        const end: number = start + hit[0].length;
        if (end > start) {
            if (!wholeWord || (isWordBoundary(text, start) && isWordBoundary(text, end))) {
                return true;
            }
        } else {
            pattern.lastIndex = end + 1;
        }
        hit = pattern.exec(text);
    }
    return false;
}

/**
 * Finds inline atoms whose text matches the active query.
 *
 * @param {PMEditorState} state - Current editor state.
 * @param {ActiveSearch} current - Active search.
 * @returns {SearchMatchRange[]} Atom matches in document order.
 */
function findAtomMatches(state: PMEditorState, current: ActiveSearch): SearchMatchRange[] {
    const matches: SearchMatchRange[] = [];
    const pattern: RegExp | null = current.query.valid ? atomPattern(current.query) : null;
    if (!pattern) {
        return matches;
    }
    const range: { from: number; to: number } = current.range || { from: 0, to: state.doc.content.size };
    state.doc.nodesBetween(range.from, range.to, (node: PMNode, pos: number): boolean => {
        if (isSearchableAtom(node)) {
            if (pos >= range.from && pos + node.nodeSize <= range.to &&
                atomMatches(node.textContent, pattern, current.query.wholeWord)) {
                matches.push({ from: pos, to: pos + node.nodeSize, text: node.textContent, replaceable: false });
            }
            return false;
        }
        return !node.isTextblock || node.inlineContent;
    });
    return matches;
}

/**
 * Collects every text match of the active search.
 *
 * @param {PMEditorState} state - Current editor state.
 * @param {ActiveSearch} current - Active search.
 * @returns {SearchMatchRange[]} Text matches in document order.
 */
function findTextMatches(state: PMEditorState, current: ActiveSearch): SearchMatchRange[] {
    const range: { from: number; to: number } = current.range || { from: 0, to: state.doc.content.size };
    const matches: SearchMatchRange[] = [];
    let pos: number = range.from;
    for (;;) {
        // prosemirror-search builds a sticky global regexp and resets
        // lastIndex to `from - blockStart`. Passing the match end makes
        // lastIndex land inside the match, so exec returns the same hit.
        // Scan from one position later and drop anything that overlaps.
        const next: { from: number; to: number } | null = current.query.findNext(
            state,
            matches.length === 0 ? pos : pos + 1,
            range.to
        );
        if (!next || next.from < pos) {
            break;
        }
        matches.push({
            from: next.from,
            to: next.to,
            text: state.doc.textBetween(next.from, next.to, '\n'),
            replaceable: true
        });
        pos = next.to;
    }
    return matches;
}

/**
 * Every match of the active search, text and inline atoms, in document order.
 *
 * @param {PMEditorState} state - Current editor state.
 * @param {ActiveSearch} current - Active search.
 * @returns {SearchMatchRange[]} Merged matches.
 */
function collectMatches(state: PMEditorState, current: ActiveSearch): SearchMatchRange[] {
    const atoms: SearchMatchRange[] = findAtomMatches(state, current);
    const text: SearchMatchRange[] = findTextMatches(state, current);
    if (atoms.length === 0) {
        return text;
    }
    return text.concat(atoms).sort((a: SearchMatchRange, b: SearchMatchRange): number => a.from - b.from);
}

/**
 * Reads the active search, or undefined when none is set.
 *
 * @param {PMEditorState} state - Current editor state.
 * @returns {ActiveSearch | undefined} The active search.
 */
function readActive(state: PMEditorState): ActiveSearch | undefined {
    const current: ActiveSearch | undefined = getSearchState(state) as ActiveSearch | undefined;
    return current && current.query.search && current.query.valid ? current : undefined;
}

/**
 * Selects a match: a node selection for an inline atom, text otherwise.
 *
 * @param {PMEditorState} state - Current editor state.
 * @param {SearchMatchRange} match - Match to select.
 * @returns {PMTransaction} Transaction that moves the selection.
 */
function selectMatch(state: PMEditorState, match: SearchMatchRange): PMTransaction {
    const selection: TextSelection | NodeSelection = match.replaceable
        ? TextSelection.create(state.doc, match.from, match.to)
        : NodeSelection.create(state.doc, match.from);
    return state.tr.setSelection(selection).scrollIntoView();
}

const atomHighlightKey: PMPluginKey = new PMPluginKey('sfSearchAtomHighlight');

/**
 * Highlights inline atoms that match the active search. prosemirror-search
 * only decorates text, so mentions need their own node decorations.
 *
 * @returns {PMPlugin} Decoration plugin.
 */
function createAtomHighlightPlugin(): PMPlugin {
    return new PMPlugin({
        key: atomHighlightKey,
        state: {
            init(): SearchMatchRange[] {
                return [];
            },
            apply(tr: PMTransaction, previous: SearchMatchRange[], oldState: PMEditorState, newState: PMEditorState): SearchMatchRange[] {
                const before: ActiveSearch | undefined = getSearchState(oldState) as ActiveSearch | undefined;
                const after: ActiveSearch | undefined = readActive(newState);
                if (!after) {
                    return previous.length === 0 ? previous : [];
                }
                if (!tr.docChanged && before && before.query === after.query && before.range === after.range) {
                    return previous;
                }
                return findAtomMatches(newState, after);
            }
        },
        props: {
            decorations(state: PMEditorState): PMDecorationSet {
                const matches: SearchMatchRange[] = atomHighlightKey.getState(state) as SearchMatchRange[];
                if (!matches || matches.length === 0) {
                    return PMDecorationSet.empty;
                }
                const selection: { from: number; to: number } = state.selection;
                return PMDecorationSet.create(state.doc, matches.map((match: SearchMatchRange): PMDecoration =>
                    PMDecoration.node(match.from, match.to, {
                        class: match.from === selection.from && match.to === selection.to
                            ? ATOM_ACTIVE_MATCH_CLASS
                            : ATOM_MATCH_CLASS
                    })));
            }
        }
    });
}

/**
 * Creates the search plugin and the handle that drives it.
 *
 * @returns {SearchPluginHandle} Plugin plus query/navigation operations.
 */
export function createSearchPlugin(): SearchPluginHandle {
    const plugin: PMPlugin = pmSearch();
    const atomPlugin: PMPlugin = createAtomHighlightPlugin();

    /**
     * Runs a prosemirror-search command and returns the transaction it would dispatch.
     *
     * @param {PMEditorState} state - Current editor state.
     * @param {Function} command - Search command that calls dispatch with one transaction.
     * @returns {PMTransaction | null} Produced transaction, or null when the command did not apply.
     */
    function run(
        state: PMEditorState,
        command: (state: PMEditorState, dispatch?: (tr: PMTransaction) => void) => boolean
    ): PMTransaction | null {
        let produced: PMTransaction | null = null;
        const handled: boolean = command(state, (tr: PMTransaction): void => {
            produced = tr;
        });
        return handled ? produced : null;
    }

    return {
        plugin: plugin,
        plugins: [plugin, atomPlugin],
        applyQuery(state: PMEditorState, text: string, options?: SearchApplyOptions): PMTransaction {
            // Compile first so an invalid expression stays invalid. Falling
            // back to the raw term would search it as a literal and hide the
            // validation error. The engine applies whole-word itself.
            const compiled: CompiledSearchQuery = compileSearchQuery(text, {
                matchCase: options?.matchCase === true,
                regex: options?.regex === true,
                wholeWord: options?.wholeWord === true
            });
            const query: SearchQuery = compiled.valid
                ? buildQuery({
                    search: compiled.literal,
                    caseSensitive: options?.matchCase === true,
                    regexp: options?.regex === true,
                    wholeWord: options?.wholeWord === true
                })
                : new SearchQuery({
                    search: text,
                    caseSensitive: true,
                    regexp: true,
                    literal: false
                });
            const range: { from: number; to: number } | null = options?.searchInSelection === true &&
                typeof options.selectionFrom === 'number' &&
                typeof options.selectionTo === 'number' &&
                options.selectionFrom < options.selectionTo
                ? { from: options.selectionFrom, to: options.selectionTo }
                : null;
            const tr: PMTransaction = state.tr;
            setSearchState(tr, query, range);
            const first: SearchMatchRange | undefined = query.valid
                ? collectMatches(state, { query: query, range: range })[0]
                : undefined;
            if (first) {
                tr.setSelection(first.replaceable
                    ? TextSelection.create(state.doc, first.from, first.to)
                    : NodeSelection.create(state.doc, first.from));
            }
            return tr.scrollIntoView();
        },
        findNext(state: PMEditorState): PMTransaction | null {
            const current: ActiveSearch | undefined = readActive(state);
            if (!current) {
                return null;
            }
            const atoms: SearchMatchRange[] = findAtomMatches(state, current);
            if (atoms.length === 0) {
                return run(state, pmFindNext);
            }
            const matches: SearchMatchRange[] = collectMatches(state, current);
            const { from, to } = state.selection;
            const next: SearchMatchRange | undefined = matches.find((match: SearchMatchRange): boolean =>
                match.from >= to && !(match.from === from && match.to === to)) || matches[0];
            return next ? selectMatch(state, next) : null;
        },
        findPrevious(state: PMEditorState): PMTransaction | null {
            const current: ActiveSearch | undefined = readActive(state);
            if (!current) {
                return null;
            }
            const atoms: SearchMatchRange[] = findAtomMatches(state, current);
            if (atoms.length === 0) {
                return run(state, pmFindPrev);
            }
            const matches: SearchMatchRange[] = collectMatches(state, current);
            const { from, to } = state.selection;
            let previous: SearchMatchRange | undefined;
            matches.forEach((match: SearchMatchRange): void => {
                if (match.to <= from && !(match.from === from && match.to === to)) {
                    previous = match;
                }
            });
            const target: SearchMatchRange | undefined = previous || matches[matches.length - 1];
            return target ? selectMatch(state, target) : null;
        },
        replaceCurrent(state: PMEditorState, replacement: string): PMTransaction | null {
            const current: { query: SearchQuery; range: { from: number; to: number } | null } | undefined = getSearchState(state);
            if (!current || !current.query.valid) {
                return null;
            }
            // The seeded query keeps the atom filter, so Replace never edits
            // an inline atom or text spanning one.
            const nextQuery: SearchQuery = buildQuery({
                search: current.query.search,
                caseSensitive: current.query.caseSensitive,
                regexp: current.query.regexp,
                wholeWord: current.query.wholeWord,
                replace: replacement
            });
            const seeded: PMEditorState = state.apply(setSearchState(state.tr, nextQuery, current.range));
            // Move to the next match. Keeping the replacement selected leaves
            // the counter on text that no longer matches.
            return run(seeded, pmReplaceNext);
        },
        replaceAll(state: PMEditorState, replacement: string): PMTransaction | null {
            const current: { query: SearchQuery; range: { from: number; to: number } | null } | undefined = getSearchState(state);
            if (!current || !current.query.valid) {
                return null;
            }
            // The seeded query keeps the atom filter, so Replace never edits
            // an inline atom or text spanning one.
            const nextQuery: SearchQuery = buildQuery({
                search: current.query.search,
                caseSensitive: current.query.caseSensitive,
                regexp: current.query.regexp,
                wholeWord: current.query.wholeWord,
                replace: replacement
            });
            const seeded: PMEditorState = state.apply(setSearchState(state.tr, nextQuery, current.range));
            return run(seeded, pmReplaceAll);
        },
        clear(state: PMEditorState): PMTransaction {
            return setSearchState(state.tr, new SearchQuery({ search: '' }), null);
        },
        searchRange(state: PMEditorState): { from: number; to: number } | null {
            const current: { query: SearchQuery; range: { from: number; to: number } | null } | undefined = getSearchState(state);
            return current && current.query.search ? current.range : null;
        },
        snapshot(state: PMEditorState): SearchSnapshot {
            const current: { query: SearchQuery; range: { from: number; to: number } | null } | undefined = getSearchState(state);
            if (!current || !current.query.search) {
                return { valid: true, totalMatches: 0, activeMatchIndex: -1, matches: [], searchText: '' };
            }
            if (!current.query.valid) {
                return {
                    valid: false,
                    error: 'Invalid regular expression: check brackets and escapes.',
                    totalMatches: 0,
                    activeMatchIndex: -1,
                    matches: [],
                    searchText: current.query.search
                };
            }
            const matches: SearchMatchRange[] = collectMatches(state, current);
            const selectionFrom: number = state.selection.from;
            const selectionTo: number = state.selection.to;
            let activeMatchIndex: number = -1;
            matches.forEach((match: SearchMatchRange, index: number): void => {
                if (activeMatchIndex < 0 && match.from === selectionFrom && match.to === selectionTo) {
                    activeMatchIndex = index;
                }
            });
            if (activeMatchIndex < 0 && matches.length > 0) {
                activeMatchIndex = 0;
            }
            return {
                valid: true,
                totalMatches: matches.length,
                activeMatchIndex: activeMatchIndex,
                matches: matches,
                searchText: current.query.search
            };
        }
    };
}
