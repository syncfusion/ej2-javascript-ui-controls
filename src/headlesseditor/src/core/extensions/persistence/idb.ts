/**
 * Shared IndexedDB plumbing for extension persistence providers.
 *
 * Nothing here knows about a feature. Each feature passes its own database
 * name, schema version and object stores.
 */

/**
 * One object store to create when a database is first opened.
 *
 * @hidden
 */
export interface IdbStoreSpec {
    /** Object store name. */
    readonly name: string;
    /** Property that holds the record key. */
    readonly keyPath: string;
}

/**
 * Promise wrapper around an `IDBRequest`.
 *
 * @param {IDBRequest} req The request produced by IndexedDB.
 * @returns {Promise} Resolves with the request result, rejects with its error.
 * @hidden
 */
export function request<T>(req: IDBRequest<T>): Promise<T> {
    return new Promise<T>((resolve: (value: T) => void, reject: (reason: unknown) => void): void => {
        req.onsuccess = (): void => resolve(req.result);
        req.onerror = (): void => reject(req.error);
    });
}

/**
 * Resolves when a transaction commits, rejects when it fails or aborts.
 *
 * @param {IDBTransaction} tx The transaction to wait for.
 * @returns {Promise} Settles with the transaction outcome.
 * @hidden
 */
export function transactionDone(tx: IDBTransaction): Promise<void> {
    return new Promise<void>((resolve: () => void, reject: (reason: unknown) => void): void => {
        tx.oncomplete = (): void => resolve();
        tx.onerror = (): void => reject(tx.error);
        tx.onabort = (): void => reject(tx.error);
    });
}

/**
 * Opens a database and creates any missing object store.
 *
 * @param {string} name Database name.
 * @param {number} version Schema version.
 * @param {IdbStoreSpec[]} stores Object stores that must exist.
 * @returns {Promise} Resolves with the opened database.
 * @hidden
 */
export function openDatabase(name: string, version: number, stores: readonly IdbStoreSpec[]): Promise<IDBDatabase> {
    return new Promise<IDBDatabase>((resolve: (value: IDBDatabase) => void, reject: (reason: unknown) => void): void => {
        const open: IDBOpenDBRequest = indexedDB.open(name, version);
        open.onupgradeneeded = (): void => {
            const db: IDBDatabase = open.result;
            stores.forEach((store: IdbStoreSpec): void => {
                if (!db.objectStoreNames.contains(store.name)) {
                    db.createObjectStore(store.name, { keyPath: store.keyPath });
                }
            });
        };
        open.onsuccess = (): void => resolve(open.result);
        open.onerror = (): void => reject(open.error);
    });
}
