import type {    CommentThread,    CommentAuthor,    CommentMessage,    CommentContent} from '../models/thread';
import type { CommentMutation } from '../models/commit-delta';
import type { ThreadAnchor } from '../models/anchor';

/**
* Thread state maintained by the store. Mirrors the anchor state machine, except `deleted` is a soft-delete flag rather than a
* tombstone because the tombstone lives in the same record.
*
* @public
*/

export interface StoredThreadModel {
    /** The thread with its messages and status. */
    thread: CommentThread;
    /** Where the thread is anchored, or `null` when it has no anchor yet. */
    anchor: ThreadAnchor | null;
}

