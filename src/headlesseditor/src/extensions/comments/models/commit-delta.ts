/**
 * PM-free commit delta.
 *
 * Every committed transaction flows through the plugin's `apply` and
 * produces a `CommentCommitDelta`. The delta is what `CommentSync`
 * consumes after commit. The plugin fills it; `CommentSync` reads it.
 *
 * The delta is intentionally PM-free: it carries the inputs the store
 * and the panel need, not the raw transaction.
 */

import type { ThreadAnchor } from './anchor';

/**
 * A single comment action produced by a command.
 *
 * Filled from `COMMENT_META_KEY` (the mark created by `setThread`, the
 * resolution flag on `resolveThread`, etc.). The `data` field carries
 * command-specific payload.
 *
 * Renamed from `CommentAction` to avoid the collision with the
 * permission-action union in `services/comment-permissions.ts`.
 *
 * @hidden
 */
export interface CommentMutation {
    readonly type: string;
    readonly threadId: string;
    readonly data?: Record<string, unknown>;
}

/**
 * A frozen snapshot of the anchor index and the active thread id.
 *
 * `CommentSync` publishes this to `editor.storage.comments` after every
 * non-empty commit. The panel reads it directly; the store keeps the
 * canonical data.
 *
 * @hidden
 */
export interface CommentsAnchorSnapshot {
    readonly anchors: ReadonlyMap<string, ThreadAnchor>;
    readonly activeThreadId: string | null;
}

/**
 * The delta a single dispatch produces.
 *
 * `origin` distinguishes a local edit from a remote/provider/collaboration
 * transaction so destructive orphan policies only run locally.
 * `isHistory` is true for undo and redo so the plugin can hide the
 * thread via `undone`.
 *
 * @hidden
 */
export interface CommentCommitDelta {
    readonly origin: 'local' | 'remote';
    readonly isHistory: boolean;
    readonly docChanged: boolean;
    readonly actions: readonly CommentMutation[];
    readonly anchorsChanged: readonly string[];
    readonly orphaned: readonly string[];
    readonly reattached: readonly string[];
    readonly undone: readonly string[];
    readonly restored: readonly string[];
    readonly dangling: readonly string[];
    readonly snapshot: CommentsAnchorSnapshot;
}
