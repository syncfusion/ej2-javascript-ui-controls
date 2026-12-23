/**
 * `canPerform` — comment permission checks.
 *
 * Every command that mutates thread data passes through `canPerform`
 * before `execute` runs. The check looks at the extension options
 * (`user`, `provider`) and the current thread state (from the plugin's
 * thread index, not the store). The function is
 * intentionally pure so the chain executor can run multiple commands
 * against the in-progress thread index.
 */

import type { CommentThread } from '../models/thread';
import type { CommentsOptions } from '../models/comments-options';
import type { ThreadIndexEntry } from '../models/thread-index';

/**
 * Operations that require a permission decision.
 *
 * @hidden
 */
export type CommentAction = 'create' | 'edit' | 'delete' | 'resolve' | 'reopen';

/**
 * Result returned by `canPerform`.
 *
 * `allowed` is the boolean the command dispatcher checks. `reason`
 * travels through so the panel can show a helpful message instead of a
 * silent failure.
 *
 * @hidden
 */
export interface CanPerformResult {
    readonly allowed: boolean;
    readonly reason?: string;
}

/**
 * Decides whether `actor` may run `action` against `target` under the
 * supplied options. `target` is `undefined` for create-style actions.
 *
 * The default rule is:
 * - Unauthenticated calls (no `options.user`) may never mutate.
 * - Thread `deletedAt` blocks every action.
 * - Resolved threads can be edited, reopened or deleted by anyone who
 *   can perform the action. The store enforces the resolved-state
 *   invariants; the command only checks who is allowed.
 *
 * @param {CommentAction} action - The mutating action the caller wants to run.
 * @param {object} actor - The caller identity; only its `id` is compared against the
 * configured user.
 * @param {CommentThread | ThreadIndexEntry} target - The thread the action applies to.
 * `undefined` for create-style actions.
 * @param {CommentsOptions} options - The extension options, consulted for the
 * configured user.
 * @returns {CanPerformResult} The permission decision along with the reason the action
 * was denied, when it was.
 *
 * @hidden
 */
export function canPerform(
    action: CommentAction,
    actor: { readonly id: string } | undefined,
    target: CommentThread | ThreadIndexEntry | undefined,
    options: CommentsOptions
): CanPerformResult {
    if (!actor || !actor.id) {
        return { allowed: false, reason: 'No active user.' };
    }
    if (!options.user || options.user.id !== actor.id) {
        return { allowed: false, reason: 'Active user does not match the configured user.' };
    }
    if (!target) {
        // Create actions have no target. Anything else must have one.
        if (action !== 'create') {
            return { allowed: false, reason: `Action "${action}" requires an existing thread.` };
        }
        return { allowed: true };
    }
    const isDeleted: boolean = 'deleted' in target
        ? target.deleted === true
        : (target as CommentThread).deletedAt !== undefined;
    if (isDeleted) {
        return { allowed: false, reason: 'Thread has been deleted.' };
    }
    return { allowed: true };
}
