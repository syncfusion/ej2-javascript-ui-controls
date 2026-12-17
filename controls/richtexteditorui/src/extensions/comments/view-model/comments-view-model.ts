/**
 * Comments view model.
 *
 * Turns the threads of `editor.storage.comments` into what the comments UI
 * renders: the inline or block kind of each thread, the visible replies, the
 * Open/Resolved filter and the open-thread count of each block. It reads the
 * engine and the document only; it never changes comment state.
 */

import { CommentMessage, StoredThread, ThreadAnchor, ThreadStatus } from '@syncfusion/ej2-headless-editor';
import { CommentFilterState, CommentRelativeTime, CommentThreadKind, CommentThreadView } from '../interface';

/**
 * One inline range or block of an anchor. The headless package does not export this type by name.
 *
 * @hidden
 */
export type AnchorSegment = ThreadAnchor['segments'][number];

/** Text blocks that take the comment mark instead of the block attribute. */
const TEXT_BLOCK_TYPES: string[] = ['paragraph', 'heading'];

/** Minimal shape of a ProseMirror node used by the view model. */
interface DocNodeLike {
    type: { name: string };
    isTextblock: boolean;
    content: { size: number };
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
    content: { size: number };
    textBetween(from: number, to: number, blockSeparator?: string, leafText?: string): string;
    resolve(pos: number): ResolvedPosLike;
    nodeAt(pos: number): DocNodeLike | null;
}

/** Block that holds the start of an anchor. */
interface BlockInfo {
    pos: number;
    type: string;
    coversWholeText: boolean;
}

/**
 * Returns the relative time between an ISO timestamp and now.
 *
 * @param {string} iso - ISO timestamp.
 * @param {Date} now - Current time.
 * @returns {CommentRelativeTime} Relative time before localization.
 * @hidden
 */
export function getRelativeTime(iso: string, now: Date): CommentRelativeTime {
    const time: number = iso ? new Date(iso).getTime() : NaN;
    if (isNaN(time)) {
        return { unit: 'date', value: 0 };
    }
    const minutes: number = Math.floor(Math.max(0, now.getTime() - time) / 60000);
    if (minutes < 1) {
        return { unit: 'now', value: 0 };
    }
    if (minutes < 60) {
        return { unit: 'minutes', value: minutes };
    }
    const hours: number = Math.floor(minutes / 60);
    if (hours < 24) {
        return { unit: 'hours', value: hours };
    }
    const days: number = Math.floor(hours / 24);
    if (days < 7) {
        return { unit: 'days', value: days };
    }
    return { unit: 'date', value: 0 };
}

/**
 * Joins touching inline segments. A highlight that overlaps another thread's
 * highlight is split into several text nodes, so the engine reports several
 * segments for what the user selected as one range.
 *
 * @param {AnchorSegment[]} segments - Anchor segments.
 * @returns {AnchorSegment[]} Segments with touching inline ranges joined.
 * @hidden
 */
export function mergeInlineSegments(segments: readonly AnchorSegment[]): AnchorSegment[] {
    const result: AnchorSegment[] = [];
    const sorted: AnchorSegment[] = segments.slice().sort((a: AnchorSegment, b: AnchorSegment): number =>
        (a.kind === 'inline' ? a.from : a.pos) - (b.kind === 'inline' ? b.from : b.pos));
    for (let i: number = 0; i < sorted.length; i++) {
        const segment: AnchorSegment = sorted[i as number];
        const last: AnchorSegment = result.length ? result[result.length - 1] : null;
        if (last && last.kind === 'inline' && segment.kind === 'inline' && segment.from <= last.to) {
            result[result.length - 1] = { kind: 'inline', from: last.from, to: Math.max(last.to, segment.to) };
        } else {
            result.push(segment);
        }
    }
    return result;
}

/**
 * Builds the rendered state of the comment threads.
 *
 * @hidden
 */
export class CommentsViewModel {
    private views: CommentThreadView[] = [];
    private activeThreadId: string | null = null;
    private readonly getDoc: () => DocLike | null;
    /** Statuses shown in the sidebar. Both are shown by default. */
    public filter: CommentFilterState = { open: true, resolved: true };

    /**
     * @param {Function} getDoc - Returns the current editor document, or `null` when the editor is gone.
     */
    constructor(getDoc: () => DocLike | null) {
        this.getDoc = getDoc;
    }

    /**
     * Rebuilds the views from the engine threads.
     *
     * @param {StoredThread[]} threads - Visible threads, newest first.
     * @param {string | null} activeThreadId - Selected thread.
     * @returns {void}
     */
    public update(threads: readonly StoredThread[], activeThreadId: string | null): void {
        const doc: DocLike | null = this.getDoc();
        const views: CommentThreadView[] = [];
        for (let i: number = 0; i < (threads || []).length; i++) {
            views.push(this.createView(threads[i as number], doc));
        }
        this.views = views;
        this.activeThreadId = activeThreadId;
    }

    /**
     * Re-classifies the threads against the current document. Called after a
     * document change, because a highlight that grows or shrinks can change
     * its kind and its block.
     *
     * @returns {void}
     */
    public refreshAnchors(): void {
        const doc: DocLike | null = this.getDoc();
        for (let i: number = 0; i < this.views.length; i++) {
            const view: CommentThreadView = this.views[i as number];
            this.views[i as number] = this.createView({ thread: view.thread, anchor: view.anchor }, doc);
        }
    }

    /**
     * Returns every thread, newest first.
     *
     * @returns {CommentThreadView[]} Thread views.
     */
    public getAll(): CommentThreadView[] {
        return this.views.slice();
    }

    /**
     * Returns the threads that match the sidebar filter, newest first.
     *
     * @returns {CommentThreadView[]} Filtered thread views.
     */
    public getFiltered(): CommentThreadView[] {
        const filter: CommentFilterState = this.filter;
        return this.views.filter((view: CommentThreadView): boolean =>
            (view.status === 'open' && filter.open) || (view.status === 'resolved' && filter.resolved));
    }

    /**
     * Returns one thread view.
     *
     * @param {string} id - Thread id.
     * @returns {CommentThreadView | null} The view, or `null` when the thread is not visible.
     */
    public get(id: string): CommentThreadView | null {
        for (let i: number = 0; i < this.views.length; i++) {
            if (this.views[i as number].id === id) {
                return this.views[i as number];
            }
        }
        return null;
    }

    /**
     * Returns the selected thread id.
     *
     * @returns {string | null} Thread id, or `null`.
     */
    public getActiveThreadId(): string | null {
        return this.activeThreadId;
    }

    /**
     * Returns the threads anchored in one block, newest first.
     *
     * @param {number} blockPos - Block position.
     * @returns {CommentThreadView[]} Thread views.
     */
    public getByBlock(blockPos: number): CommentThreadView[] {
        return this.views.filter((view: CommentThreadView): boolean => view.blockPos === blockPos);
    }

    /**
     * Returns the number of open threads anchored in each block, keyed by block position.
     * Blocks with only resolved threads are not listed.
     *
     * @returns {Map<number, number>} Open-thread count per block.
     */
    public getOpenCountsByBlock(): Map<number, number> {
        const counts: Map<number, number> = new Map<number, number>();
        for (let i: number = 0; i < this.views.length; i++) {
            const view: CommentThreadView = this.views[i as number];
            if (view.status !== 'open' || view.blockPos < 0 || view.isOrphaned) {
                continue;
            }
            counts.set(view.blockPos, (counts.get(view.blockPos) || 0) + 1);
        }
        return counts;
    }

    /**
     * Returns the ids of the resolved threads.
     *
     * @returns {string[]} Thread ids.
     */
    public getResolvedIds(): string[] {
        return this.views.filter((view: CommentThreadView): boolean => view.status === 'resolved')
            .map((view: CommentThreadView): string => view.id);
    }

    /**
     * Makes sure the given status is shown. Used when a thread is opened from
     * the content while the filter hides its status.
     *
     * @param {ThreadStatus} status - Status to show.
     * @returns {boolean} `true` if the filter changed.
     */
    public ensureStatusVisible(status: ThreadStatus): boolean {
        if (status === 'open' && !this.filter.open) {
            this.filter = { open: true, resolved: this.filter.resolved };
            return true;
        }
        if (status === 'resolved' && !this.filter.resolved) {
            this.filter = { open: this.filter.open, resolved: true };
            return true;
        }
        return false;
    }

    /**
     * Clears the views.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.views = [];
        this.activeThreadId = null;
    }

    private createView(stored: StoredThread, doc: DocLike | null): CommentThreadView {
        const thread: StoredThread['thread'] = stored.thread;
        const segments: readonly AnchorSegment[] = mergeInlineSegments(stored.anchor ? stored.anchor.segments : []);
        const first: AnchorSegment | undefined = segments.length ? segments[0] : undefined;
        const block: BlockInfo | null = first && doc ? this.findBlock(first, doc) : null;
        let kind: CommentThreadKind = 'inline';
        if (first && first.kind === 'block') {
            kind = 'block';
        } else if (block && segments.length === 1 && block.coversWholeText && TEXT_BLOCK_TYPES.indexOf(block.type) !== -1) {
            kind = 'block';
        }
        const messages: readonly CommentMessage[] = thread.messages || [];
        const root: CommentMessage | null = messages.length && !messages[0].deletedAt ? messages[0] : null;
        const replies: CommentMessage[] = [];
        for (let i: number = 1; i < messages.length; i++) {
            if (!messages[i as number].deletedAt) {
                replies.push(messages[i as number]);
            }
        }
        const anchorState: string = stored.anchor ? stored.anchor.state : 'pending';
        return {
            id: thread.id,
            thread: thread,
            anchor: stored.anchor,
            status: thread.status,
            kind: kind,
            blockType: block ? block.type : (first && first.kind === 'block' ? first.nodeType : ''),
            blockPos: block ? block.pos : -1,
            quote: (stored.anchor && stored.anchor.quote) || thread.quote || this.readQuote(segments, doc),
            root: root,
            replies: replies,
            isOrphaned: anchorState === 'orphaned' || anchorState === 'dangling'
        };
    }

    private readQuote(segments: readonly AnchorSegment[], doc: DocLike | null): string {
        if (!doc) {
            return '';
        }
        const parts: string[] = [];
        for (let i: number = 0; i < segments.length; i++) {
            const segment: AnchorSegment = segments[i as number];
            if (segment.kind === 'inline' && segment.from >= 0 && segment.to <= doc.content.size && segment.from < segment.to) {
                try {
                    parts.push(doc.textBetween(segment.from, segment.to, ' ', ' '));
                } catch (e) {
                    // The segment no longer maps to the document.
                }
            }
        }
        return parts.join(' ').trim();
    }

    private findBlock(segment: AnchorSegment, doc: DocLike): BlockInfo | null {
        try {
            if (segment.kind === 'block') {
                const node: DocNodeLike | null = doc.nodeAt(segment.pos);
                return { pos: segment.pos, type: node ? node.type.name : segment.nodeType, coversWholeText: true };
            }
            if (segment.from < 0 || segment.to > doc.content.size) {
                return null;
            }
            const $from: ResolvedPosLike = doc.resolve(segment.from);
            if (!$from.parent.isTextblock || $from.depth < 1) {
                return null;
            }
            const start: number = $from.start($from.depth);
            const end: number = $from.end($from.depth);
            const covers: boolean = segment.from <= start && segment.to >= end && $from.parent.content.size > 0;
            return { pos: $from.before($from.depth), type: $from.parent.type.name, coversWholeText: covers };
        } catch (e) {
            return null;
        }
    }
}
