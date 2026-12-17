/**
 * `OfflineQueueVersionHistoryStorage` wraps a remote storage so history keeps
 * working without a connection.
 *
 * Every save or delete is written to a local mirror and to a persisted log
 * first, then sent in order. Each operation carries the whole state it writes
 * (a save is a full upsert, a delete is idempotent), so an operation can be sent
 * again, or dropped, without breaking the ones after it. The server must accept
 * the client-generated snapshot id.
 *
 * Failures:
 * - a network error, `408`, `425`, `429`, `5xx` or any other unexpected status keeps the
 *   operation and retries it with a growing delay (and at once when the browser goes online);
 * - `401` and `403` keep the operation and stop sending until `replay()` is called, for example
 *   after the app refreshed its credentials;
 * - `400`, `409`, `413`, `415` and `422` mean the server will never accept the operation: it is
 *   dropped, the mirror copy of that snapshot is refreshed from the server once no later
 *   operation for it is queued, and `whenShared` rejects for a save that was dropped.
 */
import { IndexedDbOperationLog, isHttpStatus, openDatabase } from '../../../core/extensions/persistence';
import type { OperationLog } from '../../../core/extensions/persistence';
import type { SnapshotQuery, VersionSnapshot, VersionSnapshotMetadata, VersionSnapshotPage } from '../models/types';
import { IndexedDbVersionHistoryStorage } from './indexeddb-storage';
import type {
    VersionHistoryConnectContext, VersionHistoryOperationContext, VersionHistorySaveContext,
    VersionHistoryStorage, VersionHistoryWatchHandle
} from './version-history-storage';
import type { VersionHistoryChange } from '../events';

/**
 * One queued mutation. `opId` is generated on the client, so a replay is idempotent.
 *
 * @hidden
 */
export interface QueuedSnapshotOperation {
    readonly opId: string;
    readonly seq: number;
    readonly type: 'save' | 'delete';
    readonly snapshotId: string;
    readonly snapshot?: VersionSnapshot;
    /**
     * Document the operation belongs to. Replayed against this document even if the
     * storage was reconnected to another one. Entries written before this field
     * existed replay against the currently connected document.
     */
    readonly documentId?: string;
}

/** A pending `whenShared` call. */
interface ShareWaiter {
    readonly id: string;
    readonly documentId: string | undefined;
    readonly resolve: () => void;
    readonly reject: (error: Error) => void;
}

/**
 * State reported after a replay settles.
 *
 * @public
 */
export interface OfflineSyncState {
    /** Operations sent during this replay. */
    sent: number;
    /** Operations still waiting. */
    pending: number;
    /** Message of the failure that stopped the replay, if any. */
    error?: string;
    /**
     * True when the server rejected the credentials (`401` or `403`). Sending stays stopped,
     * with every operation kept, until `replay()` is called.
     */
    authRequired?: boolean;
    /** Operations the server rejected for good during this replay. They are not sent again. */
    dropped?: number;
}

/**
 * Options for `OfflineQueueVersionHistoryStorage`.
 *
 * @public
 */
export interface OfflineQueueVersionHistoryStorageOptions {
    /** The storage that talks to the server. */
    readonly remote: VersionHistoryStorage;
    /**
     * Local mirror read when the server cannot be reached. Defaults to IndexedDB.
     *
     * @hidden
     */
    readonly local?: VersionHistoryStorage;
    /**
     * Where queued operations are persisted. Defaults to IndexedDB.
     *
     * @hidden
     */
    readonly log?: OperationLog<QueuedSnapshotOperation>;
    /**
     * Reports the connection. Defaults to `navigator.onLine`.
     *
     * @hidden
     */
    readonly isOnline?: () => boolean;
    /** Called when a replay settles. */
    readonly onSync?: (state: OfflineSyncState) => void;
    /**
     * Delay before the first retry after a failed send, doubled after every failure up to `maxMs`.
     * Defaults to 2 seconds and 1 minute.
     *
     * @hidden
     */
    readonly retry?: { readonly initialMs?: number; readonly maxMs?: number };
}

/** How a failed send is handled. */
type FailureKind = 'transient' | 'auth' | 'permanent';

/** Statuses the server answers when it will never accept the request as sent. */
const PERMANENT_STATUSES: readonly number[] = [400, 409, 413, 415, 422];

const LOG_STORE: string = 'snapshotOps';
const LOG_DATABASE: string = 'ej2-headless-version-history-queue';

/**
 * Queues mutations while offline and replays them in order on reconnect.
 *
 * @public
 */
export class OfflineQueueVersionHistoryStorage implements VersionHistoryStorage {
    private readonly remote: VersionHistoryStorage;
    private readonly local: VersionHistoryStorage;
    private readonly log: OperationLog<QueuedSnapshotOperation>;
    private readonly isOnline: () => boolean;
    private readonly onSync: ((state: OfflineSyncState) => void) | undefined;
    private seq: number = Date.now();
    private documentId: string = 'default';
    private replaying: Promise<void> | null = null;
    private onlineHandler: (() => void) | null = null;
    private waiters: ShareWaiter[] = [];
    private readonly initialDelay: number;
    private readonly maxDelay: number;
    private delay: number;
    private retryTimer: ReturnType<typeof setTimeout> | null = null;
    private authBlocked: boolean = false;
    private connected: boolean = false;
    /** Saves the server rejected for good in this session, by document and id, so a late `whenShared` rejects. */
    private readonly rejected: Map<string, Error> = new Map<string, Error>();

    /**
     * @param {OfflineQueueVersionHistoryStorageOptions} options - Remote storage plus optional mirror, log and hooks.
     *
     * @hidden
     */
    public constructor(options: OfflineQueueVersionHistoryStorageOptions) {
        this.remote = options.remote;
        this.local = options.local ?? new IndexedDbVersionHistoryStorage();
        this.log = options.log ?? new IndexedDbOperationLog<QueuedSnapshotOperation>(
            (): Promise<IDBDatabase> => openDatabase(LOG_DATABASE, 1, [{ name: LOG_STORE, keyPath: 'opId' }]), LOG_STORE
        );
        this.isOnline = options.isOnline ?? ((): boolean => typeof navigator === 'undefined' || navigator.onLine);
        this.onSync = options.onSync;
        this.initialDelay = options.retry?.initialMs ?? 2000;
        this.maxDelay = options.retry?.maxMs ?? 60000;
        this.delay = this.initialDelay;
    }

    /**
     * Shared exactly when the remote storage is: a queue over a browser-local storage is local.
     *
     * @returns {'shared' | 'local'} Who can read the bodies.
     */
    public get sharing(): 'shared' | 'local' {
        return this.remote.sharing === 'local' ? 'local' : 'shared';
    }

    /**
     * @param {VersionHistoryConnectContext} context - Document the storage serves.
     * @returns {Promise<void>} Resolves once both storages are connected and the first replay is scheduled.
     */
    public async connect(context: VersionHistoryConnectContext): Promise<void> {
        this.documentId = context.documentId;
        if (this.local.connect) {
            await this.local.connect(context);
        }
        if (this.remote.connect) {
            await this.remote.connect(context);
        }
        this.connected = true;
        if (typeof window !== 'undefined' && !this.onlineHandler) {
            this.onlineHandler = (): void => { void this.autoReplay(); };
            window.addEventListener('online', this.onlineHandler);
        }
        void this.autoReplay();
    }

    /**
     * @returns {Promise<void>} Resolves once the handler is removed and both storages are disconnected.
     */
    public async disconnect(): Promise<void> {
        this.connected = false;
        this.clearRetry();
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
     * Reads the server when online and mirrors the page locally. Falls back to the mirror otherwise.
     *
     * @param {SnapshotQuery} [query] - Page and filters.
     * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
     * @returns {Promise<VersionSnapshotPage<VersionSnapshotMetadata>>} Metadata page.
     */
    public async load(
        query?: SnapshotQuery,
        context?: VersionHistoryOperationContext
    ): Promise<VersionSnapshotPage<VersionSnapshotMetadata>> {
        const ctx: VersionHistoryOperationContext = this.context(context);
        if (this.isOnline()) {
            try {
                await this.autoReplay();
                if ((await this.pendingFor(ctx.documentId)) === 0) {
                    return await this.remote.load(query, ctx);
                }
            } catch {
                // Fall through to the mirror.
            }
        }
        return this.local.load(query, ctx);
    }

    /**
     * Reads the mirror first, then the server, and caches what the server returns.
     *
     * @param {string} id - Snapshot id.
     * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
     * @returns {Promise<VersionSnapshot | null>} Snapshot, or `null`.
     */
    public async loadById(id: string, context?: VersionHistoryOperationContext): Promise<VersionSnapshot | null> {
        const ctx: VersionHistoryOperationContext = this.context(context);
        const cached: VersionSnapshot | null = await this.local.loadById(id, ctx);
        if (cached) {
            return cached;
        }
        if (!this.isOnline()) {
            return null;
        }
        try {
            const fetched: VersionSnapshot | null = await this.remote.loadById(id, ctx);
            if (fetched) {
                await this.local.save(fetched, ctx);
            }
            return fetched;
        } catch {
            return null;
        }
    }

    /**
     * Writes the mirror and the log, then tries to send. A failed send is not an error for the caller.
     *
     * @param {VersionSnapshot} snapshot - Snapshot to store.
     * @param {VersionHistorySaveContext} [context] - Document the call belongs to.
     * @returns {Promise<VersionSnapshot>} The mirrored snapshot.
     */
    public async save(snapshot: VersionSnapshot, context?: VersionHistorySaveContext): Promise<VersionSnapshot> {
        const ctx: VersionHistoryOperationContext = this.context(context);
        const stored: VersionSnapshot = await this.local.save(snapshot, ctx);
        this.rejected.delete(rejectionKey(ctx.documentId, snapshot.id));
        await this.enqueue({ type: 'save', snapshotId: snapshot.id, snapshot: stored, documentId: ctx.documentId });
        return stored;
    }

    /**
     * @param {string} id - Snapshot id.
     * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
     * @returns {Promise<void>} Resolves once the delete is queued. Rejects when the mirror has no such id.
     */
    public async delete(id: string, context?: VersionHistoryOperationContext): Promise<void> {
        const ctx: VersionHistoryOperationContext = this.context(context);
        if (!(await this.local.loadById(id, ctx))) {
            throw new Error(`Snapshot "${id}" was not found.`);
        }
        await this.local.delete(id, ctx);
        await this.enqueue({ type: 'delete', snapshotId: id, documentId: ctx.documentId });
    }

    /**
     * How many operations are waiting to be sent.
     *
     * @returns {Promise<number>} Count of pending operations.
     */
    public async pendingCount(): Promise<number> {
        return (await this.log.all()).length;
    }

    /**
     * Sends the queued operations in order. Concurrent calls share one run. Also resumes
     * sending after the server rejected the credentials: call it once they are refreshed.
     *
     * @returns {Promise<void>} Resolves once the run completes.
     */
    public replay(): Promise<void> {
        this.authBlocked = false;
        return this.run();
    }

    /**
     * Replay started by the queue itself (connect, online, a new operation, a retry, a load).
     * Does nothing while the credentials are rejected.
     *
     * @returns {Promise<void>} Resolves once the run completes.
     */
    private autoReplay(): Promise<void> {
        return this.authBlocked ? Promise.resolve() : this.run();
    }

    private run(): Promise<void> {
        if (!this.replaying) {
            this.replaying = this.runReplay().then(
                (): void => { this.replaying = null; },
                (): void => { this.replaying = null; }
            );
        }
        return this.replaying;
    }

    /**
     * Resolves when no queued save for `id` is left, that is when the server has the body.
     * Resolves at once when nothing is queued for it. Rejects when a queued delete of the
     * same snapshot comes first, because the body will then never be shared.
     *
     * @param {string} id - Snapshot id.
     * @param {VersionHistoryOperationContext} [context] - Document the snapshot belongs to.
     * @returns {Promise<void>} Settles when the body is shared or will never be.
     */
    public whenShared(id: string, context?: VersionHistoryOperationContext): Promise<void> {
        const ctx: VersionHistoryOperationContext = this.context(context);
        const rejected: Error | undefined = this.rejected.get(rejectionKey(ctx.documentId, id));
        if (rejected) {
            return Promise.reject(rejected);
        }
        return new Promise<void>((resolve: () => void, reject: (error: Error) => void): void => {
            this.waiters.push({ id, documentId: ctx.documentId, resolve, reject });
            void this.settleWaiters();
        });
    }

    /**
     * Forwards to the remote storage's `watch()`. A no-op when the remote has none.
     *
     * @param {Function} listener - Receives server-pushed changes.
     * @param {VersionHistoryOperationContext} context - Document to watch.
     * @returns {VersionHistoryWatchHandle} Stops watching.
     */
    public watch(
        listener: (changes: readonly VersionHistoryChange[], gap?: boolean) => void,
        context: VersionHistoryOperationContext
    ): VersionHistoryWatchHandle {
        if (this.remote.watch) {
            return this.remote.watch(listener, this.context(context));
        }
        return { dispose: (): void => undefined };
    }

    private context(context?: VersionHistoryOperationContext): VersionHistoryOperationContext {
        return { documentId: context && typeof context.documentId === 'string' ? context.documentId : this.documentId };
    }

    private async pendingFor(documentId: string | undefined): Promise<number> {
        const ops: readonly QueuedSnapshotOperation[] = await this.log.all();
        return ops.filter((op: QueuedSnapshotOperation): boolean => (op.documentId ?? this.documentId) === documentId).length;
    }

    private async enqueue(op: Pick<QueuedSnapshotOperation, 'type' | 'snapshotId' | 'snapshot' | 'documentId'>): Promise<void> {
        this.seq += 1;
        await this.log.append({ ...op, opId: `${op.snapshotId}-${this.seq}`, seq: this.seq });
        if (this.isOnline() && !this.authBlocked) {
            await this.run();
        } else {
            this.onSync?.(this.authBlocked
                ? { sent: 0, pending: (await this.log.all()).length, authRequired: true }
                : { sent: 0, pending: (await this.log.all()).length });
        }
    }

    private async runReplay(): Promise<void> {
        this.clearRetry();
        let sent: number = 0;
        let dropped: number = 0;
        const ops: readonly QueuedSnapshotOperation[] = await this.log.all();
        for (let i: number = 0; i < ops.length; i++) {
            const op: QueuedSnapshotOperation = ops[parseInt(i.toString(), 10)];
            try {
                await this.send(op);
            } catch (error: unknown) {
                const kind: FailureKind = classify(error);
                if (kind === 'permanent') {
                    await this.drop(op, ops.slice(i + 1), error);
                    dropped += 1;
                    await this.settleWaiters();
                    continue;
                }
                const state: OfflineSyncState = {
                    sent,
                    pending: (await this.log.all()).length,
                    error: error instanceof Error ? error.message : String(error)
                };
                if (dropped > 0) {
                    state.dropped = dropped;
                }
                if (kind === 'auth') {
                    this.authBlocked = true;
                    state.authRequired = true;
                } else {
                    this.scheduleRetry();
                }
                this.onSync?.(state);
                return;
            }
            await this.log.remove(op.opId);
            sent += 1;
            this.delay = this.initialDelay;
            await this.settleWaiters();
        }
        const done: OfflineSyncState = { sent, pending: (await this.log.all()).length };
        if (dropped > 0) {
            done.dropped = dropped;
        }
        this.onSync?.(done);
    }

    /**
     * Removes an operation the server rejected for good. When no later operation for the
     * snapshot is queued, the mirror copy is refreshed from the server so the offline view
     * matches what the server keeps. A dropped save that no later save replaces rejects its
     * `whenShared` waiters, unless the server still holds an earlier copy of the snapshot.
     *
     * @param {QueuedSnapshotOperation} op - Rejected operation.
     * @param {QueuedSnapshotOperation[]} later - Operations queued after it.
     * @param {unknown} error - The server's answer.
     * @returns {Promise<void>} Resolves once the operation is removed and the mirror refreshed.
     */
    private async drop(op: QueuedSnapshotOperation, later: readonly QueuedSnapshotOperation[], error: unknown): Promise<void> {
        await this.log.remove(op.opId);
        const documentId: string = op.documentId ?? this.documentId;
        const same: QueuedSnapshotOperation[] = later.filter((next: QueuedSnapshotOperation): boolean =>
            next.snapshotId === op.snapshotId && (next.documentId ?? this.documentId) === documentId);
        const server: 'present' | 'absent' | 'unknown' = same.length === 0
            ? await this.refreshMirror(op.snapshotId, { documentId })
            : 'unknown';
        if (op.type === 'save' && server !== 'present' && !same.some((next: QueuedSnapshotOperation): boolean => next.type === 'save')) {
            const message: string = error instanceof Error ? error.message : String(error);
            const failure: Error = new Error(`Snapshot "${op.snapshotId}" was rejected by the server: ${message}`);
            this.rejected.set(rejectionKey(documentId, op.snapshotId), failure);
            this.waiters = this.waiters.filter((waiter: ShareWaiter): boolean => {
                if (waiter.id === op.snapshotId && waiter.documentId === documentId) {
                    waiter.reject(failure);
                    return false;
                }
                return true;
            });
        }
    }

    /**
     * Copies the server's version of one snapshot into the mirror, or removes the mirror copy
     * when the server has none. Left as it is when the server cannot be read now.
     *
     * @param {string} id - Snapshot id.
     * @param {VersionHistoryOperationContext} ctx - Document the snapshot belongs to.
     * @returns {Promise<string>} `present` or `absent` on the server, `unknown` when it cannot be read.
     */
    private async refreshMirror(id: string, ctx: VersionHistoryOperationContext): Promise<'present' | 'absent' | 'unknown'> {
        try {
            const remote: VersionSnapshot | null = await this.remote.loadById(id, ctx);
            if (remote) {
                await this.local.save(remote, ctx);
                return 'present';
            }
            if (await this.local.loadById(id, ctx)) {
                await this.local.delete(id, ctx);
            }
            return 'absent';
        } catch {
            // The mirror is refreshed by the next read of this snapshot from the server.
            return 'unknown';
        }
    }

    private scheduleRetry(): void {
        if (this.retryTimer !== null || !this.connected || !this.isOnline()) {
            return;
        }
        const delay: number = this.delay;
        this.delay = Math.min(delay * 2, this.maxDelay);
        this.retryTimer = setTimeout((): void => {
            this.retryTimer = null;
            void this.autoReplay();
        }, delay);
    }

    private clearRetry(): void {
        if (this.retryTimer !== null) {
            clearTimeout(this.retryTimer);
            this.retryTimer = null;
        }
    }

    /**
     * Settles every `whenShared` waiter whose snapshot has no queued save left.
     *
     * @returns {Promise<void>} Resolves once the waiters are checked.
     */
    private async settleWaiters(): Promise<void> {
        if (this.waiters.length === 0) {
            return;
        }
        let ops: readonly QueuedSnapshotOperation[];
        try {
            ops = await this.log.all();
        } catch {
            // The log cannot be read now; the next replay checks again.
            return;
        }
        this.waiters = this.waiters.filter((waiter: ShareWaiter): boolean => {
            const first: QueuedSnapshotOperation | undefined = ops.filter((op: QueuedSnapshotOperation): boolean =>
                op.snapshotId === waiter.id && (op.documentId ?? this.documentId) === waiter.documentId)[0];
            if (!first) {
                waiter.resolve();
                return false;
            }
            if (first.type === 'delete') {
                waiter.reject(new Error(`Snapshot "${waiter.id}" was deleted before it reached the server.`));
                return false;
            }
            return true;
        });
    }

    private async send(op: QueuedSnapshotOperation): Promise<void> {
        const ctx: VersionHistoryOperationContext = { documentId: op.documentId ?? this.documentId };
        if (op.type === 'save' && op.snapshot) {
            await this.remote.save(op.snapshot, ctx);
            return;
        }
        try {
            await this.remote.delete(op.snapshotId, ctx);
        } catch (error: unknown) {
            // A snapshot the server no longer has is already deleted.
            if (!isHttpStatus(error, 404)) {
                throw error;
            }
        }
    }
}

/**
 * Sorts a failed send: retry later, wait for new credentials, or drop it.
 *
 * @param {unknown} error - What the remote storage threw.
 * @returns {FailureKind} How to handle the failure.
 */
function classify(error: unknown): FailureKind {
    const status: unknown = typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'HttpError'
        ? (error as { status?: unknown }).status
        : undefined;
    if (status === 401 || status === 403) {
        return 'auth';
    }
    return typeof status === 'number' && PERMANENT_STATUSES.indexOf(status) !== -1 ? 'permanent' : 'transient';
}

/**
 * @param {string | undefined} documentId - Document of the snapshot.
 * @param {string} id - Snapshot id.
 * @returns {string} Key of a rejected save.
 */
function rejectionKey(documentId: string | undefined, id: string): string {
    return String(documentId) + '\u0000' + id;
}
