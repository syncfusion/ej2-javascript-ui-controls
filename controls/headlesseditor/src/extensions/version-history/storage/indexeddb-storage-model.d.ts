import { openDatabase, request, transactionDone } from '../../../core/extensions/persistence';
import type { SnapshotQuery, VersionSnapshot, VersionSnapshotMetadata, VersionSnapshotPage } from '../models/types';
import { pageMetadata } from './query';
import { toMetadata } from '../models/metadata';
import type {    VersionHistoryConnectContext, VersionHistoryOperationContext, VersionHistorySaveContext, VersionHistoryStorage} from './version-history-storage';

/**
* Keeps snapshots in the browser so history survives a reload.
*
* Records are filtered by document. Each call uses the `documentId` in its
* operation context, so one instance can serve several editors and a call that
* finishes after a reconnect still reads or writes the document it started for.
* Without a context, the id from the latest `connect` is used.
*
* The database handle is shared and closed when the last connection is released.
*
* The database is per browser profile, so the storage is `local`: use it for an editor
* without collaboration. A collaborative editor needs a shared storage such as
* `OfflineQueueVersionHistoryStorage` over `RemoteVersionHistoryStorage`.
*
* @public
*/

export interface IndexedDbVersionHistoryStorageModel {
    /** Bodies stay in this browser profile. */
    sharing: 'shared' | 'local' = 'local';
}

