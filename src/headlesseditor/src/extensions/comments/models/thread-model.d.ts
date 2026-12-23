
/**
* Author identity attached to every comment message.
*
* `id` is stable across the session; `name` and `avatarUrl` are display
* data that the host may localize.
*
* @public
*/

export interface CommentAuthorModel {
    /** Stable identifier of the author. */
    id: string;
    /** Display name shown in the UI. */
    name: string;
    /** URL of the author's avatar image. */
    avatarUrl?: string;
    /** Color used to render the author. */
    color?: string;
}

/**
* Comment body. The value is stored as given.
*
* The empty-content guard of `createComment` and `updateComment` checks
* `value.trim()`, so a host that stores `'html'` must reject markup with no
* visible text (for example `<p></p>`) before it calls the command.
*
* @public
*/

export interface CommentContentModel {
    /** Content format: plain text or an HTML fragment. */
    format: CommentContentFormat;
    /** The comment body in the given format. */
    value: string;
}

/**
* A single comment message inside a thread. `messages[0]` is the root
* comment that created the thread.
*
* @public
*/

export interface CommentMessageModel {
    /** Id of the message. */
    id: string;
    /** Id of the thread the message belongs to. */
    threadId: string;
    /** Who wrote the message. */
    author: CommentAuthor;
    /** Body of the message. */
    content: CommentContent;
    /** ISO timestamp of creation. */
    createdAt: string;
    /** ISO timestamp of the last edit. */
    updatedAt?: string;
    /** ISO timestamp set when the message was deleted. */
    deletedAt?: string;
}

/**
* The full thread record. Persisted by the provider and surfaced through
* the store. The version field drives optimistic concurrency.
*
* @public
*/

export interface CommentThreadModel {
    /** Id of the thread. */
    id: string;
    /** ISO timestamp of creation. */
    createdAt: string;
    /** ISO timestamp of the last change. */
    updatedAt: string;
}

