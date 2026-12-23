/**
 * Version history event names and payloads.
 *
 * Hosts normally listen through the `onSnapshotCreated`, `onSnapshotRestored`,
 * `onSnapshotDeleted` and `onPruned` options of
 * `versionHistoryExtension.configure()`. The constants stay available for
 * `editor.on(...)`.
 */

import type { VersionSnapshot, VersionSnapshotMetadata } from './models/types';

/**
 * Fired after a snapshot is saved (manual, automatic, safety, backup or import).
 *
 * @public
 */
export const VERSION_SNAPSHOT_CREATED: string = 'versionSnapshotCreated';

/**
 * Fired after a snapshot is applied to the document.
 *
 * @public
 */
export const VERSION_SNAPSHOT_RESTORED: string = 'versionSnapshotRestored';

/**
 * Fired after a snapshot is deleted.
 *
 * @public
 */
export const VERSION_SNAPSHOT_DELETED: string = 'versionSnapshotDeleted';

/**
 * Fired after a snapshot's label or protection changes through `renameSnapshot`
 * or `setProtected`. Not fired when the call changes nothing.
 *
 * @public
 */
export const VERSION_SNAPSHOT_UPDATED: string = 'versionSnapshotUpdated';

/**
 * Fired after a prune pass finishes, including a pass that deleted nothing.
 *
 * @public
 */
export const VERSION_HISTORY_PRUNED: string = 'versionHistoryPruned';

/**
 * Fired when background version history work fails: initialization, an
 * automatic snapshot, an automatic prune, or publishing a saved version to
 * collaborators.
 *
 * @public
 */
export const VERSION_HISTORY_ERROR: string = 'versionHistoryError';

/**
 * Fired when the snapshot list changed: in this editor (`local`), at a collaborator
 * through the shared collaborative document (`peer`), or on the server through the
 * storage's `watch()` (`storage`). Use it to update a history list one entry at a time.
 *
 * `local` and `peer` changes are final. `storage` changes come from the application's
 * server push and are applied as reported.
 *
 * @public
 */
export const VERSION_HISTORY_CHANGED: string = 'versionHistoryChanged';

/**
 * Payload of `versionSnapshotCreated` and `onSnapshotCreated`.
 *
 * Carries metadata only. Load the body with `getSnapshot` when needed.
 *
 * @public
 */
export interface VersionSnapshotCreatedPayload {
    /** Saved snapshot without the document body. */
    snapshot: VersionSnapshotMetadata;
}

/**
 * Payload of `versionSnapshotRestored` and `onSnapshotRestored`.
 *
 * @public
 */
export interface VersionSnapshotRestoredPayload {
    /** Snapshot that was applied. */
    restored: VersionSnapshot;
    /** Pre-restore copy, when one was created. */
    backup?: VersionSnapshot;
}

/**
 * Payload of `versionSnapshotDeleted` and `onSnapshotDeleted`.
 *
 * @public
 */
export interface VersionSnapshotDeletedPayload {
    /** Id that was deleted. */
    id: string;
}

/**
 * Metadata field changed by `renameSnapshot` or `setProtected`.
 *
 * @public
 */
export type VersionSnapshotChange = 'label' | 'protected';

/**
 * Payload of `versionSnapshotUpdated` and `onSnapshotUpdated`.
 *
 * @public
 */
export interface VersionSnapshotUpdatedPayload {
    /** Snapshot metadata after the change, as the storage returned it. */
    snapshot: VersionSnapshotMetadata;
    /** Fields whose value changed. Never empty. */
    changes: readonly VersionSnapshotChange[];
}

/**
 * Payload of `versionHistoryPruned` and `onPruned`.
 *
 * @public
 */
export interface VersionHistoryPrunedPayload {
    /** Ids deleted by this pass. */
    deletedIds: readonly string[];
    /** First id whose delete failed, when the pass stopped early. */
    failedId?: string;
}

/**
 * Payload of `versionHistoryError` and `onError`.
 *
 * @public
 */
export interface VersionHistoryErrorPayload {
    /** Background work that failed. `publish` is reported only while the history is shared through collaboration. */
    operation: 'init' | 'autoSnapshot' | 'prune' | 'publish';
    /** The failure. */
    error: unknown;
    /** True when the work is retried without further action from the host. */
    willRetry: boolean;
}

/**
 * Where a `versionHistoryChanged` delta came from.
 *
 * - `local` - this editor.
 * - `peer` - another client (or another editor on the same collaborative document),
 *   through the shared collaborative document.
 * - `storage` - the storage adapter's `watch()` (server push). Not used while the
 *   history is shared through collaboration.
 *
 * @public
 */
export type VersionHistoryChangeOrigin = 'local' | 'peer' | 'storage';

/**
 * One changed snapshot.
 *
 * @public
 */
export interface VersionHistoryChange {
    /** What happened to the snapshot. */
    type: 'created' | 'updated' | 'deleted';
    /** Snapshot id. */
    id: string;
    /** Metadata for `created` and `updated`. Never the document body. */
    snapshot?: VersionSnapshotMetadata;
}

/**
 * Payload of `versionHistoryChanged` and `onHistoryChanged`.
 *
 * @public
 */
export interface VersionHistoryChangedPayload {
    /** Where the delta came from. */
    origin: VersionHistoryChangeOrigin;
    /** Changed snapshots, in the order they happened. Empty when only `gap` is set. */
    changes: readonly VersionHistoryChange[];
    /** True when the source may have missed changes: reload the list instead of patching it. Set only by a storage `watch()`. */
    gap?: boolean;
}
