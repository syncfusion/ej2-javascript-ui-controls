/**
 * Shared version list used while the history is shared through collaboration.
 *
 * Version history depends on this interface only. Collaboration implements it on
 * top of the collaborative document. Nothing here refers to Yjs.
 */

import type { IDisposable } from '../../../core/events';
import type { VersionHistoryChange } from '../events';
import type { VersionSnapshotMetadata } from '../models/types';

/**
 * Where a metadata index stands.
 *
 * - `syncing` - waiting for the collaborative document to sync.
 * - `ready` - synced and the layout is supported; reads and writes work.
 * - `incompatible` - the shared data uses a newer layout.
 * - `error` - the shared data cannot be used.
 * - `unbound` - disposed; writes are refused.
 *
 * @hidden
 */
export type MetadataIndexState = 'syncing' | 'ready' | 'incompatible' | 'error' | 'unbound';

/**
 * Result of `VersionMetadataIndex.publish`.
 *
 * - `published` - the entry was written.
 * - `exists` - an entry with this id is already listed; nothing was written.
 * - `deleted` - the id was deleted earlier; nothing was written.
 *
 * @hidden
 */
export type PublishResult = 'published' | 'exists' | 'deleted';

/**
 * Shared version list.
 *
 * @hidden
 */
export interface VersionMetadataIndex {
    /**
     * @returns {MetadataIndexState} Current state.
     */
    getState(): MetadataIndexState;

    /**
     * Resolves once the collaborative document has synced and its layout is supported.
     * Rejects when the shared data cannot be used.
     *
     * @returns {Promise<void>}
     */
    whenReady(): Promise<void>;

    /**
     * @returns {boolean} True once a client has copied the storage history into the index.
     */
    isHydrated(): boolean;

    /**
     * Copies storage metadata into the index in one transaction: writes every id that is
     * neither listed nor deleted, then marks the index hydrated.
     *
     * @param {VersionSnapshotMetadata[]} items - Metadata from the storage. `pending` items stay pending.
     * @returns {void}
     */
    hydrate(items: readonly VersionSnapshotMetadata[]): void;

    /**
     * @returns {VersionSnapshotMetadata[]} Every listed (not deleted) entry. Order is not defined.
     */
    list(): VersionSnapshotMetadata[];

    /**
     * @param {string} id - Snapshot id.
     * @returns {VersionSnapshotMetadata | null} Listed entry, or null when absent or deleted.
     */
    get(id: string): VersionSnapshotMetadata | null;

    /**
     * Adds an entry. Never replaces an entry and never brings back a deleted one.
     *
     * @param {VersionSnapshotMetadata} entry - Metadata. `pending: true` lists it as not yet shared.
     * @returns {PublishResult} What happened.
     */
    publish(entry: VersionSnapshotMetadata): PublishResult;

    /**
     * Marks a pending entry as shared. Does nothing for a missing or deleted entry.
     *
     * @param {string} id - Snapshot id.
     * @returns {void}
     */
    markAvailable(id: string): void;

    /**
     * Changes the label and protection of a listed entry, field by field.
     *
     * @param {string} id - Snapshot id.
     * @param {object} fields - Fields to set.
     * @param {number} updatedAt - New `updatedAt`.
     * @returns {VersionSnapshotMetadata | null} Entry after the change, or null when absent or deleted.
     */
    update(id: string, fields: { label?: string; protected?: boolean }, updatedAt: number): VersionSnapshotMetadata | null;

    /**
     * Removes entries from the list for every client. Final: they cannot be published again.
     *
     * @param {string[]} ids - Snapshot ids.
     * @param {number} deletedAt - Time of the delete.
     * @returns {void}
     */
    markDeleted(ids: readonly string[], deletedAt: number): void;

    /**
     * Records that the storage no longer holds these bodies, and drops what the index kept for them.
     *
     * @param {string[]} ids - Snapshot ids.
     * @returns {void}
     */
    markBodyGone(ids: readonly string[]): void;

    /**
     * @returns {string[]} Deleted ids whose body is not yet known to be gone from the storage.
     */
    pendingBodyDeletes(): string[];

    /**
     * Claims an observed shared state for one automatic capture. The first claim of a key
     * wins; a later claim of the same key returns the first id. Only the latest claim is kept.
     *
     * @param {string} key - Opaque key of the observed state.
     * @param {string} id - Id of the snapshot about to be saved.
     * @returns {string} Id that owns the key; `id` when this claim won or the list is not ready.
     */
    claim(key: string, id: string): string;

    /**
     * Receives changes written by other clients, or by another editor on the same document.
     * Never receives this index's own writes.
     *
     * @param {Function} listener - Called with the changes of one transaction.
     * @returns {IDisposable} Removes the listener.
     */
    subscribe(listener: (changes: readonly VersionHistoryChange[]) => void): IDisposable;

    /**
     * Stops observing and refuses later writes. Safe to call more than once.
     *
     * @returns {void}
     */
    dispose(): void;
}
