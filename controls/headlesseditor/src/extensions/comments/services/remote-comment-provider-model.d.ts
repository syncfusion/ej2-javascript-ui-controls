import type { CommentThread } from '../models/thread';
import type { CommentProvider, ProviderCapabilities, ProviderChange } from './comment-provider';
import { sendJson } from '../../../core/extensions/persistence';

/**
* Options for `RemoteCommentProvider`.
*
* @public
*/

export interface RemoteCommentProviderOptionsModel {
    /** Base URL, for example `https://host/api/comments`. No trailing slash. */
    baseUrl: string;
    /**
    * Extra headers, such as an authorization header. A function is called for every request,
    * so a refreshed token is used without creating the provider again.
    */
    headers?: Readonly<Record<string, string>> | (() => Readonly<Record<string, string>>);
}

/**
* `CommentProvider` implementation that speaks to a REST endpoint.
*
* Why it exists: a single browser's IndexedDB does not satisfy multi-device
* or multi-user scenarios. This provider forwards every thread operation to a
* server so the comments are shared.
*
* How it is used: `OfflineQueueProvider` wraps it; `CommentSync` calls the
* queue rather than this provider directly. Without the queue, `CommentSync`
* can talk to this provider on its own.
*
* @public
*/

export interface RemoteCommentProviderModel {
    /** Stable identifier used in diagnostics and in `subscribe` notifications. */
    id: string = 'remote';
}

