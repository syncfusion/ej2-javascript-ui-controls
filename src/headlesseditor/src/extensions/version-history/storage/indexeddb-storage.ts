/**
 * IndexedDB-backed version history storage.
 *
 * Metadata and document bodies live in separate object stores, so listing
 * never reads a body. A save or delete touches both stores in one
 * transaction.
 */
import { openDatabase, request, transactionDone } from '../../../core/extensions/persistence';
import type { SnapshotQuery, VersionSnapshot, VersionSnapshotMetadata, VersionSnapshotPage } from '../models/types';
import { pageMetadata } from './query';
import { toMetadata } from '../models/metadata';
import type {
    VersionHistoryConnectContext, VersionHistoryOperationContext, VersionHistorySaveContext, VersionHistoryStorage
} from './version-history-storage';

/** Object store that holds `VersionSnapshotMetadata` plus `documentId`, keyed by `id`. */
export const SNAPSHOT_META_STORE: string = 'snapshotMeta';
/** Object store that holds `{ id, document }`, keyed by `id`. */
export const SNAPSHOT_BODY_STORE: string = 'snapshotBodies';

/** Default database name. Differs from comments so the two schemas never collide. */
const DEFAULT_DATABASE: string = 'ej2-headless-version-history';

interface MetaRecord extends VersionSnapshotMetadata {
    documentId: string;
}

/**
 * Keeps snapshots in the browser so history survives a reload.
 *
 * Records are filtered by document. Each call uses the `documentId` in its
 * operation context, so one instance can serve several editors and a call that
 * finishes after a reconnect still reads or writes the document it started for.
 * Without a context, the id from the latest `connect` is used.
 *
 * The database handle is shared and closed when the last connection is released.
 *
 * The database is per browser profile, so the storage is `local`: use it for an editor
 * without collaboration. A collaborative editor needs a shared storage such as
 * `OfflineQueueVersionHistoryStorage` over `RemoteVersionHistoryStorage`.
 *
 * @public
 */
export class IndexedDbVersionHistoryStorage implements VersionHistoryStorage {
    /** Bodies stay in this browser profile. */
    public readonly sharing: 'shared' | 'local' = 'local';
    private readonly databaseName: string;
    private documentId: string = 'default';
    private db: Promise<IDBDatabase> | null = null;
    private connections: number = 0;

    /**
     * @param {string} [databaseName] - IndexedDB database name. Defaults to `ej2-headless-version-history`.
     *
     * @hidden
     */
    public constructor(databaseName: string = DEFAULT_DATABASE) {
        this.databaseName = databaseName;
    }

    /**
     * @param {VersionHistoryConnectContext} context - Document the storage serves.
     * @returns {Promise<void>} Resolves once the database is open.
     */
    public async connect(context: VersionHistoryConnectContext): Promise<void> {
        this.documentId = context.documentId;
        this.connections++;
        await this.open();
    }

    /**
     * Releases one connection. The handle is closed when no connection is left.
     *
     * @returns {Promise<void>} Resolves once the connection is released.
     */
    public async disconnect(): Promise<void> {
        this.connections = Math.max(0, this.connections - 1);
        if (this.connections > 0 || !this.db) {
            return;
        }
        const pending: Promise<IDBDatabase> = this.db;
        this.db = null;
        try {
            (await pending).close();
        } catch {
            // The database never opened; nothing to close.
        }
    }

    /**
     * @param {SnapshotQuery} [query] - Page and filters.
     * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
     * @returns {Promise<VersionSnapshotPage<VersionSnapshotMetadata>>} Metadata page, no bodies.
     */
    public async load(
        query?: SnapshotQuery,
        context?: VersionHistoryOperationContext
    ): Promise<VersionSnapshotPage<VersionSnapshotMetadata>> {
        const documentId: string = this.resolve(context);
        const db: IDBDatabase = await this.open();
        const rows: MetaRecord[] = await request(db.transaction(SNAPSHOT_META_STORE, 'readonly').objectStore(SNAPSHOT_META_STORE).getAll());
        const own: VersionSnapshotMetadata[] = rows
            .filter((row: MetaRecord): boolean => row.documentId === documentId)
            .map(toMetadata);
        return pageMetadata(own, query);
    }

    /**
     * @param {string} id - Snapshot id.
     * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
     * @returns {Promise<VersionSnapshot | null>} Snapshot with its document, or `null`.
     */
    public async loadById(id: string, context?: VersionHistoryOperationContext): Promise<VersionSnapshot | null> {
        const documentId: string = this.resolve(context);
        const db: IDBDatabase = await this.open();
        const tx: IDBTransaction = db.transaction([SNAPSHOT_META_STORE, SNAPSHOT_BODY_STORE], 'readonly');
        const meta: MetaRecord | undefined = await request(tx.objectStore(SNAPSHOT_META_STORE).get(id));
        if (!meta || meta.documentId !== documentId) {
            return null;
        }
        const body: { id: string; document: VersionSnapshot['document'] } | undefined =
            await request(tx.objectStore(SNAPSHOT_BODY_STORE).get(id));
        if (!body) {
            return null;
        }
        const snapshot: VersionSnapshot = toMetadata(meta) as VersionSnapshot;
        snapshot.document = body.document;
        return snapshot;
    }

    /**
     * @param {VersionSnapshot} snapshot - Snapshot to insert or replace.
     * @param {VersionHistorySaveContext} [context] - Document the call belongs to.
     * @returns {Promise<VersionSnapshot>} The stored snapshot.
     */
    public async save(snapshot: VersionSnapshot, context?: VersionHistorySaveContext): Promise<VersionSnapshot> {
        const documentId: string = this.resolve(context);
        const db: IDBDatabase = await this.open();
        const tx: IDBTransaction = db.transaction([SNAPSHOT_META_STORE, SNAPSHOT_BODY_STORE], 'readwrite');
        const meta: MetaRecord = { ...toMetadata(snapshot), documentId: documentId };
        tx.objectStore(SNAPSHOT_META_STORE).put(meta);
        tx.objectStore(SNAPSHOT_BODY_STORE).put({ id: snapshot.id, document: snapshot.document });
        await transactionDone(tx);
        return snapshot;
    }

    /**
     * @param {string} id - Snapshot id.
     * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
     * @returns {Promise<void>} Resolves once removed. Rejects with `not-found` when the id is missing.
     */
    public async delete(id: string, context?: VersionHistoryOperationContext): Promise<void> {
        await this.deleteMany([id], context);
    }

    /**
     * Deletes every id in one transaction. Rejects, and deletes nothing, when any id is missing.
     *
     * @param {string[]} ids - Snapshot ids.
     * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
     * @returns {Promise<void>} Resolves once all are removed.
     */
    public async deleteMany(ids: readonly string[], context?: VersionHistoryOperationContext): Promise<void> {
        const documentId: string = this.resolve(context);
        const db: IDBDatabase = await this.open();
        const tx: IDBTransaction = db.transaction([SNAPSHOT_META_STORE, SNAPSHOT_BODY_STORE], 'readwrite');
        const metaStore: IDBObjectStore = tx.objectStore(SNAPSHOT_META_STORE);
        for (const id of ids) {
            const meta: MetaRecord | undefined = await request(metaStore.get(id));
            if (!meta || meta.documentId !== documentId) {
                tx.abort();
                throw new Error(`Snapshot "${id}" was not found.`);
            }
            metaStore.delete(id);
            tx.objectStore(SNAPSHOT_BODY_STORE).delete(id);
        }
        await transactionDone(tx);
    }

    /**
     * @param {VersionHistoryOperationContext} [context] - Call context.
     * @returns {string} Document the call belongs to.
     */
    private resolve(context?: VersionHistoryOperationContext): string {
        return context && typeof context.documentId === 'string' ? context.documentId : this.documentId;
    }

    /**
     * Opens the database on first use and reuses the handle.
     *
     * @returns {Promise<IDBDatabase>} The cached database promise.
     */
    private open(): Promise<IDBDatabase> {
        if (!this.db) {
            this.db = openDatabase(this.databaseName, 1, [
                { name: SNAPSHOT_META_STORE, keyPath: 'id' },
                { name: SNAPSHOT_BODY_STORE, keyPath: 'id' }
            ]);
        }
        return this.db;
    }
}
