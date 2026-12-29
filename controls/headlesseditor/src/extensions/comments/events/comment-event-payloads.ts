/**
 * Payload types of the comment events.
 */

import type { CommentThread } from '../models/thread';
import type { StoredThread } from '../services/comment-store';

/**
 * What happened to cause a `commentThreadsChanged` event.
 *
 * @public
 */
export type CommentAction =
    | 'threadCreated'
    | 'threadUpdated'
    | 'threadDeleted'
    | 'threadRestored'
    | 'threadResolved'
    | 'threadReopened'
    | 'threadSelected'
    | 'threadsLoaded'
    | 'replyCreated'
    | 'replyUpdated'
    | 'replyDeleted';

/**
 * One change that is part of a `commentThreadsChanged` event.
 *
 * @public
 */
export interface CommentChange {
    /** The operation. */
    readonly action: CommentAction;
    /** Thread the operation applies to. Empty for `threadsLoaded`. */
    readonly threadId: string;
    /** Message the operation applies to, for the `reply*` actions. */
    readonly messageId?: string;
}

/**
 * Payload of `commentThreadsChanged` and `onThreadsChanged`.
 *
 * `action`, `threadId` and `messageId` describe the first change of the commit;
 * `changes` lists all of them when one commit carries several.
 *
 * @public
 */
export interface CommentThreadsChangedPayload {
    /** The current threads. */
    readonly threads: readonly StoredThread[];
    /** Id of the selected thread, or `null`. */
    readonly activeThreadId: string | null;
    /** The operation that caused the event. */
    readonly action: CommentAction;
    /** Thread the operation applies to, when there is one. */
    readonly threadId?: string;
    /** Message the operation applies to, for the `reply*` actions. */
    readonly messageId?: string;
    /** Every change of the commit. */
    readonly changes: readonly CommentChange[];
}

/**
 * Sync status of the comment provider.
 *
 * @public
 */
export type CommentSyncStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * Why the sync state changed.
 *
 * @public
 */
export type CommentSyncReason = 'load' | 'loadFailed' | 'providerError' | 'providerRecovered';

/**
 * Payload of `commentSyncStateChanged` and `onSyncStateChanged`.
 *
 * @public
 */
export interface CommentSyncStatePayload {
    /** The new state. Same value as `currentState`. */
    readonly status: CommentSyncStatus;
    /** The state before the change. */
    readonly previousState: CommentSyncStatus;
    /** The state after the change. */
    readonly currentState: CommentSyncStatus;
    /** What caused the change. */
    readonly reason: CommentSyncReason;
    /** Thread the failed call applied to. */
    readonly threadId?: string;
    /** Failure message when the state is `error`. */
    readonly error?: string;
}

/**
 * Payload of `commentShortcutPressed` and `onShortcutPressed`.
 *
 * @public
 */
export interface CommentShortcutPayload {
    /** Always `'shortcut'`. */
    readonly source: 'shortcut';
    /** The configured shortcut that was pressed. */
    readonly shortcut: string;
    /** The editor selection when the key was pressed. */
    readonly selection: { readonly from: number; readonly to: number; readonly empty: boolean };
    /** Id of the selected thread, or `null`. */
    readonly activeThreadId: string | null;
}

/**
 * Why a thread is being deleted.
 *
 * @public
 */
export type CommentDeleteReason = 'user' | 'orphanPolicy';

/**
 * Payload of `beforeCommentThreadDelete` and `onBeforeThreadDelete`.
 *
 * @public
 */
export interface CommentBeforeDeletePayload {
    /** Id of the thread about to be deleted. */
    readonly threadId: string;
    /** The thread about to be deleted, when it is known to the store. */
    readonly thread?: CommentThread;
    /** What triggered the deletion. */
    readonly deleteReason: CommentDeleteReason;
}
