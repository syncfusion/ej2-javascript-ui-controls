import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import { commitSearchTransaction } from '../plugins/search-plugin';
import { EditorEvent } from '../../../core/events/editor-event';
import {    ActiveMatchChangeEventArgs,    FindOptions,    FindReplaceStorage,    FindUpdateEventArgs,    MatchInfo,    SearchResult,    ACTIVE_MATCH_CHANGE,    FIND_UPDATE} from '../types';
import type { SearchMatchRange, SearchPluginHandle, SearchSnapshot } from '../plugins/search-plugin';
import { readSearchHandle } from '../search-handle';

/**
* Query options remembered for one editor until search is cleared.
*/

export interface SearchSessionModel {
    /**
    * Query options remembered for one editor until search is cleared.
    */
    searchText: string;
    options: FindOptions;
    lastIndex: number;
}

/** A document range, in editor positions. */

export interface SelectionRangeModel {
    /** A document range, in editor positions. */
    from: number;
    to: number;
}

