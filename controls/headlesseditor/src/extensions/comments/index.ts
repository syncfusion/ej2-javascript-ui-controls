/**
 * Public surface of the comments extension.
 *
 * Only the approved customer-facing API is exported here: the extension, its
 * options, the provider implementations, the event names and the types a custom
 * comments panel renders. Implementation details (the store, the synchronizer,
 * the schema helpers, the command builders) stay internal and are reachable only
 * by deep import. ProseMirror types are not re-exported.
 */
export { commentsExtension } from './comments';

export type {
    CommentsOptions,
    CommentsStorage,
    CommentUser,
    CommentOrphanPolicy
} from './models';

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
} from './events';

export {
    COMMENT_SHORTCUT_PRESSED,
    COMMENT_SYNC_STATE_CHANGED,
    COMMENT_THREADS_CHANGED,
    BEFORE_COMMENT_THREAD_DELETE
} from './events';

export {
    IndexedDbCommentProvider,
    OfflineQueueProvider,
    RemoteCommentProvider
} from './services';
export type {
    CommentProvider,
    OfflineQueueOptions,
    RemoteCommentProviderOptions,
    StoredThread
} from './services';

export type {
    AnchorState,
    CommentAuthor,
    CommentContent,
    CommentContentFormat,
    CommentMessage,
    CommentThread,
    ThreadAnchor,
    ThreadStatus
} from './models';

export type {
    CreateCommentPayload,
    RemoveCommentPayload,
    ResolveThreadPayload,
    SelectThreadPayload,
    SetThreadPayload,
    UpdateCommentPayload
} from './commands';
