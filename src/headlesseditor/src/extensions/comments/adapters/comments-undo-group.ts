/**
 * Undo group helper.
 *
 * In collaborative mode, creating or deleting a thread starts its own undo group. The Yjs undo manager
 * would otherwise merge the anchor change with typing made a moment before, and one undo would revert
 * both. The group is closed again by the comments plugin (`appendTransaction`).
 *
 * @hidden
 */
import type { PMTransaction } from '../../../pm/pm-guard';
import { markUndoBoundary } from '../../../pm/adapters/undo-boundary';

/**
 * Starts a new undo group for a transaction that creates or deletes a thread, but only when a
 * collaborative provider is installed. A standalone editor keeps its current grouping, because
 * `markUndoBoundary` also closes the ProseMirror history group.
 *
 * @param {PMTransaction} tr The create or delete transaction.
 * @param {Function} isCollaborative Tells whether a collaborative provider is installed.
 * @returns {void} Nothing; the transaction is marked.
 * @hidden
 */
export function startUndoGroup(tr: PMTransaction, isCollaborative: () => boolean): void {
    if (isCollaborative()) {
        markUndoBoundary(tr);
    }
}
