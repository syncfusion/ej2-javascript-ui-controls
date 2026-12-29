/**
 * Comments view model.
 *
 * Turns the threads of `editor.storage.comments` into what the comments UI
 * renders: the inline or block kind of each thread, the visible replies, the
 * Open/Resolved filter and the open-thread count of each block. It reads the
 * engine and the document only; it never changes comment state.
 */
import { StoredThread, ThreadAnchor, ThreadStatus } from '@syncfusion/ej2-headless-editor';
import { CommentFilterState, CommentRelativeTime, CommentThreadView } from '../interface';
/**
 * One inline range or block of an anchor. The headless package does not export this type by name.
 *
 * @hidden
 */
export type AnchorSegment = ThreadAnchor['segments'][number];
/** Minimal shape of a ProseMirror node used by the view model. */
interface DocNodeLike {
    type: {
        name: string;
    };
    isTextblock: boolean;
    content: {
        size: number;
    };
    textContent: string;
}
/** Minimal shape of a resolved position. */
interface ResolvedPosLike {
    depth: number;
    parent: DocNodeLike;
    start(depth?: number): number;
    end(depth?: number): number;
    before(depth?: number): number;
}
/**
 * Minimal shape of a ProseMirror document.
 *
 * @hidden
 */
export interface DocLike {
    content: {
        size: number;
    };
    textBetween(from: number, to: number, blockSeparator?: string, leafText?: string): string;
    resolve(pos: number): ResolvedPosLike;
    nodeAt(pos: number): DocNodeLike | null;
}
/**
 * Returns the relative time between an ISO timestamp and now.
 *
 * @param {string} iso - ISO timestamp.
 * @param {Date} now - Current time.
 * @returns {CommentRelativeTime} Relative time before localization.
 * @hidden
 */
export declare function getRelativeTime(iso: string, now: Date): CommentRelativeTime;
/**
 * Joins touching inline segments. A highlight that overlaps another thread's
 * highlight is split into several text nodes, so the engine reports several
 * segments for what the user selected as one range.
 *
 * @param {AnchorSegment[]} segments - Anchor segments.
 * @returns {AnchorSegment[]} Segments with touching inline ranges joined.
 * @hidden
 */
export declare function mergeInlineSegments(segments: readonly AnchorSegment[]): AnchorSegment[];
/**
 * Builds the rendered state of the comment threads.
 *
 * @hidden
 */
export declare class CommentsViewModel {
    private views;
    private activeThreadId;
    private readonly getDoc;
    /** Statuses shown in the sidebar. Both are shown by default. */
    filter: CommentFilterState;
    /**
     * @param {Function} getDoc - Returns the current editor document, or `null` when the editor is gone.
     */
    constructor(getDoc: () => DocLike | null);
    /**
     * Rebuilds the views from the engine threads.
     *
     * @param {StoredThread[]} threads - Visible threads, newest first.
     * @param {string | null} activeThreadId - Selected thread.
     * @returns {void}
     */
    update(threads: readonly StoredThread[], activeThreadId: string | null): void;
    /**
     * Re-classifies the threads against the current document. Called after a
     * document change, because a highlight that grows or shrinks can change
     * its kind and its block.
     *
     * @returns {void}
     */
    refreshAnchors(): void;
    /**
     * Returns every thread, newest first.
     *
     * @returns {CommentThreadView[]} Thread views.
     */
    getAll(): CommentThreadView[];
    /**
     * Returns the threads that match the sidebar filter, newest first.
     *
     * @returns {CommentThreadView[]} Filtered thread views.
     */
    getFiltered(): CommentThreadView[];
    /**
     * Returns one thread view.
     *
     * @param {string} id - Thread id.
     * @returns {CommentThreadView | null} The view, or `null` when the thread is not visible.
     */
    get(id: string): CommentThreadView | null;
    /**
     * Returns the selected thread id.
     *
     * @returns {string | null} Thread id, or `null`.
     */
    getActiveThreadId(): string | null;
    /**
     * Returns the threads anchored in one block, newest first.
     *
     * @param {number} blockPos - Block position.
     * @returns {CommentThreadView[]} Thread views.
     */
    getByBlock(blockPos: number): CommentThreadView[];
    /**
     * Returns the number of open threads anchored in each block, keyed by block position.
     * Blocks with only resolved threads are not listed.
     *
     * @returns {Map<number, number>} Open-thread count per block.
     */
    getOpenCountsByBlock(): Map<number, number>;
    /**
     * Returns the ids of the resolved threads.
     *
     * @returns {string[]} Thread ids.
     */
    getResolvedIds(): string[];
    /**
     * Makes sure the given status is shown. Used when a thread is opened from
     * the content while the filter hides its status.
     *
     * @param {ThreadStatus} status - Status to show.
     * @returns {boolean} `true` if the filter changed.
     */
    ensureStatusVisible(status: ThreadStatus): boolean;
    /**
     * Clears the views.
     *
     * @returns {void}
     */
    destroy(): void;
    private createView;
    private readQuote;
    private findBlock;
}
export {};
