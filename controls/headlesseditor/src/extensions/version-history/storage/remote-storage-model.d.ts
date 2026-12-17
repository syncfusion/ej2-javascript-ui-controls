import { isHttpStatus, sendJson } from '../../../core/extensions/persistence';
import type { HttpOptions } from '../../../core/extensions/persistence';
import type { SnapshotQuery, VersionSnapshot, VersionSnapshotMetadata, VersionSnapshotPage } from '../models/types';
import type {    VersionHistoryConnectContext, VersionHistoryOperationContext, VersionHistorySaveContext,    VersionHistoryStorage, VersionHistoryWatchHandle} from './version-history-storage';
import type { VersionHistoryChange } from '../events';

/**
* Options for `RemoteVersionHistoryStorage`.
*
* @public
*/

export interface RemoteVersionHistoryStorageOptionsModel {
    /** Base URL, for example `https://host/api/history`. No trailing slash. */
    baseUrl: string;
    /**
    * Extra headers, such as an authorization header. A function is called for every request,
    * so a refreshed token is used without creating the storage again.
    */
    headers?: Readonly<Record<string, string>> | (() => Readonly<Record<string, string>>);
}

/**
* `VersionHistoryStorage` implementation for a REST backend.
*
* @public
*/

export interface RemoteVersionHistoryStorageModel {
    /** Every collaborator reads the same server. */
    sharing: 'shared' | 'local' = 'shared';
    /**
    * Server push from `options.watch`, when given.
    */
    watch?: ( listener: (changes: readonly VersionHistoryChange[], gap?: boolean) => void, context: VersionHistoryOperationContext ) => VersionHistoryWatchHandle;
}

