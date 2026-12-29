/**
 * Origin classifier — tells an extension where a transaction came from.
 *
 * Collaboration knows which transactions were applied from a remote peer or by
 * a shared undo manager. Features such as Track Changes must not capture those
 * as local edits, but they must not import the collaboration layer either. This
 * module is the small meeting point: an extension registers a classifier for an
 * editor, and any other extension asks the registry. It holds no Yjs or
 * ProseMirror types.
 *
 * @hidden
 */

/**
 * The minimal transaction surface a classifier reads.
 *
 * @hidden
 */
export interface OriginTransactionLike {
    /**
     * Reads the metadata stored under a key on the transaction.
     *
     * @param {unknown} key - The metadata key.
     * @returns {unknown} The stored value, if any.
     */
    getMeta(key: unknown): unknown;
}

/**
 * Where a transaction came from. `undefined` means a local edit.
 *
 * @hidden
 */
export type TransactionOrigin = 'remote' | 'undo' | undefined;

/**
 * Classifies transactions for one editor.
 *
 * @hidden
 */
export interface OriginClassifier {
    /**
     * Reports the origin of a transaction.
     *
     * @param {OriginTransactionLike} transaction - The transaction to classify.
     * @returns {TransactionOrigin} `'remote'`, `'undo'`, or `undefined` for a local edit.
     */
    classify(transaction: OriginTransactionLike): TransactionOrigin;
}

const classifiers: WeakMap<object, OriginClassifier> = new WeakMap();

/**
 * Registers the classifier for an editor, replacing any earlier one.
 *
 * @param {object} editor - The editor the classifier belongs to.
 * @param {OriginClassifier} classifier - The classifier.
 * @returns {void}
 * @hidden
 */
export function registerOriginClassifier(editor: object, classifier: OriginClassifier): void {
    classifiers.set(editor, classifier);
}

/**
 * Removes the classifier registered for an editor.
 *
 * @param {object} editor - The editor to clear.
 * @returns {void}
 * @hidden
 */
export function unregisterOriginClassifier(editor: object): void {
    classifiers.delete(editor);
}

/**
 * Returns the classifier registered for an editor, if any.
 *
 * @param {object} editor - The editor to look up.
 * @returns {OriginClassifier | undefined} The classifier, or undefined when none is registered.
 * @hidden
 */
export function getOriginClassifier(editor: object): OriginClassifier | undefined {
    return classifiers.get(editor);
}
