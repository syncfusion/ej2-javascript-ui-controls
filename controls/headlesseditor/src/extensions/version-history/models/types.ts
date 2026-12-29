/**
 * Version history snapshot types.
 *
 * A snapshot stores the editor `DocumentRoot` only. Comments, awareness,
 * cursors and other extension stores are not part of the snapshot.
 */

import type { DocumentRoot } from '../../../core/model/editor-node';

/**
 * User who initiated a snapshot.
 *
 * This is not the set of people who edited the document since the previous
 * snapshot, and it is not read from collaboration awareness.
 *
 * @public
 */
export interface VersionHistoryUser {
    /** Application user id. */
    id: string;
    /** Display name, when the host has one. */
    name?: string;
}

/**
 * How a snapshot was created.
 *
 * Independent of `protected`. A backup is not pinned just because it is a backup.
 *
 * @public
 */
export type SnapshotSource = 'manual' | 'auto' | 'safety' | 'backup' | 'import';

/**
 * Snapshot fields returned by list and retention queries.
 *
 * Does not include the document body.
 *
 * @public
 */
export interface VersionSnapshotMetadata {
    /** Stable id. The storage adapter may replace the client id on save. */
    id: string;
    /** Creation time in milliseconds since the Unix epoch. The adapter may replace this. */
    createdAt: number;
    /** Last metadata update time in milliseconds since the Unix epoch. */
    updatedAt: number;
    /**
     * User who initiated the snapshot, when the host supplied one.
     * The storage adapter may replace this with the authenticated caller.
     */
    createdBy?: VersionHistoryUser;
    /** User-facing label. Empty when the snapshot was not named. */
    label: string;
    /** How the snapshot was created. */
    source: SnapshotSource;
    /** When true, retention must not delete this snapshot. */
    protected: boolean;
    /** `schemaVersion` copied from the captured document. */
    schemaVersion: number;
    /**
     * True while the body is not yet readable by every collaborator: the storage confirms
     * sharing later (`VersionHistoryStorage.whenShared`), for example a save queued offline.
     * Set only when the history is shared through collaboration. Only the creator lists a
     * pending version; other collaborators see it once its body reached the shared storage.
     * Absent means available.
     */
    pending?: boolean;
}

/**
 * A snapshot including its document body.
 *
 * Returned by `getSnapshot`, `loadById`, create, restore and export.
 * Listing methods return `VersionSnapshotMetadata` instead.
 *
 * @public
 */
export interface VersionSnapshot extends VersionSnapshotMetadata {
    /** Canonical editor document at capture time. */
    document: DocumentRoot;
}

/**
 * Filters for a metadata page.
 *
 * @public
 */
export interface SnapshotQuery {
    /** Maximum number of items. Defaults to 50. */
    limit?: number;
    /** Number of newest-first items to skip. Defaults to 0. */
    offset?: number;
    /** When true, only snapshots with a non-empty label are returned. */
    labeledOnly?: boolean;
    /** When true, only protected snapshots are returned. */
    protectedOnly?: boolean;
}

/**
 * One page of snapshot records, newest first.
 *
 * @public
 */
export interface VersionSnapshotPage<T> {
    /** Page items, newest first. */
    items: T[];
    /** Total matches before paging. */
    total: number;
}

/**
 * Options for a manual snapshot.
 *
 * Callers cannot mark a manual create as `auto`, `safety` or `backup`.
 *
 * @public
 */
export interface SnapshotCreateOptions {
    /** Label stored on the snapshot. A non-empty label pins the snapshot. */
    label?: string;
    /**
     * Overrides the default protection for this snapshot.
     * When omitted, a non-empty label pins the snapshot and an empty label does not.
     */
    protected?: boolean;
}

/**
 * Options for one restore call.
 *
 * @public
 */
export interface SnapshotRestoreOptions {
    /** Overrides `backupBeforeRestore` for this call. */
    backup?: boolean;
    /** Label stored on the backup snapshot. */
    backupLabel?: string;
}

/**
 * Result of a successful restore.
 *
 * @public
 */
export interface RestoreSnapshotResult {
    /** The snapshot that was applied. */
    restored: VersionSnapshot;
    /** Pre-restore copy, when this call created one. */
    backup?: VersionSnapshot;
}

/**
 * Result of a prune pass.
 *
 * @public
 */
export interface PruneResult {
    /** Ids deleted before the pass stopped. */
    deletedIds: readonly string[];
    /** First id whose delete failed, when the pass stopped early. */
    failedId?: string;
}

/**
 * JSON envelope for `exportSnapshot` / `importSnapshot`.
 *
 * @public
 */
export interface VersionExport {
    /** Envelope kind. Only `headless-document` is accepted. */
    format: 'headless-document';
    /** Envelope version. Only `1` is accepted. */
    version: 1;
    /** Full snapshot, including the document body. */
    snapshot: VersionSnapshot;
}

/**
 * Options for `importSnapshot`.
 *
 * @public
 */
export interface SnapshotImportOptions {
    /** When true, keep `snapshot.id`. Rejects if that id already exists. */
    keepId?: boolean;
    /** When true, the imported snapshot is pinned. Defaults to false. */
    protected?: boolean;
}

