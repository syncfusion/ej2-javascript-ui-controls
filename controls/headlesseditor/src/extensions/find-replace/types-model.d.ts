
/**
* Options that change how a search term is interpreted.
*/

export interface FindOptionsModel {
    /**
    * When true, letter case must match. Default is case-insensitive.
    */
    matchCase?: boolean;
    /**
    * When true, `text` is a regular expression rather than a literal string.
    */
    regex?: boolean;
    /**
    * When true, a match must sit on a word boundary.
    */
    wholeWord?: boolean;
    /**
    * When true, only text inside the current selection is searched.
    * An empty selection searches the whole document.
    */
    searchInSelection?: boolean;
}

/**
* One match, described without any engine-specific types.
*/

export interface MatchInfoModel {
    /** Stable id for this search pass (`m0`, `m1`, …). */
    id: string;
    /** Inclusive document position of the match start. */
    from: number;
    /** Exclusive document position of the match end. */
    to: number;
    /** Matched text. */
    text: string;
    /** Stable id of the containing block, when the schema provides one. */
    blockId?: string;
}

/**
* Result of a find operation.
*/

export interface SearchResultModel {
    /** Term that produced this result. Empty when search was cleared. */
    searchText: string;
    /** Options used for this result. */
    options: FindOptions;
    /** Number of matches currently in the document. */
    totalMatches: number;
    /** Index of the active match, or -1 when there is none. */
    activeMatchIndex: number;
    /** Every match, in document order. */
    matches: MatchInfo[];
    /** False when a regular expression could not be compiled. */
    valid: boolean;
    /** Human-readable validation message when `valid` is false. */
    error?: string;
}

/**
* Result of a replace or replace-all operation.
*/

export interface ReplaceResultModel {
    /** True when at least one match was replaced. */
    replaced: boolean;
    /** How many matches were replaced in this call. */
    replacedCount: number;
}

/**
* Runtime storage for {@link findReplaceExtension}.
*
* Same role as TipTap `editor.storage.findAndReplace`: the current term,
* the stored replacement, and the latest matches. Commands update this
* after every find, navigation, replace, and clear.
*/

export interface FindReplaceStorageModel {
    /** Term currently highlighted. Empty when search is inactive. */
    searchTerm: string;
    /** Replacement stored by `setReplaceTerm` / `setSearchTerm`. */
    replaceTerm: string;
    /** Whether the active search is case-sensitive. */
    matchCase: boolean;
    /** Whether the active search treats the term as a regular expression. */
    useRegex: boolean;
    /** Whether the active search matches whole words only. */
    wholeWord: boolean;
    /** Whether the active search is scoped to the current selection. */
    searchInSelection: boolean;
    /** Matches from the last search, in document order. */
    results: MatchInfo[];
    /** Index of the active match, or null when none is selected. */
    currentIndex: number | null;
    /** False when a regular expression could not be compiled. */
    valid: boolean;
    /** Human-readable validation message when `valid` is false. */
    error?: string;
}

/**
* Payload for `setSearchTerm` and `find`.
* Pass a string to search with the current options, or an object to change them.
*/

export interface SetSearchTermPayloadModel {
    /** Term to highlight. Empty clears the search. */
    term?: string;
    /** When true, letter case must match. */
    matchCase?: boolean;
    /** When true, `term` is a regular expression. */
    regex?: boolean;
    /** When true, a match must sit on a word boundary. */
    wholeWord?: boolean;
    /** When true, only text inside the current selection is searched. */
    searchInSelection?: boolean;
    /** Replacement remembered for `replace` and `replaceAll` commands. */
    replaceTerm?: string;
}

/**
* Payload for `replace` and `replaceAll` commands.
* Omit `text` to use the term stored by `setReplaceTerm`.
*/

export interface ReplacePayloadModel {
    /**
    * Payload for `replace` and `replaceAll` commands.
    * Omit `text` to use the term stored by `setReplaceTerm`.
    */
    text?: string;
}

/**
* Payload for `findStart`.
*/

export interface FindStartEventArgsModel {
    /**
    * Payload for `findStart`.
    */
    searchText: string;
    options: FindOptions;
}

/**
* Payload for `findUpdate`.
*/

export interface FindUpdateEventArgsModel {
    /**
    * Payload for `findUpdate`.
    */
    searchText: string;
    totalMatches: number;
    activeMatchIndex: number;
    activeMatch: MatchInfo | null;
    valid: boolean;
    error?: string;
}

/**
* Payload for `activeMatchChange`.
*/

export interface ActiveMatchChangeEventArgsModel {
    /**
    * Payload for `activeMatchChange`.
    */
    previousIndex: number;
    currentIndex: number;
    activeMatch: MatchInfo | null;
    totalMatches: number;
}

/**
* Payload for `replace`.
*/

export interface ReplaceEventArgsModel {
    /**
    * Payload for `replace`.
    */
    replacementText: string;
    replacedCount: number;
    replaceAll: boolean;
}

/**
* Payload for `findClear`.
*/

export interface FindClearEventArgsModel {
    /**
    * Payload for `findClear`.
    */
    searchText: string;
}

