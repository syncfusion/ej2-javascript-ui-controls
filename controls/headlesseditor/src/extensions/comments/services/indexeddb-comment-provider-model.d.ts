import type { CommentThread } from '../models/thread';
import type { CommentProvider, ProviderCapabilities, ProviderChange } from './comment-provider';
import { request, openDatabase, THREADS_STORE } from './idb-helpers';

/**
* `CommentProvider` implementation backed by IndexedDB.
*
* Why it exists: hosts that do not have their own comment server still want
* comments to survive a reload. The provider keeps every thread in the
* browser and notifies subscribers on every write so other tabs stay in
* sync.
*
* How it is used: `CommentSync` calls `loadThreads` once on hydrate and
* then routes every `applyCommit` action through this provider's
* `createThread` / `updateThread` / `deleteThread` / `purgeThread`.
* `OfflineQueueProvider` uses it as the local copy when it falls back to
* the browser.
*
* @public
*/

export interface IndexedDbCommentProviderModel {
    /** Stable identifier used in diagnostics and in `subscribe` notifications. */
    id: string = 'indexeddb';
}

