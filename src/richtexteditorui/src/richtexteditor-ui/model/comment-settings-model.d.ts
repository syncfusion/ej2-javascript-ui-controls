import { ChildProperty, Property, Event, EmitType } from '@syncfusion/ej2-base';import { CommentOrphanPolicy, CommentProvider, CommentUser } from '@syncfusion/ej2-headless-editor';import { BeforeCommentDeleteEventArgs, CommentChangeEventArgs, CommentSyncStateChangeEventArgs } from '../interface';
import {CommentPermissionHandler} from "./comment-settings";

/**
 * Interface for a class CommentSettings
 */
export interface CommentSettingsModel {

    /**
     * Local user who creates, replies to, edits, resolves and deletes comments.
     * Only the author of a message can edit or delete it.
     *
     * @type {CommentUser}
     * @default null
     */
    user?: CommentUser;

    /**
     * Logical document id used by the persistence provider.
     *
     * @type {string}
     * @default 'default'
     */
    documentId?: string;

    /**
     * Persistence provider, such as `IndexedDbCommentProvider`.
     * Without a provider, comments are not persisted.
     *
     * @type {CommentProvider}
     * @default null
     */
    provider?: CommentProvider;

    /**
     * What happens to a thread when an edit removes all of its commented content:
     * * `'resolve'` - The thread is resolved and moves to the Resolved list.
     * * `'keep'` - The thread stays open without a highlight.
     * * `'delete'` - The thread is deleted. `beforeCommentDelete` is raised first.
     *
     * @type {CommentOrphanPolicy}
     * @default 'resolve'
     */
    orphanPolicy?: CommentOrphanPolicy;

    /**
     * Permission hook. Return `false` to refuse an action for the given user.
     * A read-only or disabled editor refuses every change before this hook runs.
     *
     * @type {CommentPermissionHandler}
     * @default null
     */
    canPerform?: CommentPermissionHandler;

    /**
     * Triggers after comment state changes: a thread or reply is added, edited,
     * deleted, resolved, reopened or selected, or threads are loaded from the provider.
     *
     * @event commentChange
     */
    commentChange?: EmitType<CommentChangeEventArgs>;

    /**
     * Triggers before a comment thread is deleted. Set `args.cancel = true` to keep the thread.
     *
     * @event beforeCommentDelete
     */
    beforeCommentDelete?: EmitType<BeforeCommentDeleteEventArgs>;

    /**
     * Triggers when the comment provider starts or finishes loading, or when a provider call fails or recovers.
     *
     * @event commentSyncStateChange
     */
    commentSyncStateChange?: EmitType<CommentSyncStateChangeEventArgs>;

}