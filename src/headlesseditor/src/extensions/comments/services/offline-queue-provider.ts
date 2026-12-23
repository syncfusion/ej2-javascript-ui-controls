/**
 * `OfflineQueueProvider` wraps a remote `CommentProvider` so the editor
 * keeps working without a connection.
 *
 * Why it exists: the editor must accept edits whether the comments server
 * is reachable or not. A queued operation is written to a local copy and
 * to the log first, then the remote provider is called. A failed send
 * leaves the entry in the log; a later replay sends it once, in order.
 *
 * Conflict rules on replay: thread status is decided by the
 * server; a thread deleted elsewhere wins over a later edit; a reply to a
 * thread that no longer exists is reported as `THREAD_DELETED`.
 *
 * How it is used: `CommentSync` calls the queue as if it were any other
 * provider. Hosts without a server can pass a local-only remote (the queue
 * still keeps a local copy). The browser's `online` event triggers a
 * replay; callers can also call `replay()` directly.
 */
import type { CommentThread } from '../models/thread';
import type { CommentProvider, ProviderCapabilities, ProviderChange, ProviderConnectContext } from './comment-provider';
import { IndexedDbCommentProvider } from './indexeddb-comment-provider';
import { IndexedDbOperationLog } from './operation-log';
import type { OperationLog, QueuedOperation } from './operation-log';

/**
 * Options for `OfflineQueueProvider`.
 *
 * @public
 */
export interface OfflineQueueOptions {
    /** The provider that talks to the server. */
    readonly remote: CommentProvider;
    /**
     * A local copy of the threads, read when the server cannot be reached.
     *
     * @hidden
     */
    readonly local?: CommentProvider;
    /**
     * Where queued operations are persisted.
     *
     * @hidden
     */
    readonly log?: OperationLog;
    /**
     * Reports the connection. Defaults to `navigator.onLine`.
     *
     * @hidden
     */
    readonly isOnline?: () => boolean;
    /** Called when a replay settles, with how many operations were sent and how many remain. */
    readonly onSync?: (state: { sent: number; pending: number; error?: string }) => void;
}

/**
 * `CommentProvider` implementation that queues mutations while offline and
 * replays them in order on reconnect.
 *
 * The class is wired with three collaborating pieces: a `remote` provider
 * (the server), a `local` provider (the browser's mirror so an offline
 * start has data), and a `log` (the queue of pending mutations). Each
 * mutation goes to the local copy and the log first, then to the remote.
 * Concurrent replays share a single in-flight run.
 *
 * @public
 */
export class OfflineQueueProvider implements CommentProvider {
    /** Stable identifier used in diagnostics. */
    public readonly id: string = 'offline-queue';
    /** Has the queue, so the editor keeps working when the server is unreachable. */
    public readonly capabilities: ProviderCapabilities = { realtime: false, offline: true };
    private readonly remote: CommentProvider;
    private readonly local: CommentProvider;
    private readonly log: OperationLog;
    private readonly isOnline: () => boolean;
    private readonly onSync: ((state: { sent: number; pending: number; error?: string }) => void) | undefined;
    /** Monotonic sequence number used to order queued operations. `Date.now()` is a sufficient seed. */
    private seq: number = Date.now();
    /** A single in-flight replay run; subsequent calls join the same promise. */
    private replaying: Promise<void> | null = null;
    /** Handler attached to `window.online`; cleared in `disconnect`. */
    private onlineHandler: (() => void) | null = null;

    /**
     * @param {OfflineQueueOptions} options The connection options for the offline queue provider.
     *
     * @hidden
     */
    public constructor(options: OfflineQueueOptions) {
        this.remote = options.remote;
        this.local = options.local ?? new IndexedDbCommentProvider();
        this.log = options.log ?? new IndexedDbOperationLog();
        this.isOnline = options.isOnline ?? ((): boolean => typeof navigator === 'undefined' || navigator.onLine);
        this.onSync = options.onSync;
    }

    /**
     * Opens the local and remote connections, hooks the browser's `online`
     * event, and triggers an initial replay.
     *
     * @param {ProviderConnectContext} context Connect context propagated to the underlying providers.
     * @returns {Promise<void>} A promise that resolves once both providers are connected and the first replay is scheduled.
     */
    public async connect(context: ProviderConnectContext): Promise<void> {
        if (this.local.connect) {
            await this.local.connect(context);
        }
        if (this.remote.connect) {
            await this.remote.connect(context);
        }
        if (typeof window !== 'undefined') {
            this.onlineHandler = (): void => { void this.replay(); };
            window.addEventListener('online', this.onlineHandler);
        }
        void this.replay();
    }

    /**
     * Removes the `online` handler and disconnects both the local and
     * remote providers.
     *
     * @returns {Promise<void>} A promise that resolves once the handler is removed and both providers are disconnected.
     */
    public async disconnect(): Promise<void> {
        if (this.onlineHandler && typeof window !== 'undefined') {
            window.removeEventListener('online', this.onlineHandler);
            this.onlineHandler = null;
        }
        if (this.local.disconnect) {
            await this.local.disconnect();
        }
        if (this.remote.disconnect) {
            await this.remote.disconnect();
        }
    }

    /**
     * Returns the threads for one document. Tries the server when online
     * (after replaying pending operations), and falls back to the local
     * copy when the server cannot be reached.
     *
     * @param {string} documentId Document whose threads are loaded.
     * @returns {CommentThread[]} Threads read from the server when online, otherwise the local copy.
     */
    public async loadThreads(documentId: string): Promise<readonly CommentThread[]> {
        if (this.isOnline()) {
            try {
                await this.replay();
                const threads: readonly CommentThread[] = await this.remote.loadThreads(documentId);
                // The local copy mirrors the server so the next offline start has data.
                for (const thread of threads) {
                    await this.local.updateThread(thread);
                }
                return threads;
            } catch {
                // Fall through to the local copy.
            }
        }
        return this.local.loadThreads(documentId);
    }

    /**
     * Queues a thread creation. Returns the thread so the caller can render it.
     *
     * @param {CommentThread} thread New thread being created.
     * @returns {Promise<CommentThread>} The same thread once it is persisted.
     */
    public async createThread(thread: CommentThread): Promise<CommentThread> {
        return this.enqueue('create', thread.id, thread);
    }

    /**
     * Queues a thread update. `baseVersion` is forwarded for conflict detection.
     *
     * @param {CommentThread} thread Thread being updated.
     * @param {number} baseVersion Base version known to the caller, used for conflict detection. Optional.
     * @returns {Promise<CommentThread>} The same thread once the update is queued.
     */
    public async updateThread(thread: CommentThread, baseVersion?: number): Promise<CommentThread> {
        return this.enqueue('update', thread.id, thread, baseVersion);
    }

    /**
     * Queues a thread soft-delete.
     *
     * @param {string} threadId Id of the thread to soft-delete.
     * @returns {Promise<void>} A promise that resolves once the soft-delete is queued.
     */
    public async deleteThread(threadId: string): Promise<void> {
        await this.enqueue('delete', threadId);
    }

    /**
     * Queues a thread hard-delete.
     *
     * @param {string} threadId Id of the thread to hard-delete.
     * @returns {Promise<void>} A promise that resolves once the hard-delete is queued.
     */
    public async purgeThread(threadId: string): Promise<void> {
        await this.enqueue('purge', threadId);
    }

    /**
     * Subscribes to remote notifications by forwarding to the underlying
     * remote provider. Local-only mutations do not produce notifications.
     *
     * @param {Function} listener Subscriber invoked with each remote change.
     * @returns {Function} Unsubscribe function returned by the underlying remote provider.
     */
    public subscribe(listener: (change?: ProviderChange) => void): () => void {
        return this.remote.subscribe(listener);
    }

    /**
     * How many operations are waiting to be sent.
     *
     * @returns {Promise<number>} Count of operations still pending in the log.
     */
    public async pendingCount(): Promise<number> {
        return (await this.log.all()).length;
    }

    /**
     * Sends the queued operations in order. Safe to call at any time;
     * concurrent calls share one run.
     *
     * @returns {Promise<void>} A promise that resolves once the current replay run completes.
     */
    public replay(): Promise<void> {
        if (!this.replaying) {
            this.replaying = this.runReplay().then(
                (): void => { this.replaying = null; },
                (): void => { this.replaying = null; }
            );
        }
        return this.replaying;
    }

    /**
     * Updates the local mirror, appends a queued operation, and tries to
     * replay. A failed replay is not an error for the caller: the entry
     * stays in the log for the next attempt.
     *
     * @param {string} type Operation kind (create, update, delete, purge).
     * @param {string} threadId Id of the thread being mutated.
     * @param {CommentThread} thread Full thread payload for create/update. Optional.
     * @param {number} baseVersion Caller's known version for conflict detection. Optional.
     * @returns {Promise<CommentThread>} The thread that was queued (or a minimal placeholder for delete/purge).
     */
    private async enqueue(type: QueuedOperation['type'], threadId: string, thread?: CommentThread, baseVersion?: number): Promise<CommentThread> {
        // The local copy is updated first so the editor sees its own change at once.
        if (thread) {
            await this.local.updateThread(thread);
        } else if (type === 'delete') {
            await this.local.deleteThread(threadId);
        } else if (type === 'purge') {
            await this.local.purgeThread(threadId);
        }
        this.seq += 1;
        await this.log.append({
            opId: `${threadId}-${this.seq}`,
            seq: this.seq,
            type,
            threadId,
            thread,
            baseVersion,
            createdAt: new Date().toISOString()
        });
        if (this.isOnline()) {
            // A failure here is not an error for the caller: the log keeps the operation.
            await this.replay();
        } else {
            this.onSync?.({ sent: 0, pending: (await this.log.all()).length });
        }
        return thread ?? ({ id: threadId } as CommentThread);
    }

    /**
     * Walks the log once. The first failure stops the run, keeping order:
     * later operations stay in the log and the next replay tries them
     * from where this one stopped.
     *
     * @returns {Promise<void>} A promise that resolves once the log is drained or the first failure short-circuits the run.
     */
    private async runReplay(): Promise<void> {
        let sent: number = 0;
        const ops: readonly QueuedOperation[] = await this.log.all();
        for (const op of ops) {
            try {
                await this.send(op);
            } catch (error: unknown) {
                this.onSync?.({
                    sent,
                    pending: (await this.log.all()).length,
                    error: error instanceof Error ? error.message : String(error)
                });
                return; // keep order: stop at the first failure and retry later
            }
            await this.log.remove(op.opId);
            sent += 1;
        }
        this.onSync?.({ sent, pending: 0 });
    }

    /**
     * Maps a queued operation to the matching `CommentProvider` call.
     *
     * @param {QueuedOperation} op Operation to dispatch to the underlying provider.
     * @returns {Promise<void>} A promise that resolves once the remote call completes.
     */
    private async send(op: QueuedOperation): Promise<void> {
        switch (op.type) {
        case 'create':
        case 'update':
            if (op.thread) {
                await this.remote.updateThread(op.thread, op.baseVersion);
            }
            return;
        case 'delete':
            await this.remote.deleteThread(op.threadId);
            return;
        case 'purge':
            await this.remote.purgeThread(op.threadId);
            return;
        }
    }
}
