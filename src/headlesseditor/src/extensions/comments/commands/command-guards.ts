/**
 * Command guards.
 *
 * A `command-guards.ts` file owns the small predicates every command
 * runs against the plugin's thread index. They are PM-free because the
 * thread index in plugin state is PM-free.
 */

import type { ThreadIndexEntry } from '../models/thread-index';
import type { CommentAuthor } from '../models/thread';
import type { CommentsOptions } from '../models/comments-options';
import { canPerform, type CanPerformResult } from '../services/comment-permissions';

/**
 * Result of a guard. The command dispatcher rejects a command when
 * `allowed === false`; the `reason` flows through to the panel so the
 * user sees a helpful message.
 *
 * @internal
 */
export type GuardResult = CanPerformResult;

/**
 * Asserts the actor exists and matches the configured user. This is an
 * identity check only; it has no thread to inspect, so it uses the
 * target-less `'create'` action. Per-thread checks (existence, status,
 * ownership) are separate guards below.
 *
 * @param {object} actor Active user, or `undefined` when nobody is signed in.
 * @param {object} options Resolved comments options.
 * @param {string} action Action the host's `canPerform` hook is asked about.
 * @returns {object} An allowed result, or a rejection carrying a `reason` for the panel.
 * @internal
 */
export function guardActor(
    actor: { readonly id: string } | undefined,
    options: CommentsOptions,
    action: 'create' | 'edit' | 'delete' | 'resolve' | 'reopen' = 'create'
): GuardResult {
    // Identity is always checked as `create` (no target); `action` is only
    // what the host's `canPerform` hook sees.
    const identity: GuardResult = canPerform('create', actor, undefined, options);
    if (!identity.allowed) {
        return identity;
    }
    if (actor && options.canPerform && !options.canPerform(action, actor)) {
        return { allowed: false, reason: `Action "${action}" is not permitted.` };
    }
    return identity;
}

/**
 * Asserts the thread exists in the thread index. Returns the index
 * entry so the caller can read its fields.
 *
 * @param {string} threadId Id of the thread to look up.
 * @param {Map} threadIndex Live thread index read from plugin state.
 * @returns {object} The index entry, or a rejection carrying a `reason` for the panel.
 * @internal
 */
export function guardThreadExists(
    threadId: string,
    threadIndex: ReadonlyMap<string, ThreadIndexEntry>
): ThreadIndexEntry | GuardResult {
    const entry: ThreadIndexEntry | undefined = threadIndex.get(threadId);
    if (!entry) {
        return { allowed: false, reason: `Thread "${threadId}" does not exist.` };
    }
    if (entry.deleted) {
        return { allowed: false, reason: `Thread "${threadId}" has been deleted.` };
    }
    return entry;
}

/**
 * Asserts the thread is open (not resolved). `resolveThread` and
 * `reopenThread` use this; `setThread` ignores it.
 *
 * @param {object} entry Index entry of the thread being checked.
 * @param {string} action Action that requires the thread to be in a given status.
 * @returns {object} An allowed result, or a rejection carrying a `reason` for the panel.
 * @internal
 */
export function guardThreadOpen(
    entry: ThreadIndexEntry,
    action: 'resolve' | 'reopen'
): GuardResult {
    if (action === 'resolve' && entry.status === 'resolved') {
        return { allowed: false, reason: 'Thread is already resolved.' };
    }
    if (action === 'reopen' && entry.status === 'open') {
        return { allowed: false, reason: 'Thread is already open.' };
    }
    return { allowed: true };
}

/**
 * Asserts the supplied actor owns the thread.
 *
 * @param {object} entry Index entry of the thread whose creator is compared.
 * @param {object} actor Active user, or `undefined` when nobody is signed in.
 * @returns {object} An allowed result, or a rejection carrying a `reason` for the panel.
 * @internal
 */
export function guardOwnership(
    entry: ThreadIndexEntry,
    actor: CommentAuthor | undefined
): GuardResult {
    if (!actor) {
        return { allowed: false, reason: 'No active user.' };
    }
    if (entry.createdById !== actor.id) {
        return { allowed: false, reason: 'Active user did not create the thread.' };
    }
    return { allowed: true };
}
