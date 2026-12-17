/**
 * Persisted queue of mutations that still have to reach a server.
 *
 * Features describe their own record type. A record needs a client-generated
 * `opId` (so replays are idempotent) and a `seq` (so replays keep order).
 */
import { request } from './idb';

/**
 * Minimum shape of a queued record.
 *
 * @hidden
 */
export interface QueuedRecord {
    readonly opId: string;
    readonly seq: number;
}

/**
 * Where queued records are kept.
 *
 * @hidden
 */
export interface OperationLog<T extends QueuedRecord> {
    append(op: T): Promise<void>;
    all(): Promise<readonly T[]>;
    remove(opId: string): Promise<void>;
}

/**
 * Log backed by one IndexedDB object store.
 *
 * @hidden
 */
export class IndexedDbOperationLog<T extends QueuedRecord> implements OperationLog<T> {
    private db: Promise<IDBDatabase> | null = null;
    private readonly openDb: () => Promise<IDBDatabase>;
    private readonly storeName: string;

    /**
     * @param {Function} openDb Opens (and caches nothing about) the database that holds the store.
     * @param {string} storeName Object store that holds the records, keyed by `opId`.
     */
    public constructor(openDb: () => Promise<IDBDatabase>, storeName: string) {
        this.openDb = openDb;
        this.storeName = storeName;
    }

    /**
     * @param {QueuedRecord} op Record to store. The same `opId` overwrites.
     * @returns {Promise} Resolves once stored.
     */
    public async append(op: T): Promise<void> {
        await request((await this.store('readwrite')).put(op));
    }

    /**
     * @returns {Promise} Every record, oldest `seq` first.
     */
    public async all(): Promise<readonly T[]> {
        const ops: T[] = await request((await this.store('readonly')).getAll());
        return ops.sort((a: T, b: T): number => a.seq - b.seq);
    }

    /**
     * @param {string} opId Record to remove.
     * @returns {Promise} Resolves once removed.
     */
    public async remove(opId: string): Promise<void> {
        await request((await this.store('readwrite')).delete(opId));
    }

    /**
     * @param {IDBTransactionMode} mode Transaction mode.
     * @returns {Promise} The object store opened in `mode`.
     */
    private async store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
        if (!this.db) {
            this.db = this.openDb();
        }
        return (await this.db).transaction(this.storeName, mode).objectStore(this.storeName);
    }
}

/**
 * In-memory log for tests and hosts without IndexedDB.
 *
 * @hidden
 */
export class MemoryOperationLog<T extends QueuedRecord> implements OperationLog<T> {
    private readonly ops: Map<string, T> = new Map<string, T>();

    /**
     * @param {QueuedRecord} op Record to store. The same `opId` overwrites.
     * @returns {Promise} Resolves once stored.
     */
    public async append(op: T): Promise<void> {
        this.ops.set(op.opId, op);
    }

    /**
     * @returns {Promise} Every record, oldest `seq` first.
     */
    public async all(): Promise<readonly T[]> {
        return Array.from(this.ops.values()).sort((a: T, b: T): number => a.seq - b.seq);
    }

    /**
     * @param {string} opId Record to remove.
     * @returns {Promise} Resolves once removed.
     */
    public async remove(opId: string): Promise<void> {
        this.ops.delete(opId);
    }
}
