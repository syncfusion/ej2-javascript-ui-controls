/**
 * Configuration options for the comments extension.
 *
 * Every option has a default. A host does not need to set any of them; a host that only needs inline
 * comments can register the extension with no `configure()` call.
 *
 */

import type { CommentProvider } from '../services/comment-provider';
import type {
    CommentBeforeDeletePayload,
    CommentShortcutPayload,
    CommentSyncStatePayload,
    CommentThreadsChangedPayload
} from '../events/comment-event-payloads';

/**
 * Overrides thread-id generation.
 *
 * @hidden
 */
export type CommentIdGenerator = () => string;

/**
 * User identity that authored or received a comment.
 *
 * @public
 */
export interface CommentUser {
    /** Stable identifier of the user. Used for ownership and permission checks. */
    readonly id: string;
    /** Display name shown in comments and threads. */
    readonly name: string;
    /** URL of the user's avatar image. */
    readonly avatarUrl?: string;
    /** Color used to render the user. */
    readonly color?: string;
}

/**
 * Orphan policy when an edit removes the anchor of an existing thread.
 *
 * @public
 */
export type CommentOrphanPolicy = 'keep' | 'resolve' | 'delete';

/**
 * Behaviour when pasting text that already carries a `data-comment-thread`.
 *
 * @hidden
 */
export type CommentPasteDuplicate = 'strip' | 'keep';

/**
 * What to do with externally-pasted comment markup.
 *
 * @hidden
 */
export type CommentPasteExternal = 'strip' | 'keep';

/**
 * Maps a thread to the element id used for `aria-describedby`.
 *
 * @hidden
 */
export type CommentDescribedBy = (threadId: string) => string | undefined;

/**
 * Options of the comments extension. Every field is optional.
 *
 * @public
 */
export interface CommentsOptions {
    /** Logical document id, used by the persistence layer. Defaults to `'default'`. */
    readonly documentId?: string;

    /** Identity of the local user. Defaults to an anonymous placeholder. */
    readonly user?: CommentUser;

    /**
     * Persistence provider. Without one, comments live in the editor for the
     * session and are not persisted.
     */
    readonly provider?: CommentProvider;

    /** Keyboard shortcut that fires `commentShortcutPressed`. Empty disables the shortcut. */
    readonly shortcut?: string;

    /**
     * Node names that can carry a `commentThreads` attribute. Nodes that cannot hold a
     * text highlight (images, code blocks, rules, line breaks) anchor through it.
     * Defaults to `['*']`, every node; pass a list to restrict it.
     *
     * @hidden
     */
    readonly blockNodeTypes?: readonly string[];

    /** What to do when an edit removes an anchor. Defaults to `'delete'`. */
    readonly orphanPolicy?: CommentOrphanPolicy;

    /**
     * How to handle a paste that already carries an existing thread id. The
     * default `keep` makes the pasted copy part of the same thread; `strip` pastes
     * plain text.
     *
     * @hidden
     */
    readonly onPasteDuplicate?: CommentPasteDuplicate;

    /**
     * How to handle external comment markup on paste. Defaults to `'strip'`.
     *
     * @hidden
     */
    readonly pasteExternal?: CommentPasteExternal;

    /**
     * Step count above which the anchor tracker does a full rebuild.
     *
     * @hidden
     */
    readonly fullRebuildThreshold?: number;

    /**
     * Maps a thread id to a panel element id for `aria-describedby`.
     *
     * @hidden
     */
    readonly describedBy?: CommentDescribedBy;

    /**
     * Called after any comment state changes (threads, replies, status, anchors, active thread).
     * Receives the same payload as the `commentThreadsChanged` event.
     */
    readonly onThreadsChanged?: (payload: CommentThreadsChangedPayload) => void;

    /**
     * Called when the synchronization state changes (loading, ready, error).
     * Receives the same payload as the `commentSyncStateChanged` event.
     */
    readonly onSyncStateChanged?: (payload: CommentSyncStatePayload) => void;

    /**
     * Called when the configured `shortcut` is pressed.
     * Receives the same payload as the `commentShortcutPressed` event.
     */
    readonly onShortcutPressed?: (payload: CommentShortcutPayload) => void;

    /**
     * Called before a thread is deleted. Set `event.cancel = true` to stop the deletion.
     * Receives the same payload and event as the `beforeCommentThreadDelete` event.
     */
    readonly onBeforeThreadDelete?: (payload: CommentBeforeDeletePayload, event: { cancel: boolean }) => void;

    /**
     * Permission hook. Return `false` to refuse an action. A read-only
     * editor does not block comment commands by itself; the host maps its own
     * permission model here.
     */
    readonly canPerform?: (action: 'create' | 'edit' | 'delete' | 'resolve' | 'reopen', actor: { readonly id: string }) => boolean;

    /**
     * Override thread-id generation. Defaults to the built-in generator.
     *
     * @hidden
     */
    readonly idGenerator?: CommentIdGenerator;
}

/**
 * Returns the default options for the comments extension.
 *
 * The defaults are deliberately minimal: anonymous user, no provider, no
 * shortcut, no block-node coverage (the mark is always available, but the
 * block attribute is opt-in through `blockNodeTypes`), and `keep` orphan
 * policy so an edit never deletes thread data without an explicit action.
 *
 * @returns {CommentsOptions} The default option set.
 * @hidden
 */
export function defaultCommentsOptions(): CommentsOptions {
    return {
        documentId: 'default',
        user: { id: 'anonymous', name: 'Anonymous' },
        shortcut: '',
        blockNodeTypes: ['*'],
        orphanPolicy: 'delete',
        onPasteDuplicate: 'keep',
        pasteExternal: 'strip',
        fullRebuildThreshold: 50
    };
}
