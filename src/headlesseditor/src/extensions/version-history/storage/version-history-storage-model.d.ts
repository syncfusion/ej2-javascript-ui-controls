import type { SnapshotQuery, VersionSnapshot, VersionSnapshotMetadata, VersionSnapshotPage } from '../models/types';
import type { VersionHistoryChange } from '../events';

/**
* Context passed to `VersionHistoryStorage.connect`.
*
* @public
*/

export interface VersionHistoryConnectContextModel {
    /** Document whose history this storage serves. Matches `VersionHistoryOptions.documentId`. */
    documentId: string;
}

/**
* Document an individual storage call belongs to.
*
* The service passes it to every `load`, `loadById`, `save`, `delete` and
* `deleteMany` call. A call keeps the document it was started for even when the
* storage instance is later connected to another document, so a slow save that
* finishes after `disconnect()` or a new `connect()` is never filed under the
* wrong document. Adapters that serve one document only may ignore it.
*
* @public
*/

export interface VersionHistoryOperationContextModel {
    /** Document the call belongs to. Matches `VersionHistoryOptions.documentId`. */
    documentId?: string;
}

/**
* Optional context passed to `VersionHistoryStorage.save`.
*
* @public
*/

export interface VersionHistorySaveContextModel {
    /**
    * Set on automatic snapshots saved by a collaborative editor. Several clients
    * can save the same observed state at the same moment, and they send the same key.
    *
    * An adapter that supports idempotency must, scoped to the document it serves:
    * - handle concurrent requests with the same key atomically,
    * - on a repeated key, write nothing and return the snapshot stored first.
    *
    * An adapter may ignore it. Then two clients that save the same state at the
    * same moment can both create a snapshot. The key is opaque and is not part of
    * the stored snapshot.
    */
    idempotencyKey?: string;
}

/**
* Optional result of `VersionHistoryStorage.deleteMany`.
*
* @public
*/

export interface VersionHistoryDeleteManyResultModel {
    /** Ids that are gone after the call, including ids that were already missing. */
    deletedIds: readonly string[];
}

/**
* Application-owned snapshot store.
*
* `load` returns metadata only. `loadById` is the only read that includes
* the document body. `save` is an upsert; the returned object is authoritative
* for `id`, `createdAt`, `updatedAt` and `createdBy`.
*
* @public
*/

export interface VersionHistoryStorageModel {
    /**
    * Returns a page of snapshot metadata, newest first.
    *
    * Must not include the document body.
    *
    * @param {SnapshotQuery} [query] - Page and filters.
    * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
    * @returns {Promise<VersionSnapshotPage<VersionSnapshotMetadata>>} Metadata page.
    */
    load(query?: SnapshotQuery, context?: VersionHistoryOperationContext): Promise<VersionSnapshotPage<VersionSnapshotMetadata>>;
    /**
    * Returns one snapshot including its document, or `null` when missing.
    *
    * @param {string} id - Snapshot id.
    * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
    * @returns {Promise<VersionSnapshot | null>} Snapshot, or `null`.
    */
    loadById(id: string, context?: VersionHistoryOperationContext): Promise<VersionSnapshot | null>;
    /**
    * Inserts or replaces a snapshot.
    *
    * @param {VersionSnapshot} snapshot - Snapshot to store.
    * @param {VersionHistorySaveContext} [context] - Document the call belongs to and an optional idempotency key.
    * @returns {Promise<VersionSnapshot>} Stored snapshot. Server-assigned fields win.
    */
    save(snapshot: VersionSnapshot, context?: VersionHistorySaveContext): Promise<VersionSnapshot>;
    /**
    * Deletes one snapshot.
    *
    * Rejects when the id is missing.
    *
    * @param {string} id - Snapshot id.
    * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
    * @returns {Promise<void>}
    */
    delete(id: string, context?: VersionHistoryOperationContext): Promise<void>;
    /**
    * Who can read the bodies this storage keeps. Optional; absent means `'shared'`.
    *
    * - `'shared'` - every collaborator of the document reads the same store (a server).
    * - `'local'` - only this browser profile can read it (for example IndexedDB).
    *
    * A collaborative editor needs a `'shared'` storage: with a `'local'` one, version history
    * fails to initialize with `VersionHistoryConfigurationError`. A custom storage that does not
    * set this is treated as shared, so its author is responsible for every collaborator really
    * reading the same store.
    */
    sharing?: 'shared' | 'local';
    /**
    * Optional. Reports snapshot-list changes pushed by the server (SignalR, SSE, WebSocket).
    * The service raises them with origin `storage`. Not used while the history is
    * shared through collaboration, where the collaborative document is the source of the list.
    *
    * @param {Function} listener - Called with the changes, and `gap: true` when changes may have been missed.
    * @param {VersionHistoryOperationContext} context - Document to watch.
    * @returns {VersionHistoryWatchHandle} Stops watching.
    */
    listener: (changes: readonly VersionHistoryChange[], gap?: boolean) => void, context: VersionHistoryOperationContext ): VersionHistoryWatchHandle;
}

/**
* Stops a `watch()` subscription.
*
* @public
*/

export interface VersionHistoryWatchHandleModel {
    /** Stops the subscription. Safe to call more than once. */
    dispose(): void;
}

