import { IndexedDbOperationLog, isHttpStatus, openDatabase } from '../../../core/extensions/persistence';
import type { OperationLog } from '../../../core/extensions/persistence';
import type { SnapshotQuery, VersionSnapshot, VersionSnapshotMetadata, VersionSnapshotPage } from '../models/types';
import { IndexedDbVersionHistoryStorage } from './indexeddb-storage';
import type {    VersionHistoryConnectContext, VersionHistoryOperationContext, VersionHistorySaveContext,    VersionHistoryStorage, VersionHistoryWatchHandle} from './version-history-storage';
import type { VersionHistoryChange } from '../events';

/**
* State reported after a replay settles.
*
* @public
*/

export interface OfflineSyncStateModel {
    /** Operations sent during this replay. */
    sent: number;
    /** Operations still waiting. */
    pending: number;
    /** Message of the failure that stopped the replay, if any. */
    error?: string;
    /**
    * True when the server rejected the credentials (`401` or `403`). Sending stays stopped,
    * with every operation kept, until `replay()` is called.
    */
    authRequired?: boolean;
    /** Operations the server rejected for good during this replay. They are not sent again. */
    dropped?: number;
}

/**
* Options for `OfflineQueueVersionHistoryStorage`.
*
* @public
*/

export interface OfflineQueueVersionHistoryStorageOptionsModel {
    /** The storage that talks to the server. */
    remote: VersionHistoryStorage;
}

