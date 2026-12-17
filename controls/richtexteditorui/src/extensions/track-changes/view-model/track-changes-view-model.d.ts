/**
 * Track Changes view model.
 *
 * Builds read-only `TrackedChangeView` snapshots from the Headless pending list:
 * author display data, the localized card label and the permission flags. It
 * keeps only UI state (the active change); positions are read from the
 * Headless Editor each time and never stored across refreshes.
 */
import { L10n } from '@syncfusion/ej2-base';
import { ChangeOperation } from '@syncfusion/ej2-headless-editor';
import { TrackChangeAction, TrackedChangeView, TrackedChangesFilter } from '../interface';
import { AuthorResolver } from './author-resolver';
/** Document members used to name a block. */
interface DocLike {
    nodeAt(pos: number): {
        type: {
            name: string;
        };
        attrs?: {
            [key: string]: unknown;
        };
    } | null;
}
/**
 * Sources the view model reads.
 *
 * @hidden
 */
export interface TrackChangesViewModelHost {
    /** Localized strings. */
    l10n: L10n;
    /** Author resolver. */
    authors: AuthorResolver;
    /** Pending changes from the Headless Editor, in document order (deep copies). */
    getOperations(): ChangeOperation[];
    /** Current document, or `null`. */
    getDoc(): DocLike | null;
    /** Whether accept and discard are allowed for the change, before the `canResolve` hook. */
    canModify(): boolean;
    /** The `canResolve` hook, or `null`. */
    getCanResolve(): ((change: TrackedChangeView, action: TrackChangeAction) => boolean) | null;
}
/**
 * Track Changes view model.
 *
 * @hidden
 */
export declare class TrackChangesViewModel {
    private host;
    private views;
    private activeId;
    /**
     * @param {TrackChangesViewModelHost} host - Data sources.
     */
    constructor(host: TrackChangesViewModelHost);
    /**
     * Rebuilds the snapshots from the Headless pending list.
     *
     * @returns {TrackedChangeView[]} The pending changes in document order.
     */
    refresh(): TrackedChangeView[];
    /**
     * Returns the snapshots of the last refresh.
     *
     * @returns {TrackedChangeView[]} Pending changes.
     */
    getAll(): TrackedChangeView[];
    /**
     * Returns the snapshot of one change from the last refresh.
     *
     * @param {string} id - Change id.
     * @returns {TrackedChangeView | null} Snapshot, or `null`.
     */
    get(id: string): TrackedChangeView | null;
    /**
     * Builds fresh snapshots and filters them.
     *
     * @param {TrackedChangesFilter} filter - Optional filter.
     * @returns {TrackedChangeView[]} Matching changes in document order.
     */
    query(filter?: TrackedChangesFilter): TrackedChangeView[];
    /**
     * Converts operations to snapshots, for the `changeRecorded` event.
     *
     * @param {ChangeOperation[]} operations - Operations.
     * @returns {TrackedChangeView[]} Snapshots.
     */
    toViews(operations: ChangeOperation[]): TrackedChangeView[];
    /**
     * Returns the change that contains a position, or `null`. The innermost (shortest) change wins.
     *
     * @param {number} pos - Document position.
     * @returns {TrackedChangeView | null} Change, or `null`.
     */
    findAt(pos: number): TrackedChangeView | null;
    /**
     * Active (selected) change id.
     *
     * @returns {string | null} Id, or `null`.
     */
    getActiveId(): string | null;
    /**
     * Sets the active change.
     *
     * @param {string | null} id - Change id, or `null`.
     * @returns {boolean} `true` when the active change changed.
     */
    setActiveId(id: string | null): boolean;
    /**
     * Clears the state.
     *
     * @returns {void}
     */
    destroy(): void;
    private toView;
    private allowed;
    private rangeOf;
    private describe;
    private describeAttributes;
    private blockName;
    private name;
}
export {};
