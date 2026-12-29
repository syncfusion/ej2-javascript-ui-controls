/**
 * Comment data model.
 *
 * Every type is PM-free. The model is consumed by `CommentStore`, the
 * panel UI, and the public query API. Position data never lives on
 * the thread; the thread carries `quote` for display and orphan
 * diagnostics, and the comments plugin state (`getAnchors(state)`) is the source of truth
 * for positions.
 */

/**
 * Author identity attached to every comment message.
 *
 * `id` is stable across the session; `name` and `avatarUrl` are display
 * data that the host may localize.
 *
 * @public
 */
export interface CommentAuthor {
    /** Stable identifier of the author. */
    readonly id: string;
    /** Display name shown in the UI. */
    readonly name: string;
    /** URL of the author's avatar image. */
    readonly avatarUrl?: string;
    /** Color used to render the author. */
    readonly color?: string;
}

/**
 * Format of a comment body.
 *
 * - `'text'` - `value` is plain text.
 * - `'html'` - `value` is an HTML fragment produced by the host's comment input.
 *   The engine stores it as given and never renders it; the host must sanitize
 *   it before it reaches the DOM.
 *
 * @public
 */
export type CommentContentFormat = 'text' | 'html';

/**
 * Comment body. The value is stored as given.
 *
 * The empty-content guard of `createComment` and `updateComment` checks
 * `value.trim()`, so a host that stores `'html'` must reject markup with no
 * visible text (for example `<p></p>`) before it calls the command.
 *
 * @public
 */
export interface CommentContent {
    /** Content format: plain text or an HTML fragment. */
    readonly format: CommentContentFormat;
    /** The comment body in the given format. */
    readonly value: string;
}

/**
 * A single comment message inside a thread. `messages[0]` is the root
 * comment that created the thread.
 *
 * @public
 */
export interface CommentMessage {
    /** Id of the message. */
    readonly id: string;
    /** Id of the thread the message belongs to. */
    readonly threadId: string;
    /** Who wrote the message. */
    readonly author: CommentAuthor;
    /** Body of the message. */
    readonly content: CommentContent;
    /** ISO timestamp of creation. */
    readonly createdAt: string;
    /** ISO timestamp of the last edit. */
    readonly updatedAt?: string;
    /** ISO timestamp set when the message was deleted. */
    readonly deletedAt?: string;
    /**
     * Host-defined data stored with the message.
     *
     * @hidden
     */
    readonly data?: Readonly<Record<string, unknown>>;
}

/**
 * Whether the thread is still open or has been resolved.
 *
 * @public
 */
export type ThreadStatus = 'open' | 'resolved';

/**
 * The full thread record. Persisted by the provider and surfaced through
 * the store. The version field drives optimistic concurrency.
 *
 * @public
 */
export interface CommentThread {
    /** Id of the thread. */
    readonly id: string;
    /**
     * Document the thread belongs to.
     *
     * @hidden
     */
    readonly documentId: string;
    /**
     * Kind of anchor the thread uses. Always `content`.
     *
     * @hidden
     */
    readonly anchorKind: 'content';
    /**
     * Text the thread was anchored to, kept for display and orphan diagnostics.
     *
     * @hidden
     */
    readonly quote?: string;
    /** Whether the thread is open or resolved. */
    readonly status: ThreadStatus;
    /** Who resolved the thread. */
    readonly resolvedBy?: CommentAuthor;
    /** ISO timestamp of when the thread was resolved. */
    readonly resolvedAt?: string;
    /** Who created the thread. */
    readonly createdBy: CommentAuthor;
    /** ISO timestamp of creation. */
    readonly createdAt: string;
    /** ISO timestamp of the last change. */
    readonly updatedAt: string;
    /**
     * ISO timestamp set when the thread was deleted.
     *
     * @hidden
     */
    readonly deletedAt?: string;
    /** The root comment followed by its replies. */
    readonly messages: readonly CommentMessage[];
    /**
     * Revision counter used for optimistic concurrency.
     *
     * @hidden
     */
    readonly version: number;
    /**
     * Host-defined data stored with the thread.
     *
     * @hidden
     */
    readonly data?: Readonly<Record<string, unknown>>;
}
