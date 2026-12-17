/**
 * `CommentProvider` interface.
 *
 * Providers own persistence. `IndexedDbCommentProvider` and
 * `RemoteCommentProvider` persist threads, and
 * `OfflineQueueProvider` wraps any provider so changes made while offline are
 * replayed later. The base interface stays small: every capability beyond
 * `loadThreads` / `createThread` / `updateThread` / `deleteThread` /
 * `purgeThread` / `subscribe` is optional, so an existing provider keeps working.
 */

import type { CommentMessage, CommentThread } from '../models/thread';

/**
 * What a provider can do. Both flags default to `false` when absent.
 *
 * @hidden
 */
export interface ProviderCapabilities {
    /** Changes made elsewhere arrive through `subscribe` without polling. */
    readonly realtime: boolean;
    /** Mutations are queued and replayed when the connection returns. */
    readonly offline: boolean;
}

/**
 * A change that originated outside this editor. It is applied through a meta-only,
 * non-history transaction with origin `remote`.
 *
 * @hidden
 */
export type ProviderChange =
    | { readonly type: 'threadUpserted'; readonly thread: CommentThread }
    | { readonly type: 'threadDeleted'; readonly threadId: string };

/**
 * The context a provider receives when it connects.
 *
 * @hidden
 */
export interface ProviderConnectContext {
    readonly documentId: string;
    readonly user?: { readonly id: string; readonly name: string };
}

/**
 * CRUD surface a provider must implement. Every method is async even
 * when the local implementation resolves synchronously, so consumers
 * can stay agnostic.
 *
 * @public
 */
export interface CommentProvider {
    /** Stable identifier used by the panel and the diagnostics. */
    readonly id: string;

    /** What this provider supports. Absent means `{ realtime: false, offline: false }`. */
    readonly capabilities?: ProviderCapabilities;

    /** Opens the connection before the first load. Optional. */
    connect?(context: ProviderConnectContext): Promise<void>;

    /** Closes the connection when the editor is destroyed. Optional. */
    disconnect?(): Promise<void>;

    /**
     * Adds a reply. Optional: when absent the sync persists a reply by calling
     * `updateThread` with the whole thread.
     */
    createComment?(threadId: string, comment: CommentMessage): Promise<CommentMessage>;

    /** Edits a reply. Optional, with the same fallback as `createComment`. */
    updateComment?(threadId: string, commentId: string, patch: Partial<CommentMessage>): Promise<CommentMessage>;

    /** Soft-deletes a reply. Optional, with the same fallback as `createComment`. */
    deleteComment?(threadId: string, commentId: string): Promise<void>;

    /** Loads every thread for the document. */
    loadThreads(documentId: string): Promise<readonly CommentThread[]>;

    /** Inserts a brand-new thread. Returns the persisted thread (with id). */
    createThread(thread: CommentThread): Promise<CommentThread>;

    /**
     * Replaces the persisted thread. `baseVersion` is the version the caller last
     * saw; a provider that detects a conflict may reject or merge.
     */
    updateThread(thread: CommentThread, baseVersion?: number): Promise<CommentThread>;

    /** Marks the thread as deleted (soft). Returns the tombstone. */
    deleteThread(threadId: string): Promise<void>;

    /** Hard-removes the thread (no tombstone). */
    purgeThread(threadId: string): Promise<void>;

    /**
     * Subscribes to provider-side changes (another tab, a remote
     * collaborator, etc.). The returned function unsubscribes.
     */
    subscribe(listener: (change?: ProviderChange) => void): () => void;
}
