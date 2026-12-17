import type { Command } from '../../../core/commands/types';
import type { PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import type {    PMEditorState,    PMTransaction} from '../../../pm/pm-guard';
import type { CommentAuthor, CommentContent, CommentMessage, CommentThread } from '../models/thread';
import type { CommentBeforeDeletePayload, CommentDeleteReason } from '../events/comment-event-payloads';
import type { CommentsOptions } from '../models/comments-options';
import type { ThreadIndexEntry } from '../models/thread-index';
import type { AnchorSegment, ThreadAnchor } from '../models/anchor';
import { commentsPluginKey } from '../adapters/comments-plugin';
import { createIdGenerator } from '../services/id-generator';
import { startUndoGroup } from '../adapters/comments-undo-group';
import type { CommentsPluginState } from '../adapters/comments-plugin';
import { BEFORE_COMMENT_THREAD_DELETE } from '../events/comment-event-names';
import {    guardActor,    guardOwnership,    guardThreadExists,    guardThreadOpen,    type GuardResult} from './command-guards';
import {    buildCommentMetaTransaction,    buildCommentThreadTransaction,    buildSelectThreadTransaction,    buildRemoveAnchorsTransaction,    wrapCommentTransaction} from './transaction-builders';

/**
* Payload for `resolveThread`, `reopenThread` and `deleteThread`.
*
* @public
*/

export interface ResolveThreadPayloadModel {
    /** Id of the thread the command applies to. */
    id: string;
}

/**
* Payload for `updateComment`: edit an existing message in a thread.
*
* @public
*/

export interface UpdateCommentPayloadModel {
    /** Id of the thread that holds the message. */
    threadId: string;
    /** Id of the message to edit. */
    messageId: string;
    /** New content of the message. */
    content: CommentContent;
}

/**
* Payload for `removeComment`: soft-delete an existing message.
*
* @public
*/

export interface RemoveCommentPayloadModel {
    /** Id of the thread that holds the message. */
    threadId: string;
    /** Id of the message to delete. */
    messageId: string;
}

/**
* Payload for `selectThread`. When `setSelection` is true the editor's
* selection is moved to the first anchor segment.
*
* @public
*/

export interface SelectThreadPayloadModel {
    /** Id of the thread to activate. */
    id: string;
    /** Moves the editor selection to the thread's first anchor segment. */
    setSelection?: boolean;
}

/**
* Payload for `createComment`: a reply to an existing thread.
*
* @public
*/

export interface CreateCommentPayloadModel {
    /** Id of the thread to reply to. */
    threadId: string;
    /** Content of the reply. */
    content: CommentContent;
}

