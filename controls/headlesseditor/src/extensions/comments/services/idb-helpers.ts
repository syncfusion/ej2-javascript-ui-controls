/**
 * IndexedDB plumbing for the comments persistence providers.
 *
 * Both `IndexedDbCommentProvider` and `IndexedDbOperationLog` open the same
 * database (default `ej2-headless-comments`). `threads` holds `CommentThread`
 * records keyed by `id`; `ops` holds `QueuedOperation` records keyed by `opId`.
 * The generic primitives live in `core/extensions/persistance`.
 */
import { request, openDatabase as openSharedDatabase } from '../../../core/extensions/persistence';

export { request };

/***
 * Object store name that holds `CommentThread` records, keyed by `id`.
 *
 * @internal
 */
export const THREADS_STORE: string = 'threads';

/***
 * Object store name that holds `QueuedOperation` records, keyed by `opId`.
 *
 * @internal
 */
export const OPS_STORE: string = 'ops';

/**
 * Opens the comments database, creating the stores on first use.
 *
 * @param {string} name The database name.
 * @returns {Promise} A promise that resolves with the opened `IDBDatabase`.
 * @internal
 */
export function openDatabase(name: string): Promise<IDBDatabase> {
    return openSharedDatabase(name, 1, [
        { name: THREADS_STORE, keyPath: 'id' },
        { name: OPS_STORE, keyPath: 'opId' }
    ]);
}
