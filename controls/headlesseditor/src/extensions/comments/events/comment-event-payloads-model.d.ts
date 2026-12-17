import type { CommentThread } from '../models/thread';
import type { StoredThread } from '../services/comment-store';

/**
* One change that is part of a `commentThreadsChanged` event.
*
* @public
*/

export interface CommentChangeModel {
    /** The operation. */
    action: CommentAction;
    /** Thread the operation applies to. Empty for `threadsLoaded`. */
    threadId: string;
    /** Message the operation applies to, for the `reply*` actions. */
    messageId?: string;
}

/**
* Payload of `commentThreadsChanged` and `onThreadsChanged`.
*
* `action`, `threadId` and `messageId` describe the first change of the commit;
* `changes` lists all of them when one commit carries several.
*
* @public
*/

export interface CommentThreadsChangedPayloadModel {
    /** The current threads. */
    threads: readonly StoredThread[];
    /** Id of the selected thread, or `null`. */
    activeThreadId: string | null;
    /** The operation that caused the event. */
    action: CommentAction;
    /** Thread the operation applies to, when there is one. */
    threadId?: string;
    /** Message the operation applies to, for the `reply*` actions. */
    messageId?: string;
    /** Every change of the commit. */
    changes: readonly CommentChange[];
}

/**
* Payload of `commentSyncStateChanged` and `onSyncStateChanged`.
*
* @public
*/

export interface CommentSyncStatePayloadModel {
    /** The new state. Same value as `currentState`. */
    status: CommentSyncStatus;
    /** The state before the change. */
    previousState: CommentSyncStatus;
    /** The state after the change. */
    currentState: CommentSyncStatus;
    /** What caused the change. */
    reason: CommentSyncReason;
    /** Thread the failed call applied to. */
    threadId?: string;
    /** Failure message when the state is `error`. */
    error?: string;
}

/**
* Payload of `commentShortcutPressed` and `onShortcutPressed`.
*
* @public
*/

export interface CommentShortcutPayloadModel {
    /** Always `'shortcut'`. */
    source: 'shortcut';
    /** The configured shortcut that was pressed. */
    shortcut: string;
    /** The editor selection when the key was pressed. */
    selection: { readonly from: number; readonly to: number; readonly empty: boolean };
    /** Id of the selected thread, or `null`. */
    activeThreadId: string | null;
}

/**
* Payload of `beforeCommentThreadDelete` and `onBeforeThreadDelete`.
*
* @public
*/

export interface CommentBeforeDeletePayloadModel {
    /** Id of the thread about to be deleted. */
    threadId: string;
    /** The thread about to be deleted, when it is known to the store. */
    thread?: CommentThread;
    /** What triggered the deletion. */
    deleteReason: CommentDeleteReason;
}

