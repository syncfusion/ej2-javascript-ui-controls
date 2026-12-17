/**
 * Persistent `CommentProvider` that keeps threads in the browser.
 *
 * Lives in the comments persistence flow as the default backing store: a
 * reload of the page finds every thread again, and the editor rebuilds its
 * highlights from the saved anchors. `CommentSync` calls this provider when
 * the editor is ready; the demo editor wires it up so the comments panel
 * survives a reload.
 *
 * The implementation stores one record per thread keyed by `id` in the
 * `threads` object store. All documents share that store; `loadThreads`
 * filters by `documentId`. `deleteThread` is a soft-delete (it sets
 * `deletedAt`); `purgeThread` removes the record for good.
 */
import type { CommentThread } from '../models/thread';
import type { CommentProvider, ProviderCapabilities, ProviderChange } from './comment-provider';
import { request, openDatabase, THREADS_STORE } from './idb-helpers';

/**
 * `CommentProvider` implementation backed by IndexedDB.
 *
 * Why it exists: hosts that do not have their own comment server still want
 * comments to survive a reload. The provider keeps every thread in the
 * browser and notifies subscribers on every write so other tabs stay in
 * sync.
 *
 * How it is used: `CommentSync` calls `loadThreads` once on hydrate and
 * then routes every `applyCommit` action through this provider's
 * `createThread` / `updateThread` / `deleteThread` / `purgeThread`.
 * `OfflineQueueProvider` uses it as the local copy when it falls back to
 * the browser.
 *
 * @public
 */
export class IndexedDbCommentProvider implements CommentProvider {
    /** Stable identifier used in diagnostics and in `subscribe` notifications. */
    public readonly id: string = 'indexeddb';
    /** Pure browser storage: no realtime channel, no offline queue. */
    public readonly capabilities: ProviderCapabilities = { realtime: false, offline: false };
    private readonly databaseName: string;
    private db: Promise<IDBDatabase> | null = null;
    private readonly listeners: Set<(change?: ProviderChange) => void> = new Set<(change?: ProviderChange) => void>();

    /**
     * @param {string} databaseName The IndexedDB database name. Defaults to
     *   `ej2-headless-comments`. Pass a project-specific name when more than
     *   one editor instance shares the browser.
     *
     * @hidden
     */
    public constructor(databaseName: string = 'ej2-headless-comments') {
        this.databaseName = databaseName;
    }

    /**
     * Opens the underlying database eagerly so the first write does not
     * stall. Required by the `CommentProvider` contract.
     *
     * @param {object} _context Connect context carrying the active documentId.
     * @param {string} _context.documentId Document id the provider is being opened for.
     * @returns {Promise<void>} A promise that resolves once the database is open.
     */
    public async connect(_context: { readonly documentId: string }): Promise<void> {
        await this.open();
    }

    /**
     * Closes the cached database handle. Safe to call even when no
     * connection was opened.
     *
     * @returns {Promise<void>} A promise that resolves once the database is closed.
     */
    public async disconnect(): Promise<void> {
        if (this.db) {
            (await this.db).close();
            this.db = null;
        }
    }

    /**
     * Loads every thread for one document, omitting soft-deleted ones. A
     * thread survives a reload only if its `documentId` matches and its
     * `deletedAt` is unset.
     *
     * @param {string} documentId Document whose threads are loaded.
     * @returns {CommentThread[]} Non-deleted threads for the document.
     */
    public async loadThreads(documentId: string): Promise<readonly CommentThread[]> {
        const all: CommentThread[] = await request((await this.store('readonly')).getAll());
        return all.filter((thread: CommentThread): boolean => thread.documentId === documentId && !thread.deletedAt);
    }

    /**
     * Persists a new thread. `CommentSync` writes the full record (not the
     * message-level diff), so a replay of a queued create lands here too.
     *
     * @param {CommentThread} thread Thread being persisted.
     * @returns {CommentThread} The same thread once it has been written.
     */
    public async createThread(thread: CommentThread): Promise<CommentThread> {
        await request((await this.store('readwrite')).put(thread));
        this.notify();
        return thread;
    }

    /**
     * Persists an updated thread. The store keeps only the latest version;
     * conflict resolution is the caller's job (the offline queue uses
     * `baseVersion`).
     *
     * @param {CommentThread} thread Thread being updated.
     * @returns {CommentThread} The same thread once the updated record has been written.
     */
    public async updateThread(thread: CommentThread): Promise<CommentThread> {
        await request((await this.store('readwrite')).put(thread));
        this.notify();
        return thread;
    }

    /**
     * Soft-deletes a thread by stamping `deletedAt`. `loadThreads` skips
     * soft-deleted records; `purgeThread` removes them.
     *
     * @param {string} threadId Id of the thread to soft-delete.
     * @returns {Promise<void>} A promise that resolves once the soft-delete is written (no-op if the thread is missing).
     */
    public async deleteThread(threadId: string): Promise<void> {
        const existing: CommentThread | undefined = await request((await this.store('readonly')).get(threadId));
        if (existing) {
            await request((await this.store('readwrite')).put({ ...existing, deletedAt: new Date().toISOString() }));
            this.notify();
        }
    }

    /**
     * Hard-deletes a thread. Used by the cleanup path when a soft-deleted
     * thread must disappear completely.
     *
     * @param {string} threadId Id of the thread to hard-delete.
     * @returns {Promise<void>} A promise that resolves once the record is removed.
     */
    public async purgeThread(threadId: string): Promise<void> {
        await request((await this.store('readwrite')).delete(threadId));
        this.notify();
    }

    /**
     * Subscribes to write notifications. Returns the function that removes
     * the listener; the listener fires after every successful mutation.
     *
     * @param {Function} listener Subscriber invoked after every successful mutation.
     * @returns {Function} Function that removes the listener when called.
     */
    public subscribe(listener: (change?: ProviderChange) => void): () => void {
        this.listeners.add(listener);
        return (): void => { this.listeners.delete(listener); };
    }

    /**
     * Lazy-opens the database and caches the promise for subsequent calls.
     *
     * @returns {Promise<IDBDatabase>} The cached database promise.
     */
    private open(): Promise<IDBDatabase> {
        if (!this.db) {
            this.db = openDatabase(this.databaseName);
        }
        return this.db;
    }

    /**
     * Opens a transaction on the `threads` store in `mode` (`readonly` or `readwrite`).
     *
     * @param {string} mode Transaction mode accepted by `IDBDatabase.transaction`.
     * @returns {Promise<IDBObjectStore>} Object store handle bound to the configured threads store.
     */
    private async store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
        return (await this.open()).transaction(THREADS_STORE, mode).objectStore(THREADS_STORE);
    }

    /**
     * Fires every listener registered through `subscribe`.
     *
     * @returns {void}
     */
    private notify(): void {
        this.listeners.forEach((listener: (change?: ProviderChange) => void): void => { listener(); });
    }
}
