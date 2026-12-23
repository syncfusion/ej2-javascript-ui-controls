/**
 * Built-in version history storages.
 *
 * Custom storages implement `VersionHistoryStorage` and need none of these.
 */
export type {
    VersionHistoryStorage,
    VersionHistoryConnectContext,
    VersionHistoryOperationContext,
    VersionHistorySaveContext,
    VersionHistoryDeleteManyResult,
    VersionHistoryWatchHandle
} from './version-history-storage';
export { IndexedDbVersionHistoryStorage } from './indexeddb-storage';
export { RemoteVersionHistoryStorage } from './remote-storage';
export type { RemoteVersionHistoryStorageOptions } from './remote-storage';
export { OfflineQueueVersionHistoryStorage } from './offline-queue-storage';
export type { OfflineQueueVersionHistoryStorageOptions, OfflineSyncState } from './offline-queue-storage';
