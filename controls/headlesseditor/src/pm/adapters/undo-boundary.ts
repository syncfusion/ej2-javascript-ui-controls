/**
 * Undo-group helpers.
 *
 * Converting a typed `@query` into a mention must undo as ONE step that removes
 * the mention and never brings the bare `@query` back. Two undo engines are
 * involved and each is steered from the same markers:
 *
 * - prosemirror-history records one inverse per transaction group. The query
 *   removal is therefore dispatched as its own transaction that joins the typing
 *   group ({@link markUndoJoin}), and the mention insertion starts a new group
 *   ({@link markUndoBoundary}). Undoing the insertion only removes the node.
 * - The collaboration (Yjs) undo manager sees one write per editor update, so
 *   the removal is flagged ({@link markQuietRemoval}) and the collaboration
 *   extension keeps the removed text out of the undo item, while
 *   {@link markUndoBoundary} / {@link markUndoClose} open and close the item.
 *
 * Lives inside `src/pm/` because it touches ProseMirror transactions.
 *
 * @hidden
 */
import { closeHistory, PMTransaction } from '../pm-guard';

/** Transaction meta key: this change starts a new undo group. */
export const UNDO_BOUNDARY_META: string = 'sfUndoBoundary';

/** Transaction meta key: the next change after this transaction starts a new undo group. */
export const UNDO_CLOSE_META: string = 'sfUndoClose';

/** Transaction meta key: content removed by this transaction is not restored by undo. */
export const UNDO_QUIET_REMOVAL_META: string = 'sfUndoQuietRemoval';

/**
 * Marks a transaction so that prosemirror-history merges it into the previous
 * undo group, however long ago that group was last touched.
 *
 * @param {PMTransaction} tr - Transaction to mark.
 * @returns {PMTransaction} The same transaction, for chaining.
 */
export function markUndoJoin(tr: PMTransaction): PMTransaction {
    // prosemirror-history never opens a new group for a transaction that
    // carries `appendedTransaction` (it treats it as part of the current one).
    tr.setMeta('appendedTransaction', tr);
    return tr;
}

/**
 * Marks a transaction so that it starts a new undo group in every undo engine.
 *
 * @param {PMTransaction} tr - Transaction to mark.
 * @returns {PMTransaction} The same transaction, for chaining.
 */
export function markUndoBoundary(tr: PMTransaction): PMTransaction {
    closeHistory(tr);
    tr.setMeta(UNDO_BOUNDARY_META, true);
    return tr;
}

/**
 * Marks a transaction (normally an empty one appended after the change) so that
 * the next edit starts a new undo group in every undo engine.
 *
 * @param {PMTransaction} tr - Transaction to mark.
 * @returns {PMTransaction} The same transaction, for chaining.
 */
export function markUndoClose(tr: PMTransaction): PMTransaction {
    closeHistory(tr);
    tr.setMeta(UNDO_CLOSE_META, true);
    return tr;
}

/**
 * Marks a transaction whose removed content must not come back when the undo
 * item that contains it is undone (the Yjs undo manager honours it).
 *
 * @param {PMTransaction} tr - Transaction to mark.
 * @returns {PMTransaction} The same transaction, for chaining.
 */
export function markQuietRemoval(tr: PMTransaction): PMTransaction {
    tr.setMeta(UNDO_QUIET_REMOVAL_META, true);
    return tr;
}

/**
 * Whether a transaction was marked with {@link markUndoBoundary}.
 *
 * @param {PMTransaction} tr - Transaction to inspect.
 * @returns {boolean} True when the transaction starts a new undo group.
 */
export function isUndoBoundary(tr: PMTransaction): boolean {
    return tr.getMeta(UNDO_BOUNDARY_META) === true;
}

/**
 * Whether a transaction was marked with {@link markUndoClose}.
 *
 * @param {PMTransaction} tr - Transaction to inspect.
 * @returns {boolean} True when the next edit starts a new undo group.
 */
export function isUndoClose(tr: PMTransaction): boolean {
    return tr.getMeta(UNDO_CLOSE_META) === true;
}

/**
 * Whether a transaction was marked with {@link markQuietRemoval}.
 *
 * @param {PMTransaction} tr - Transaction to inspect.
 * @returns {boolean} True when its removed content is not restored by undo.
 */
export function isQuietRemoval(tr: PMTransaction): boolean {
    return tr.getMeta(UNDO_QUIET_REMOVAL_META) === true;
}
