import type { VersionSnapshot, VersionSnapshotMetadata } from './models/types';

/**
* Payload of `versionSnapshotCreated` and `onSnapshotCreated`.
*
* Carries metadata only. Load the body with `getSnapshot` when needed.
*
* @public
*/

export interface VersionSnapshotCreatedPayloadModel {
    /** Saved snapshot without the document body. */
    snapshot: VersionSnapshotMetadata;
}

/**
* Payload of `versionSnapshotRestored` and `onSnapshotRestored`.
*
* @public
*/

export interface VersionSnapshotRestoredPayloadModel {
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

export interface VersionSnapshotDeletedPayloadModel {
    /** Id that was deleted. */
    id: string;
}

/**
* Payload of `versionSnapshotUpdated` and `onSnapshotUpdated`.
*
* @public
*/

export interface VersionSnapshotUpdatedPayloadModel {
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

export interface VersionHistoryPrunedPayloadModel {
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

export interface VersionHistoryErrorPayloadModel {
    /** Background work that failed. `publish` is reported only while the history is shared through collaboration. */
    operation: 'init' | 'autoSnapshot' | 'prune' | 'publish';
    /** The failure. */
    error: unknown;
    /** True when the work is retried without further action from the host. */
    willRetry: boolean;
}

/**
* One changed snapshot.
*
* @public
*/

export interface VersionHistoryChangeModel {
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

export interface VersionHistoryChangedPayloadModel {
    /** Where the delta came from. */
    origin: VersionHistoryChangeOrigin;
    /** Changed snapshots, in the order they happened. Empty when only `gap` is set. */
    changes: readonly VersionHistoryChange[];
    /** True when the source may have missed changes: reload the list instead of patching it. Set only by a storage `watch()`. */
    gap?: boolean;
}

