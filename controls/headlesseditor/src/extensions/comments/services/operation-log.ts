/**
 * Operation log used by `OfflineQueueProvider`.
 *
 * Why this exists: when the server cannot be reached, the editor still has
 * to keep working, and the user-issued mutations must be sent once, in
 * order, when the connection returns. This module describes one persisted
 * record (`QueuedOperation`), the contract a log must satisfy
 * (`OperationLog`), and two concrete implementations: an IndexedDB-backed
 * log for the browser and an in-memory log for tests and hosts without
 * IndexedDB.
 */
import type { CommentThread } from '../models/thread';
import { IndexedDbOperationLog as SharedIndexedDbOperationLog, MemoryOperationLog as SharedMemoryOperationLog } from '../../../core/extensions/persistence';
import type { OperationLog as SharedOperationLog } from '../../../core/extensions/persistence';
import { openDatabase, OPS_STORE } from './idb-helpers';

/**
 * One persisted mutation. `opId` is generated on the client, so a replay is idempotent.
 *
 * @hidden
 */
export interface QueuedOperation {
    readonly opId: string;
    readonly seq: number;
    readonly type: 'create' | 'update' | 'delete' | 'purge';
    readonly threadId: string;
    readonly thread?: CommentThread;
    readonly baseVersion?: number;
    readonly createdAt: string;
}

/**
 * Where the operation log is kept. Defaults to IndexedDB.
 *
 * @hidden
 */
export type OperationLog = SharedOperationLog<QueuedOperation>;

/**
 * `OperationLog` implementation backed by IndexedDB.
 *
 * `OfflineQueueProvider` reads the log on `replay`, removes each entry as the
 * server accepts it, and appends every new mutation. Entries survive a reload.
 *
 * @hidden
 */
export class IndexedDbOperationLog extends SharedIndexedDbOperationLog<QueuedOperation> {
    /**
     * @param {string} databaseName The IndexedDB database name. Defaults to
     *   `ej2-headless-comments`, so it shares the database with `IndexedDbCommentProvider`.
     */
    public constructor(databaseName: string = 'ej2-headless-comments') {
        super((): Promise<IDBDatabase> => openDatabase(databaseName), OPS_STORE);
    }
}

/**
 * In-memory `OperationLog`, for tests and hosts without IndexedDB.
 *
 * @hidden
 */
export class MemoryOperationLog extends SharedMemoryOperationLog<QueuedOperation> {}
