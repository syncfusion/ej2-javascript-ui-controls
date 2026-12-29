/**
 * Public comment events.
 *
 * @module extensions/comments/events
 */

export type {
    CommentAction,
    CommentBeforeDeletePayload,
    CommentChange,
    CommentDeleteReason,
    CommentShortcutPayload,
    CommentSyncReason,
    CommentSyncStatePayload,
    CommentSyncStatus,
    CommentThreadsChangedPayload
} from './comment-event-payloads';

export {
    COMMENT_SHORTCUT_PRESSED,
    COMMENT_SYNC_STATE_CHANGED,
    COMMENT_THREADS_CHANGED,
    BEFORE_COMMENT_THREAD_DELETE
} from './comment-event-names';
