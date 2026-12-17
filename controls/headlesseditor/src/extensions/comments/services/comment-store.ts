/**
 * `CommentStore` — canonical thread data, tombstones, change batching.
 *
 * The store is PM-free. Mutations come only from `CommentSync` after a
 * commit. Queries read frozen snapshots so the panel can re-render
 * safely between dispatches.
 *
 * `CommentStore` does not know about ProseMirror. It exposes one
 * consumer-shaped surface:
 * - `applyActions(actions)` — applies a `CommentAction[]` from a delta.
 * - `applyAnchorChanges(orphaned, reattached, undone, restored, dangling)`
 *   — moves threads across the state machine.
 * - `snapshot()` — returns the frozen read model the panel renders.
 * - `getThread(id)` and the other read methods surfaced on `editor.storage.comments`.
 */

import type {
    CommentThread,
    CommentAuthor,
    CommentMessage,
    CommentContent
} from '../models/thread';
import type { CommentMutation } from '../models/commit-delta';
import type { ThreadAnchor } from '../models/anchor';

/**
 * Thread state maintained by the store. Mirrors the anchor state machine, except `deleted` is a soft-delete flag rather than a
 * tombstone because the tombstone lives in the same record.
 *
 * @public
 */
export interface StoredThread {
    /** The thread with its messages and status. */
    readonly thread: CommentThread;
    /** Where the thread is anchored, or `null` when it has no anchor yet. */
    readonly anchor: ThreadAnchor | null;
}

/**
 * Frozen snapshot the panel reads.
 *
 * @hidden
 */
export interface CommentStoreSnapshot {
    readonly threads: ReadonlyMap<string, StoredThread>;
    readonly tombstones: ReadonlyMap<string, CommentThread>;
    readonly activeThreadId: string | null;
}

/**
 * Initial store: empty maps and no active thread.
 *
 * @returns {CommentStoreSnapshot} A frozen snapshot holding no threads, no tombstones, and no active thread.
 */
function createEmptySnapshot(): CommentStoreSnapshot {
    return Object.freeze({
        threads: new Map<string, StoredThread>(),
        tombstones: new Map<string, CommentThread>(),
        activeThreadId: null
    }) as CommentStoreSnapshot;
}

/**
 * Snapshot helper. Always returns a frozen value so callers can rely on
 * referential equality to skip re-renders.
 *
 * @param {CommentStoreSnapshot} snapshot Snapshot whose maps are copied before freezing.
 * @returns {CommentStoreSnapshot} A frozen snapshot with copies of the thread and tombstone maps.
 */
function freezeSnapshot(snapshot: CommentStoreSnapshot): CommentStoreSnapshot {
    const threads: ReadonlyMap<string, StoredThread> = new Map(snapshot.threads);
    const tombstones: ReadonlyMap<string, CommentThread> = new Map(snapshot.tombstones);
    return Object.freeze({
        threads,
        tombstones,
        activeThreadId: snapshot.activeThreadId
    }) as CommentStoreSnapshot;
}

/**
 * Generates the default options object. Pulled out so the sync can call
 * it without a circular import on `models/comments-options`.
 *
 * @hidden
 */
export interface CommentStoreOptions {
    readonly user: CommentAuthor | undefined;
    readonly now: () => Date;
    readonly idGenerator: () => string;
}

/**
 * The comments store: the PM-free thread state the sync writes and the panel
 * reads.
 *
 * @hidden
 */
export class CommentStore {
    private snapshot: CommentStoreSnapshot = createEmptySnapshot();
    private readonly options: CommentStoreOptions;

    /**
     * @param {CommentStoreOptions} options Options carrying the current user, the clock, and the id generator.
     */
    public constructor(options: CommentStoreOptions) {
        this.options = options;
    }

    /**
     * Returns the current frozen snapshot.
     *
     * @returns {CommentStoreSnapshot} The frozen read model the panel renders.
     */
    public getSnapshot(): CommentStoreSnapshot {
        return this.snapshot;
    }

    /**
     * Returns the thread record for a thread, if the store holds it.
     *
     * @param {string} threadId Id of the thread to look up.
     * @returns {StoredThread} The stored thread and its anchor, or `undefined` when the id is unknown.
     */
    public getThread(threadId: string): StoredThread | undefined {
        return this.snapshot.threads.get(threadId);
    }

    /**
     * Returns every visible thread (resolved and open), newest first. A
     * thread whose only highlight was undone is `undone` and hidden until a
     * redo brings it back.
     *
     * @returns {StoredThread[]} Visible threads ordered newest first.
     */
    public getThreads(): readonly StoredThread[] {
        return CommentStore.newestFirst(Array.from(this.snapshot.threads.values())
            .filter((entry: StoredThread): boolean => entry.anchor?.state !== 'undone'));
    }

    /**
     * Returns the soft-deleted thread for an id, if the session still holds it.
     *
     * @param {string} threadId Id of the soft-deleted thread to look up.
     * @returns {CommentThread} The tombstone copy of the thread, or `undefined` when nothing is tombstoned for the id.
     */
    public getTombstone(threadId: string): CommentThread | undefined {
        return this.snapshot.tombstones.get(threadId);
    }

    /**
     * Orders threads newest first by `createdAt`. Threads created in the same
     * millisecond keep reverse insertion order, so the latest one is on top.
     *
     * @param {StoredThread[]} entries Threads to order.
     * @returns {StoredThread[]} The same threads ordered newest first.
     */
    private static newestFirst(entries: StoredThread[]): StoredThread[] {
        return entries
            .map((entry: StoredThread, index: number): { entry: StoredThread; index: number } => ({ entry, index }))
            .sort((a: { entry: StoredThread; index: number }, b: { entry: StoredThread; index: number }): number =>
                b.entry.thread.createdAt.localeCompare(a.entry.thread.createdAt) || b.index - a.index)
            .map((item: { entry: StoredThread; index: number }): StoredThread => item.entry);
    }

    /**
     * Sets the active thread id. `null` clears the selection. Active id
     * is mirrored from the plugin's `activeThreadId` so the panel reads
     * a consistent picture.
     *
     * @param {string} id Id of the thread to mark active; `null` clears the selection.
     * @returns {void} Nothing; the frozen snapshot is replaced when the active id changes.
     */
    public setActiveThread(id: string | null): void {
        if (this.snapshot.activeThreadId === id) {
            return;
        }
        this.snapshot = freezeSnapshot({
            threads: this.snapshot.threads,
            tombstones: this.snapshot.tombstones,
            activeThreadId: id
        });
    }

    /**
     * Applies a batch of actions. Returns the previous and next snapshots
     * so the sync can diff and emit events.
     *
     * @param {CommentMutation[]} actions Mutations produced by one commit, applied in order.
     * @returns {void} Nothing; the store publishes a new frozen snapshot when the batch changed it.
     */
    public applyActions(actions: readonly CommentMutation[]): void {
        if (actions.length === 0) {
            return;
        }
        const next: Map<string, StoredThread> = new Map(this.snapshot.threads);
        for (const action of actions) {
            this.dispatchAction(action, next);
        }
        this.snapshot = freezeSnapshot({
            threads: next,
            tombstones: this.snapshot.tombstones,
            activeThreadId: this.snapshot.activeThreadId
        });
    }

    /**
     * Applies anchor-state changes from the delta. State transitions
     * are read-only on the thread data: only the `anchor.state` is
     * updated.
     *
     * @param {object} changes Ids grouped by the anchor transition the delta reported.
     * @param {string[]} changes.orphaned Ids of threads whose highlight was removed by an edit.
     * @param {string[]} changes.reattached Ids of threads whose highlight was attached again.
     * @param {string[]} changes.undone Ids of threads hidden because their creation was undone.
     * @param {string[]} changes.restored Ids of threads brought back by a redo.
     * @param {string[]} changes.dangling Ids whose anchor exists without thread data; kept for the panel banner.
     * @returns {void} Nothing; the store publishes a new frozen snapshot when an anchor state changed.
     */
    public applyAnchorChanges(changes: {
        readonly orphaned: readonly string[];
        readonly reattached: readonly string[];
        readonly undone: readonly string[];
        readonly restored: readonly string[];
        readonly dangling: readonly string[];
    }): void {
        if (
            changes.orphaned.length === 0
            && changes.reattached.length === 0
            && changes.undone.length === 0
            && changes.restored.length === 0
            && changes.dangling.length === 0
        ) {
            return;
        }
        const next: Map<string, StoredThread> = new Map(this.snapshot.threads);
        const updateOne: (id: string, state: ThreadAnchor['state']) => void = (id: string, state: ThreadAnchor['state']): void => {
            const existing: StoredThread | undefined = next.get(id);
            if (!existing || !existing.anchor) {
                return;
            }
            next.set(id, {
                thread: existing.thread,
                anchor: { ...existing.anchor, state }
            });
        };
        changes.orphaned.forEach((id: string): void => updateOne(id, 'orphaned'));
        changes.reattached.forEach((id: string): void => updateOne(id, 'attached'));
        changes.undone.forEach((id: string): void => updateOne(id, 'undone'));
        changes.restored.forEach((id: string): void => updateOne(id, 'attached'));
        // Dangling threads do not exist in the store yet; the store keeps
        // its data unchanged. The dangling list still flows through the
        // delta so the panel can show a warning banner.
        this.snapshot = freezeSnapshot({
            threads: next,
            tombstones: this.snapshot.tombstones,
            activeThreadId: this.snapshot.activeThreadId
        });
    }

    /**
     * Applies a change that came from the provider. A thread that is new to the
     * store takes the anchor from `anchors` when the plugin already tracks one, so it is attached at once.
     *
     * @param {object} change Provider notification: an upsert carrying the thread, or a delete carrying the id.
     * @param {string} change.type Kind of provider notification.
     * @param {CommentThread} change.thread Thread payload of a `threadUpserted` notification.
     * @param {string} change.threadId Thread id of a `threadDeleted` notification.
     * @param {Map} anchors Live anchors from the plugin's last commit, keyed by thread id. Optional.
     * @returns {void} Nothing; the store publishes a new frozen snapshot when the thread set changed.
     */
    public applyRemote(
        change: { readonly type: 'threadUpserted'; readonly thread: CommentThread } | { readonly type: 'threadDeleted'; readonly threadId: string },
        anchors?: ReadonlyMap<string, ThreadAnchor>
    ): void {
        const next: Map<string, StoredThread> = new Map(this.snapshot.threads);
        if (change.type === 'threadUpserted') {
            const existing: StoredThread | undefined = next.get(change.thread.id);
            if (change.thread.deletedAt) {
                next.delete(change.thread.id);
            } else {
                // A thread the store does not hold yet (a redo brought it back, or it is new) takes the
                // anchor the plugin already tracks, so it is attached at once.
                const live: ThreadAnchor | undefined = anchors ? anchors.get(change.thread.id) : undefined;
                const adopted: ThreadAnchor | null = live ? { ...live, state: 'attached' } : null;
                next.set(change.thread.id, { thread: change.thread, anchor: existing ? existing.anchor : adopted });
            }
        } else {
            next.delete(change.threadId);
        }
        this.snapshot = freezeSnapshot({
            threads: next,
            tombstones: this.snapshot.tombstones,
            activeThreadId: this.snapshot.activeThreadId
        });
    }

    /**
     * Copies the plugin's live anchors into the store so the panel can show
     * the real state. A thread with no highlight left is `orphaned`, or
     * `undone` when `hiddenIds` names it (an undo of its only highlight).
     *
     * @param {object} anchors Live anchors from the plugin, keyed by thread id.
     * @param {Set} hiddenIds Ids of threads hidden by an undo of their own highlight.
     * @returns {void} Nothing; the store publishes a new frozen snapshot when an anchor changed.
     */
    public applyAnchorSnapshot(anchors: ReadonlyMap<string, ThreadAnchor>, hiddenIds: ReadonlySet<string>): void {
        const next: Map<string, StoredThread> = new Map(this.snapshot.threads);
        let changed: boolean = false;
        next.forEach((entry: StoredThread, id: string): void => {
            const live: ThreadAnchor | undefined = anchors.get(id);
            let anchor: ThreadAnchor;
            if (live) {
                anchor = { ...live, state: 'attached' };
            } else {
                // `undone` sticks until a redo brings the highlight back.
                const stayUndone: boolean = hiddenIds.has(id) || entry.anchor?.state === 'undone';
                anchor = { threadId: id, kind: 'content', segments: [], state: stayUndone ? 'undone' : 'orphaned' };
            }
            const before: ThreadAnchor | null = entry.anchor;
            if (before && before.state === anchor.state && before.segments.length === anchor.segments.length
                && JSON.stringify(before.segments) === JSON.stringify(anchor.segments)) {
                return;
            }
            next.set(id, { thread: entry.thread, anchor });
            changed = true;
        });
        if (!changed) {
            return;
        }
        this.snapshot = freezeSnapshot({
            threads: next,
            tombstones: this.snapshot.tombstones,
            activeThreadId: this.snapshot.activeThreadId
        });
    }

    /**
     * Hydrates the store from a provider load. Existing threads with the
     * same id are replaced (the provider is the source of truth on load).
     *
     * @param {CommentThread[]} threads Threads loaded from the provider for this document.
     * @param {object} anchors Live anchors from the plugin, keyed by thread id.
     * @param {Map} anchors.entries Anchor of each thread currently present in the document. Unused.
     * @returns {void} Nothing; the store publishes a new frozen snapshot with the loaded threads.
     */
    public hydrate(threads: readonly CommentThread[], anchors: ReadonlyMap<string, ThreadAnchor>): void {
        // The provider answers asynchronously, so the user may already have added a thread
        // while it was loading. Those threads are kept; a loaded thread wins over a local
        // thread with the same id.
        const next: Map<string, StoredThread> = new Map<string, StoredThread>(this.snapshot.threads);
        for (const thread of threads) {
            next.set(thread.id, {
                thread,
                anchor: anchors.get(thread.id) ?? this.snapshot.threads.get(thread.id)?.anchor ?? null
            });
        }
        this.snapshot = freezeSnapshot({
            threads: next,
            tombstones: this.snapshot.tombstones,
            activeThreadId: this.snapshot.activeThreadId
        });
    }

    /**
     * The time of an action. Commands put `at` in the action, so replaying the same actions on two
     * stores gives the same threads. Only a hand-built action without `at` reads the store clock.
     *
     * @param {CommentMutation} action Mutation being applied.
     * @returns {string} ISO time of the action.
     */
    private stamp(action: CommentMutation): string {
        const at: unknown = action.data ? action.data['at'] : undefined;
        return typeof at === 'string' ? at : this.options.now().toISOString();
    }

    /**
     * Applies one action. Split per action kind so the sync's tests
     * can isolate the change.
     *
     * @param {CommentMutation} action Mutation to apply, dispatched on its `type`.
     * @param {Map} next Thread map the mutation is written to.
     * @returns {void} Nothing; the caller rebuilds the snapshot after the batch.
     */
    private dispatchAction(action: CommentMutation, next: Map<string, StoredThread>): void {
        switch (action.type) {
        case 'threadCreated': {
            const thread: CommentThread | undefined = (action.data as { thread?: CommentThread } | undefined)?.thread;
            const anchor: ThreadAnchor | null = (action.data as { anchor?: ThreadAnchor } | undefined)?.anchor ?? null;
            if (!thread) {
                return;
            }
            next.set(thread.id, { thread, anchor });
            return;
        }
        case 'threadResolved': {
            const existing: StoredThread | undefined = next.get(action.threadId);
            if (!existing) {
                return;
            }
            const author: CommentAuthor | undefined = (action.data as { author?: CommentAuthor } | undefined)?.author;
            const at: string | undefined = (action.data as { at?: string } | undefined)?.at;
            const updated: CommentThread = {
                ...existing.thread,
                status: 'resolved',
                resolvedBy: author ?? existing.thread.resolvedBy,
                resolvedAt: at ?? this.stamp(action),
                updatedAt: at ?? this.stamp(action)
            };
            next.set(action.threadId, { thread: updated, anchor: existing.anchor });
            return;
        }
        case 'threadReopened': {
            const existing: StoredThread | undefined = next.get(action.threadId);
            if (!existing) {
                return;
            }
            const updated: CommentThread = {
                ...existing.thread,
                status: 'open',
                resolvedBy: undefined,
                resolvedAt: undefined,
                updatedAt: this.stamp(action)
            };
            next.set(action.threadId, { thread: updated, anchor: existing.anchor });
            return;
        }
        case 'commentCreated': {
            const existing: StoredThread | undefined = next.get(action.threadId);
            const message: CommentMessage | undefined = (action.data as { message?: CommentMessage } | undefined)?.message;
            if (!existing || !message) {
                return;
            }
            const updated: CommentThread = {
                ...existing.thread,
                messages: [...existing.thread.messages, message],
                updatedAt: message.createdAt,
                version: existing.thread.version + 1
            };
            next.set(action.threadId, { thread: updated, anchor: existing.anchor });
            return;
        }
        case 'commentUpdated': {
            const existing: StoredThread | undefined = next.get(action.threadId);
            if (!existing || !action.data) {
                return;
            }
            const messageId: unknown = action.data['messageId'];
            const content: CommentContent | undefined = action.data['content'] as CommentContent | undefined;
            if (typeof messageId !== 'string' || !content) {
                return;
            }
            const now: string = this.stamp(action);
            const messages: readonly CommentMessage[] = existing.thread.messages.map(
                (m: CommentMessage): CommentMessage => m.id === messageId
                    ? { ...m, content, updatedAt: now }
                    : m
            );
            const updated: CommentThread = {
                ...existing.thread,
                messages,
                updatedAt: now,
                version: existing.thread.version + 1
            };
            next.set(action.threadId, { thread: updated, anchor: existing.anchor });
            return;
        }
        case 'commentDeleted': {
            const existing: StoredThread | undefined = next.get(action.threadId);
            if (!existing || !action.data) {
                return;
            }
            const messageId: unknown = action.data['messageId'];
            if (typeof messageId !== 'string') {
                return;
            }
            const now: string = this.stamp(action);
            const messages: readonly CommentMessage[] = existing.thread.messages.map(
                (m: CommentMessage): CommentMessage => m.id === messageId
                    ? { ...m, deletedAt: now, updatedAt: now }
                    : m
            );
            const updated: CommentThread = {
                ...existing.thread,
                messages,
                updatedAt: now,
                version: existing.thread.version + 1
            };
            next.set(action.threadId, { thread: updated, anchor: existing.anchor });
            return;
        }
        case 'threadDeleted': {
            const existing: StoredThread | undefined = next.get(action.threadId);
            if (!existing) {
                return;
            }
            const deletedAt: string = this.stamp(action);
            const tombstone: CommentThread = {
                ...existing.thread,
                deletedAt,
                updatedAt: deletedAt
            };
            next.delete(action.threadId);
            const tombstones: Map<string, CommentThread> = new Map(this.snapshot.tombstones);
            tombstones.set(action.threadId, tombstone);
            this.snapshot = freezeSnapshot({
                threads: next,
                tombstones,
                activeThreadId: this.snapshot.activeThreadId
            });
            return;
        }
        case 'threadRestored': {
            const tombstone: CommentThread | undefined = this.snapshot.tombstones.get(action.threadId);
            if (!tombstone) {
                return;
            }
            const restored: CommentThread = {
                ...tombstone,
                deletedAt: undefined,
                updatedAt: this.stamp(action)
            };
            next.set(action.threadId, { thread: restored, anchor: null });
            const tombstones: Map<string, CommentThread> = new Map(this.snapshot.tombstones);
            tombstones.delete(action.threadId);
            this.snapshot = freezeSnapshot({
                threads: next,
                tombstones,
                activeThreadId: this.snapshot.activeThreadId
            });
            return;
        }
        default:
            return;
        }
    }
}
