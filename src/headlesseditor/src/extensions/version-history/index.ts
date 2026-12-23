/**
 * Public version history surface.
 *
 * The async API lives on `editor.storage.versionHistory`. Collaboration and
 * Yjs types are not part of this module.
 */

export { versionHistoryExtension } from './version-history';
export type { VersionHistoryOptions, AutoSnapshotOptions, RetentionOptions } from './models/options';
export type {
    VersionHistoryUser,
    SnapshotSource,
    VersionSnapshotMetadata,
    VersionSnapshot,
    SnapshotQuery,
    VersionSnapshotPage,
    SnapshotCreateOptions,
    SnapshotRestoreOptions,
    RestoreSnapshotResult,
    SnapshotImportOptions,
    VersionExport,
    PruneResult
} from './models/types';
export { RestoreConflictError, VersionUnavailableError, VersionHistoryConfigurationError } from './models/errors';
export type { VersionUnavailableReason } from './models/errors';
export * from './storage/index';
export type { VersionHistoryApi } from './services/version-history-service';
export {
    VERSION_SNAPSHOT_CREATED,
    VERSION_SNAPSHOT_RESTORED,
    VERSION_SNAPSHOT_DELETED,
    VERSION_SNAPSHOT_UPDATED,
    VERSION_HISTORY_PRUNED,
    VERSION_HISTORY_ERROR,
    VERSION_HISTORY_CHANGED
} from './events';
export type {
    VersionSnapshotCreatedPayload,
    VersionSnapshotRestoredPayload,
    VersionSnapshotDeletedPayload,
    VersionSnapshotUpdatedPayload,
    VersionSnapshotChange,
    VersionHistoryPrunedPayload,
    VersionHistoryErrorPayload,
    VersionHistoryChange,
    VersionHistoryChangeOrigin,
    VersionHistoryChangedPayload
} from './events';
