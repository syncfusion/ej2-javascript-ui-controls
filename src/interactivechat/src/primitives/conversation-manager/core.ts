/**
 * DOM-free core of the ConversationManager primitive: date grouping, branch trees, search matching and merging,
 * time labels, import validation and the actions a row offers.
 */

/**
 * How the active conversations are grouped.
 * ```props
 * Date :- Pinned, then date buckets (Today, Yesterday, Previous 7 days, ...).
 * Recents :- A Pinned section and a Recents section.
 * None :- One unlabeled list, pinned first.
 * ```
 */
export type ConversationGroupBy = 'Date' | 'Recents' | 'None';

/**
 * An action a conversation row can offer.
 */
export type ConversationManagerAction = 'Pin' | 'Unpin' | 'Rename' | 'Branch' | 'Export' | 'Archive' | 'Restore' | 'Delete';

/**
 * The fields of a conversation that the core reads.
 */
export interface ConversationItemLike {
    /** The unique id. */
    id?: string;
    /** The title. */
    title?: string;
    /** The last update, as a timestamp or a date. */
    updatedAt?: number | Date;
    /** The one-line preview. */
    preview?: string;
    /** Whether the conversation is pinned. */
    pinned?: boolean;
    /** Whether the conversation is archived. */
    archived?: boolean;
    /** Whether the conversation is temporary (never listed). */
    temporary?: boolean;
    /** Whether the conversation is generating. */
    running?: boolean;
    /** The id of the conversation this one branches from. */
    parentId?: string;
}

/**
 * Kind of a date group.
 */
export type ConversationGroupKind = 'pinned' | 'today' | 'yesterday' | 'previous7days' | 'previous30days' | 'month' | 'year' |
'older' | 'recents' | 'all';

/**
 * The identity of a date group.
 */
export interface ConversationGroupInfo {
    /** The `data-group` value: `pinned`, `today`, `month-11`, `year-2025`, ... */
    key: string;
    /** The kind of the group. */
    kind: ConversationGroupKind;
    /** The month (1 to 12) of a `month` group. */
    month?: number;
    /** The year of a `year` group. */
    year?: number;
}

/**
 * A group of conversations.
 */
export interface ConversationGroupData extends ConversationGroupInfo {
    /** The conversations of the group, newest first. */
    items: ConversationItemLike[];
}

/**
 * Options of `buildGroups`.
 */
export interface BuildGroupsOptions {
    /** The grouping. Default `Date`. */
    groupBy?: ConversationGroupBy;
    /** The current time. Default now. */
    now?: Date | number;
}

/**
 * The result of `buildGroups`.
 */
export interface BuiltGroups {
    /** The active groups, in display order, without empty ones. */
    groups: ConversationGroupData[];
    /** The archived conversations, newest first. */
    archived: ConversationItemLike[];
}

/**
 * A row of the nested tree.
 */
export interface ConversationTreeRow {
    /** The conversation. */
    item: ConversationItemLike;
    /** The depth, 0 for a top-level row. */
    depth: number;
    /** Whether the conversation has branches in the list. */
    hasChildren: boolean;
    /** Whether its branches are shown. */
    expanded: boolean;
}

/**
 * The matched range of a text.
 */
export interface ConversationMatchRange {
    /** The matched field. */
    field: 'title' | 'preview';
    /** Start of the match. */
    start: number;
    /** Length of the match. */
    length: number;
}

/**
 * A message-text match supplied by the application.
 */
export interface ConversationSearchResultLike {
    /** The conversation id. */
    id: string;
    /** The matching snippet. */
    snippet?: string;
}

/**
 * A search result row.
 */
export interface ConversationMatch {
    /** The conversation. */
    item: ConversationItemLike;
    /** Where the row matched: its title, its preview, or an application snippet. */
    field: 'title' | 'preview' | 'snippet';
    /** The application snippet, when there is one. */
    snippet: string;
}

/**
 * The most rows a merged search result holds.
 */
export const MAX_SEARCH_ROWS: number = 50;

const DAY_MS: number = 86400000;

/**
 * Converts a timestamp or a date to milliseconds.
 *
 * @param {number | Date} value - The value.
 * @returns {number} The milliseconds, or `null` when it is missing or invalid.
 */
export function toTimestamp(value: number | Date): number {
    if (value === null || value === undefined || (value as unknown) === '') {
        return null;
    }
    const time: number = value instanceof Date ? value.getTime() : Number(value);
    return isFinite(time) ? time : null;
}

/**
 * Counts the local calendar days from `then` to `now`. DST shifts do not change the count.
 *
 * @param {number} then - The earlier time.
 * @param {number} now - The later time.
 * @returns {number} The number of days; negative when `then` is later.
 */
function calendarDays(then: number, now: number): number {
    const earlier: Date = new Date(then);
    const later: Date = new Date(now);
    const first: number = Date.UTC(earlier.getFullYear(), earlier.getMonth(), earlier.getDate());
    const second: number = Date.UTC(later.getFullYear(), later.getMonth(), later.getDate());
    return Math.round((second - first) / DAY_MS);
}

/**
 * Returns the group of a conversation: `pinned` for a pinned, non-archived item, otherwise the bucket of the local
 * calendar day of `updatedAt` (0 days Today, 1 Yesterday, 2 to 7 Previous 7 days, 8 to 30 Previous 30 days, earlier
 * in the current year its month, earlier years their year). A missing `updatedAt` gives the last group, `older`.
 *
 * @param {ConversationItemLike} item - The conversation.
 * @param {Date | number} now - The current time.
 * @returns {ConversationGroupInfo} The group.
 */
export function groupOf(item: ConversationItemLike, now?: Date | number): ConversationGroupInfo {
    if (item.pinned && !item.archived) {
        return { key: 'pinned', kind: 'pinned' };
    }
    const updated: number = toTimestamp(item.updatedAt);
    if (updated === null) {
        return { key: 'older', kind: 'older' };
    }
    const current: number = toTimestamp(now) === null ? Date.now() : toTimestamp(now);
    const days: number = calendarDays(updated, current);
    if (days <= 0) {
        return { key: 'today', kind: 'today' };
    }
    if (days === 1) {
        return { key: 'yesterday', kind: 'yesterday' };
    }
    if (days <= 7) {
        return { key: 'previous7days', kind: 'previous7days' };
    }
    if (days <= 30) {
        return { key: 'previous30days', kind: 'previous30days' };
    }
    const date: Date = new Date(updated);
    if (date.getFullYear() === new Date(current).getFullYear()) {
        return { key: 'month-' + (date.getMonth() + 1), kind: 'month', month: date.getMonth() + 1 };
    }
    return { key: 'year-' + date.getFullYear(), kind: 'year', year: date.getFullYear() };
}

/**
 * Sorting rank of a group; lower comes first.
 *
 * @param {ConversationGroupInfo} group - The group.
 * @returns {number} The rank.
 */
function groupRank(group: ConversationGroupInfo): number {
    switch (group.kind) {
    case 'pinned': return 0;
    case 'today': return 1;
    case 'yesterday': return 2;
    case 'previous7days': return 3;
    case 'previous30days': return 4;
    case 'month': return 100 - group.month;
    case 'year': return 1000 + (100000 - group.year);
    default: return 1000000;
    }
}

/**
 * Removes temporary conversations and conversations with a repeated id (the first one wins).
 *
 * @param {ConversationItemLike[]} items - The conversations.
 * @returns {ConversationItemLike[]} The listable conversations, in their original order.
 */
export function listableItems(items: ConversationItemLike[]): ConversationItemLike[] {
    const seen: { [id: string]: boolean } = {};
    const result: ConversationItemLike[] = [];
    for (const item of items || []) {
        if (!item || item.temporary || Object.prototype.hasOwnProperty.call(seen, item.id)) {
            continue;
        }
        seen[item.id] = true;
        result.push(item);
    }
    return result;
}

/**
 * Sorts conversations by `updatedAt`, newest first. Items without a date come last; ties keep their order.
 *
 * @param {ConversationItemLike[]} items - The conversations.
 * @returns {ConversationItemLike[]} A sorted copy.
 */
function newestFirst(items: ConversationItemLike[]): ConversationItemLike[] {
    return items.map((item: ConversationItemLike, index: number) => ({ item: item, index: index, time: toTimestamp(item.updatedAt) }))
        .sort((a: { index: number; time: number }, b: { index: number; time: number }) => {
            if (a.time === b.time) {
                return a.index - b.index;
            }
            if (a.time === null) {
                return 1;
            }
            if (b.time === null) {
                return -1;
            }
            return b.time - a.time;
        }).map((entry: { item: ConversationItemLike }) => entry.item);
}

/**
 * Builds the groups of the list. Temporary conversations are dropped; archived ones are split off into `archived`
 * (newest first). The active groups are Pinned, then date buckets newest first (`Date`), Pinned and Recents
 * (`Recents`), or one list with pinned items first (`None`). Empty groups are omitted.
 *
 * @param {ConversationItemLike[]} items - The conversations.
 * @param {BuildGroupsOptions} options - The grouping and the current time.
 * @returns {BuiltGroups} The active groups and the archived conversations.
 */
export function buildGroups(items: ConversationItemLike[], options?: BuildGroupsOptions): BuiltGroups {
    const groupBy: ConversationGroupBy = (options && options.groupBy) || 'Date';
    const now: Date | number = options ? options.now : undefined;
    const listed: ConversationItemLike[] = listableItems(items);
    const active: ConversationItemLike[] = listed.filter((item: ConversationItemLike) => !item.archived);
    const archived: ConversationItemLike[] = newestFirst(listed.filter((item: ConversationItemLike) => !!item.archived));
    const groups: ConversationGroupData[] = [];
    if (groupBy === 'None') {
        const pinned: ConversationItemLike[] = newestFirst(active.filter((item: ConversationItemLike) => !!item.pinned));
        const rest: ConversationItemLike[] = newestFirst(active.filter((item: ConversationItemLike) => !item.pinned));
        const all: ConversationItemLike[] = pinned.concat(rest);
        if (all.length) {
            groups.push({ key: 'all', kind: 'all', items: all });
        }
    } else if (groupBy === 'Recents') {
        const pinned: ConversationItemLike[] = newestFirst(active.filter((item: ConversationItemLike) => !!item.pinned));
        const rest: ConversationItemLike[] = newestFirst(active.filter((item: ConversationItemLike) => !item.pinned));
        if (pinned.length) {
            groups.push({ key: 'pinned', kind: 'pinned', items: pinned });
        }
        if (rest.length) {
            groups.push({ key: 'recents', kind: 'recents', items: rest });
        }
    } else {
        const byKey: { [key: string]: ConversationGroupData } = {};
        for (const item of active) {
            const info: ConversationGroupInfo = groupOf(item, now);
            if (!byKey[info.key]) {
                byKey[info.key] = { key: info.key, kind: info.kind, month: info.month, year: info.year, items: [] };
                groups.push(byKey[info.key]);
            }
            byKey[info.key].items.push(item);
        }
        groups.sort((a: ConversationGroupData, b: ConversationGroupData) => groupRank(a) - groupRank(b));
        for (const group of groups) {
            group.items = newestFirst(group.items);
        }
    }
    return { groups: groups, archived: archived };
}

/**
 * Builds the rows of the nested branch tree. A conversation whose `parentId` is listed goes under its parent (any
 * depth); a conversation whose parent is not listed stays at the top level. A cycle is broken at the first member
 * in list order, which becomes a top-level row. Branches of a collapsed parent are not returned.
 *
 * @param {ConversationItemLike[]} items - The conversations, in display order.
 * @param {string[]} expanded - The ids of the expanded parents.
 * @returns {ConversationTreeRow[]} The visible rows, depth first.
 */
export function buildTree(items: ConversationItemLike[], expanded: string[]): ConversationTreeRow[] {
    const list: ConversationItemLike[] = items || [];
    const open: { [id: string]: boolean } = {};
    for (const id of expanded || []) {
        open[id as string] = true;
    }
    const byId: { [id: string]: ConversationItemLike } = {};
    for (const item of list) {
        byId[item.id] = item;
    }
    const children: { [id: string]: ConversationItemLike[] } = {};
    const roots: ConversationItemLike[] = [];
    for (const item of list) {
        if (item.parentId && item.parentId !== item.id && byId[item.parentId]) {
            (children[item.parentId] = children[item.parentId] || []).push(item);
        } else {
            roots.push(item);
        }
    }
    const reachable: { [id: string]: boolean } = {};
    const mark: (item: ConversationItemLike) => void = (item: ConversationItemLike): void => {
        reachable[item.id] = true;
        for (const kid of children[item.id] || []) {
            if (!reachable[kid.id]) {
                mark(kid);
            }
        }
    };
    roots.forEach(mark);
    // A cycle is not reachable from any root: its first member in list order becomes a top-level row.
    for (const item of list) {
        if (!reachable[item.id]) {
            roots.push(item);
            mark(item);
        }
    }
    const rows: ConversationTreeRow[] = [];
    const visited: { [id: string]: boolean } = {};
    const walk: (item: ConversationItemLike, depth: number) => void = (item: ConversationItemLike, depth: number): void => {
        visited[item.id] = true;
        const kids: ConversationItemLike[] = (children[item.id] || []).filter((kid: ConversationItemLike) => !visited[kid.id]);
        const isOpen: boolean = !!kids.length && !!open[item.id];
        rows.push({ item: item, depth: depth, hasChildren: !!kids.length, expanded: isOpen });
        if (isOpen) {
            for (const kid of kids) {
                if (!visited[kid.id]) {
                    walk(kid, depth + 1);
                }
            }
        }
    };
    for (const root of roots) {
        if (!visited[root.id]) {
            walk(root, 0);
        }
    }
    return rows;
}

/**
 * Finds a query in a text, ignoring case.
 *
 * @param {string} text - The text.
 * @param {string} query - The query.
 * @returns {number} The index of the first match, or -1.
 */
function indexOfQuery(text: string, query: string): number {
    return (text || '').toLowerCase().indexOf(query.toLowerCase());
}

/**
 * Finds the first case-insensitive occurrence of a query in a text.
 *
 * @param {string} text - The text.
 * @param {string} query - The query; blank gives `null`.
 * @returns {number[]} `[start, length]`, or `null` when there is no match.
 */
export function findRange(text: string, query: string): number[] {
    const trimmed: string = (query || '').trim();
    if (!trimmed) {
        return null;
    }
    const start: number = indexOfQuery(text, trimmed);
    return start === -1 ? null : [start, trimmed.length];
}

/**
 * Matches a conversation against a query: the title first, then the preview. Case-insensitive.
 *
 * @param {ConversationItemLike} item - The conversation.
 * @param {string} query - The query; blank gives `null`.
 * @returns {ConversationMatchRange} The field and range, or `null` when nothing matches.
 */
export function matchItem(item: ConversationItemLike, query: string): ConversationMatchRange {
    const inTitle: number[] = findRange(item.title, query);
    if (inTitle) {
        return { field: 'title', start: inTitle[0], length: inTitle[1] };
    }
    const inPreview: number[] = findRange(item.preview, query);
    return inPreview ? { field: 'preview', start: inPreview[0], length: inPreview[1] } : null;
}

/**
 * Merges the local matches with the application's message matches. Application results win for the same id (their
 * snippet becomes the preview line). Order: local title matches, then application results in their order, then local
 * preview-only matches. A row appears once, and at most `MAX_SEARCH_ROWS` rows are returned.
 *
 * @param {ConversationItemLike[]} items - The searchable (active) conversations.
 * @param {string} query - The query.
 * @param {ConversationSearchResultLike[]} appResults - The application results, or `null`.
 * @returns {ConversationMatch[]} The merged rows.
 */
export function mergeResults(items: ConversationItemLike[], query: string,
                             appResults: ConversationSearchResultLike[]): ConversationMatch[] {
    const byId: { [id: string]: ConversationItemLike } = {};
    for (const item of items || []) {
        byId[item.id] = item;
    }
    const snippets: { [id: string]: string } = {};
    const appOrder: string[] = [];
    for (const result of appResults || []) {
        if (result && byId[result.id] && !Object.prototype.hasOwnProperty.call(snippets, result.id)) {
            snippets[result.id] = result.snippet || '';
            appOrder.push(result.id);
        }
    }
    const rows: ConversationMatch[] = [];
    const listed: { [id: string]: boolean } = {};
    const add: (item: ConversationItemLike, field: 'title' | 'preview' | 'snippet') => void =
        (item: ConversationItemLike, field: 'title' | 'preview' | 'snippet'): void => {
            if (!listed[item.id] && rows.length < MAX_SEARCH_ROWS) {
                listed[item.id] = true;
                rows.push({ item: item, field: field, snippet: snippets[item.id] || '' });
            }
        };
    const local: { item: ConversationItemLike; match: ConversationMatchRange }[] = [];
    for (const item of items || []) {
        const match: ConversationMatchRange = matchItem(item, query);
        if (match) {
            local.push({ item: item, match: match });
        }
    }
    for (const entry of local) {
        if (entry.match.field === 'title') {
            add(entry.item, snippets[entry.item.id] ? 'snippet' : 'title');
        }
    }
    for (const id of appOrder) {
        add(byId[id as string], snippets[id as string] ? 'snippet' : 'title');
    }
    for (const entry of local) {
        if (entry.match.field === 'preview') {
            add(entry.item, 'preview');
        }
    }
    return rows;
}

/**
 * Formats the time label of a conversation: today a short time, within 7 days the weekday, in the same year the
 * month and day, otherwise the month, day and year.
 *
 * @param {Date | number} date - The time to format.
 * @param {Date | number} now - The current time.
 * @param {string} locale - The locale; the browser's when empty.
 * @returns {string} The label, or an empty string for a missing or invalid date.
 */
export function timeLabel(date: Date | number, now: Date | number, locale: string): string {
    const time: number = toTimestamp(date);
    if (time === null) {
        return '';
    }
    const current: number = toTimestamp(now) === null ? Date.now() : toTimestamp(now);
    const days: number = calendarDays(time, current);
    let options: Intl.DateTimeFormatOptions;
    if (days <= 0) {
        options = { hour: 'numeric', minute: '2-digit' };
    } else if (days < 7) {
        options = { weekday: 'short' };
    } else if (new Date(time).getFullYear() === new Date(current).getFullYear()) {
        options = { month: 'short', day: 'numeric' };
    } else {
        options = { month: 'short', day: 'numeric', year: 'numeric' };
    }
    try {
        return new Intl.DateTimeFormat(locale || undefined, options).format(new Date(time));
    } catch (error) {
        return new Intl.DateTimeFormat(undefined, options).format(new Date(time));
    }
}

/**
 * Checks a file chosen for import. The size is checked first. A format is a file extension (`.json`, any case) or a
 * MIME type (`application/json`, or `text/*`).
 *
 * @param {Object} file - The file to check.
 * @param {string} file.name - The file name.
 * @param {number} file.size - The size in bytes.
 * @param {string} file.type - The MIME type.
 * @param {string[]} formats - The allowed extensions or MIME types.
 * @param {number} maxSize - The largest size in bytes.
 * @returns {string} An empty string when the file is allowed, otherwise `importTooLarge` or `importWrongType`.
 */
export function validateImportFile(file: { name: string; size: number; type?: string }, formats: string[], maxSize: number): string {
    if (typeof maxSize === 'number' && maxSize >= 0 && file.size > maxSize) {
        return 'importTooLarge';
    }
    const name: string = (file.name || '').toLowerCase();
    const type: string = (file.type || '').toLowerCase();
    for (const format of formats || []) {
        const wanted: string = String(format || '').trim().toLowerCase();
        if (!wanted) {
            continue;
        }
        if (wanted.charAt(0) === '.') {
            if (name.length > wanted.length && name.slice(-wanted.length) === wanted) {
                return '';
            }
        } else if (wanted.indexOf('/') !== -1 && type) {
            if (wanted === type || (wanted.slice(-2) === '/*' && type.indexOf(wanted.slice(0, -1)) === 0)) {
                return '';
            }
        }
    }
    return 'importWrongType';
}

/**
 * Returns the actions a row offers, in menu order. Active: Pin or Unpin, Rename, Branch, Export (when formats exist),
 * Archive, Delete. Archived: Restore, Export, Delete. A running conversation offers neither Archive nor Delete.
 * `actions` filters the result; `Pin` in it enables both Pin and Unpin.
 *
 * @param {ConversationItemLike} item - The conversation.
 * @param {ConversationManagerAction[]} actions - The enabled actions.
 * @param {string[]} exportFormats - The export formats.
 * @returns {ConversationManagerAction[]} The actions of the row.
 */
export function availableActions(
    item: ConversationItemLike, actions: ConversationManagerAction[], exportFormats: string[]
): ConversationManagerAction[] {
    const enabled: ConversationManagerAction[] = actions || [];
    const allowed: (action: ConversationManagerAction) => boolean = (action: ConversationManagerAction): boolean =>
        enabled.indexOf(action === 'Unpin' ? 'Pin' : action) !== -1;
    let order: ConversationManagerAction[];
    if (item.archived) {
        order = ['Restore', 'Export', 'Delete'];
    } else {
        order = [item.pinned ? 'Unpin' : 'Pin', 'Rename', 'Branch', 'Export', 'Archive', 'Delete'];
    }
    return order.filter((action: ConversationManagerAction) => {
        if (!allowed(action)) {
            return false;
        }
        if (action === 'Export') {
            return !!(exportFormats && exportFormats.length);
        }
        return !(item.running && (action === 'Delete' || action === 'Archive'));
    });
}

/**
 * How the panel's Sidebar is sized and behaves.
 * ```props
 * Auto :- Push above 768px of target width, Over at 768px or less.
 * Push :- Always Push.
 * Over :- Always Over.
 * ```
 */
export type ConversationSidebarType = 'Auto' | 'Push' | 'Over';

/**
 * The Sidebar options for one target width.
 */
export interface ConversationSidebarMode {
    /** The Sidebar type. */
    type: 'Push' | 'Over';
    /** The Sidebar width. */
    width: string;
    /** Whether the Sidebar docks to a rail when closed. */
    enableDock: boolean;
    /** Whether a backdrop is shown while open. */
    showBackdrop: boolean;
    /** Whether a click outside closes the panel. */
    closeOnDocumentClick: boolean;
    /** Whether swipe gestures open and close the panel. */
    enableGestures: boolean;
    /** Whether the panel is open after a switch to this mode. */
    open: boolean;
}

/** Widest target, in px, that still gets the `Over` drawer. */
export const OVER_MAX_WIDTH: number = 768;
/** Widest target, in px, that gets a full-width `Over` drawer. */
export const FULL_WIDTH_MAX: number = 480;

/**
 * Picks the Sidebar options for a target width (REQ-PRIM-CONV-021).
 *
 * @param {number} targetWidth - The inline size of the Sidebar target in px.
 * @param {ConversationSidebarType} sidebarType - `Auto`, or a fixed type.
 * @param {string} sidebarWidth - The panel width in `Push` and in `Over` above 480px.
 * @param {boolean} enableDock - Whether the rail is allowed in `Push`.
 * @returns {ConversationSidebarMode} The options.
 */
export function sidebarMode(targetWidth: number, sidebarType: ConversationSidebarType, sidebarWidth: string,
                            enableDock: boolean): ConversationSidebarMode {
    const type: 'Push' | 'Over' = sidebarType === 'Push' || sidebarType === 'Over' ? sidebarType :
        (targetWidth > OVER_MAX_WIDTH ? 'Push' : 'Over');
    if (type === 'Push') {
        return { type: 'Push', width: sidebarWidth, enableDock: !!enableDock, showBackdrop: false, closeOnDocumentClick: false,
            enableGestures: false, open: true };
    }
    return { type: 'Over', width: targetWidth <= FULL_WIDTH_MAX ? '100%' : sidebarWidth, enableDock: false, showBackdrop: true,
        closeOnDocumentClick: true, enableGestures: true, open: false };
}

/**
 * Parses a CSS time (`200ms`, `0.2s`, `0`) into milliseconds.
 *
 * @param {string} value - The CSS time.
 * @param {number} fallback - Returned when the value is empty or not a time.
 * @returns {number} The milliseconds.
 */
export function parseDuration(value: string, fallback: number): number {
    const text: string = (value || '').trim().toLowerCase();
    const match: RegExpMatchArray = text.match(/^(-?\d*\.?\d+)(ms|s)?$/);
    if (!match) {
        return fallback;
    }
    const amount: number = parseFloat(match[1]);
    return match[2] === 's' ? amount * 1000 : amount;
}
