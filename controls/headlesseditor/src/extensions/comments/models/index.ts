/**
 * Public surface of the comments extension models.
 *
 * Re-exports every type and helper that the extension itself or a host
 * application needs to import.
 */

export {
    defaultCommentsOptions
} from './comments-options';
export type {
    CommentDescribedBy,
    CommentIdGenerator,
    CommentOrphanPolicy,
    CommentPasteDuplicate,
    CommentPasteExternal,
    CommentUser,
    CommentsOptions
} from './comments-options';
export {
    createCommentsStorage,
    getCommentsStorage
} from './comments-storage';
export type {
    CommentsStorage
} from './comments-storage';
export type {
    ThreadIndexEntry
} from './thread-index';
export type {
    StoredThread
} from '../services/comment-store';
export type {
    AnchorKind,
    AnchorSegment,
    AnchorState,
    ThreadAnchor
} from './anchor';
export type {
    CommentCommitDelta,
    CommentMutation,
    CommentsAnchorSnapshot
} from './commit-delta';
export type {
    CommentAuthor,
    CommentContent,
    CommentContentFormat,
    CommentMessage,
    CommentThread,
    ThreadStatus
} from './thread';
