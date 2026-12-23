import type { CommentThread } from '../models/thread';
import type { CommentProvider, ProviderCapabilities, ProviderChange, ProviderConnectContext } from './comment-provider';
import { IndexedDbCommentProvider } from './indexeddb-comment-provider';
import { IndexedDbOperationLog } from './operation-log';
import type { OperationLog, QueuedOperation } from './operation-log';

/**
* Options for `OfflineQueueProvider`.
*
* @public
*/

export interface OfflineQueueOptionsModel {
    /** The provider that talks to the server. */
    remote: CommentProvider;
}

/**
* `CommentProvider` implementation that queues mutations while offline and
* replays them in order on reconnect.
*
* The class is wired with three collaborating pieces: a `remote` provider
* (the server), a `local` provider (the browser's mirror so an offline
* start has data), and a `log` (the queue of pending mutations). Each
* mutation goes to the local copy and the log first, then to the remote.
* Concurrent replays share a single in-flight run.
*
* @public
*/

export interface OfflineQueueProviderModel {
    /** Stable identifier used in diagnostics. */
    id: string = 'offline-queue';
}

