import { ChildProperty, Property, Event, EmitType } from '@syncfusion/ej2-base';
import { CommentOrphanPolicy, CommentProvider, CommentUser } from '@syncfusion/ej2-headless-editor';
import { BeforeCommentDeleteEventArgs, CommentChangeEventArgs, CommentSyncStateChangeEventArgs } from '../interface';

/**
 * Action checked by `commentSettings.canPerform`.
 *
 * - `create` - add a thread or a reply, edit a message, resolve or reopen a thread.
 * - `delete` - delete a thread.
 *
 * The comments engine passes `create` for every change except a thread delete,
 * so the hook works as an on/off switch for changes plus a separate switch for deletes.
 */
export type CommentPermissionAction = 'create' | 'edit' | 'delete' | 'resolve' | 'reopen';

/**
 * Permission hook for comment changes. Return `false` to refuse the action.
 */
export type CommentPermissionHandler = (action: CommentPermissionAction, actor: { readonly id: string }) => boolean;

/**
 * Configures comments in the Rich Text Editor. Read when `commentsExtension` is bound,
 * so changes made after render take effect after the editor is re-rendered.
 *
 * - `user` - Local user. Required: without it every comment change is refused.
 * - `documentId` - Key the provider uses to load and save the threads of this document.
 * - `provider` - Persistence provider. Without one, comments live only in the editor session.
 * - `orphanPolicy` - What happens to a thread when the commented content is deleted.
 * - `canPerform` - Permission hook. A read-only or disabled editor refuses every change on its own.
 */
export class CommentSettings extends ChildProperty<CommentSettings> {
    /**
     * Local user who creates, replies to, edits, resolves and deletes comments.
     * Only the author of a message can edit or delete it.
     *
     * @type {CommentUser}
     * @default null
     */
    @Property(null)
    public user: CommentUser;

    /**
     * Logical document id used by the persistence provider.
     *
     * @type {string}
     * @default 'default'
     */
    @Property('default')
    public documentId: string;

    /**
     * Persistence provider, such as `IndexedDbCommentProvider`.
     * Without a provider, comments are not persisted.
     *
     * @type {CommentProvider}
     * @default null
     */
    @Property(null)
    public provider: CommentProvider;

    /**
     * What happens to a thread when an edit removes all of its commented content:
     * * `'resolve'` - The thread is resolved and moves to the Resolved list.
     * * `'keep'` - The thread stays open without a highlight.
     * * `'delete'` - The thread is deleted. `beforeCommentDelete` is raised first.
     *
     * @type {CommentOrphanPolicy}
     * @default 'resolve'
     */
    @Property('resolve')
    public orphanPolicy: CommentOrphanPolicy;

    /**
     * Permission hook. Return `false` to refuse an action for the given user.
     * A read-only or disabled editor refuses every change before this hook runs.
     *
     * @type {CommentPermissionHandler}
     * @default null
     */
    @Property(null)
    public canPerform: CommentPermissionHandler;

    /**
     * Triggers after comment state changes: a thread or reply is added, edited,
     * deleted, resolved, reopened or selected, or threads are loaded from the provider.
     *
     * @event commentChange
     */
    @Event()
    public commentChange: EmitType<CommentChangeEventArgs>;

    /**
     * Triggers before a comment thread is deleted. Set `args.cancel = true` to keep the thread.
     *
     * @event beforeCommentDelete
     */
    @Event()
    public beforeCommentDelete: EmitType<BeforeCommentDeleteEventArgs>;

    /**
     * Triggers when the comment provider starts or finishes loading, or when a provider call fails or recovers.
     *
     * @event commentSyncStateChange
     */
    @Event()
    public commentSyncStateChange: EmitType<CommentSyncStateChangeEventArgs>;
}
