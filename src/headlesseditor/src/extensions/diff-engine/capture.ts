import { PMNode, PMTransaction } from '../../pm/pm-guard';
import { DiffEngineConfig } from './diff-engine';
import { ChangeDiffResult, ChangeOperation, ChangeSet } from './models';
import { ChangeMapping } from './mapping';
import { ChangesetAdapter } from './changeset-adapter';
import { AttributeDiff } from './diff-detectors';
import { MarkDiff } from './diff-detectors';
import { SplitDiff } from './diff-detectors';
import { StructuralDiff } from './diff-detectors';

/**
 * capture-policy.ts — which applied transactions become change operations.
 *
 * The policy is explicit so programmatic replacements and resolution edits are
 * not silently treated as user edits. Track Changes supplies the flags later;
 * this module only reads them.
 *
 * @hidden
 */

/**
 * Decides whether one applied transaction is recorded.
 *
 * @hidden
 */
export class CapturePolicy {
    /**
     * Returns true when the transaction changed the document and was not excluded.
     *
     * Selection-only transactions are skipped. A transaction is also skipped when
     * it carries `programmatic`, `addToHistory: false` (appended side effects),
     * or `trackingResolution` (an accept/reject edit that must not be recorded
     * again). The resolution flag may be `true` or a result object.
     *
     * @param {PMTransaction} transaction - The transaction that was applied.
     * @returns {boolean} Whether capture should record it.
     * @hidden
     */
    public static shouldCapture(transaction: PMTransaction): boolean {
        if (!transaction.docChanged || transaction.steps.length === 0) {
            return false;
        }
        if (transaction.getMeta('programmatic') === true) {
            return false;
        }
        if (transaction.getMeta('trackingResolution')) {
            return false;
        }
        if (transaction.getMeta('addToHistory') === false) {
            return false;
        }
        return true;
    }
}

/**
 * operation-log.ts — operations accumulated across applied transactions.
 *
 * One transaction produces a change set. The log keeps those operations and
 * maps every earlier operation through each later transaction, so a caller can
 * ask where a recorded change sits after further edits.
 *
 * The log does not know about authors, pending status, or accept/reject.
 *
 * @hidden
 */

/**
 * Accumulates captured operations and keeps their positions current.
 *
 * @hidden
 */
export class OperationLog {
    private operations: ChangeOperation[] = [];

    /**
     * Captures one applied transaction and maps earlier operations through it.
     *
     * A transaction the capture policy skips still maps existing operations,
     * because the document moved even though the edit itself is not recorded.
     * Selection-only transactions leave the log unchanged.
     *
     * @param {PMTransaction} transaction - The applied transaction.
     * @param {PMNode} beforeDoc - The document the transaction started from.
     * @param {PMNode} afterDoc - The document after the transaction.
     * @param {DiffEngineConfig} config - Version labels for the new change set.
     * @returns {ChangeSet} Operations captured from this transaction only.
     * @hidden
     */
    public record(
        transaction: PMTransaction,
        beforeDoc: PMNode,
        afterDoc: PMNode,
        config: DiffEngineConfig
    ): ChangeSet {
        const captured: ChangeSet = TransactionChangeCapture.capture(
            transaction,
            beforeDoc,
            afterDoc,
            config
        ).changes;
        const mapped: ChangeSet = ChangeMapping.mapChangeSet(
            { id: 'log', baseVersion: config.baseVersion, operations: this.operations },
            transaction
        );
        this.operations = mapped.operations.concat(captured.operations);
        return captured;
    }

    /**
     * Returns the accumulated operations at the latest recorded version.
     *
     * The array is a copy. Mutating it does not change the log.
     *
     * @returns {ChangeOperation[]} Operations in capture order, with mapped positions.
     * @hidden
     */
    public getOperations(): ChangeOperation[] {
        return this.operations.slice();
    }

    /**
     * Removes operations that must not stay in the log.
     *
     * A deletion that only removes a pending insertion is not a new user edit.
     * Mapping already marks that insertion stale; keeping the deletion would
     * surface it again on the next capture.
     *
     * @param {string[]} ids - Operation ids to remove.
     * @returns {void}
     * @hidden
     */
    /**
     * Replaces the log with operations restored from a sideband payload.
     *
     * Positions are taken as already current for the paired document. Later
     * captures still map them forward.
     *
     * @param {ChangeOperation[]} operations - Pending operations to keep.
     * @returns {void}
     * @hidden
     */
    public replace(operations: ChangeOperation[]): void {
        this.operations = operations.slice();
    }

    public drop(ids: string[]): void {
        if (ids.length === 0) {
            return;
        }
        this.operations = this.operations.filter((operation: ChangeOperation): boolean => {
            return ids.indexOf(operation.id) === -1;
        });
    }
}

/**
 * transaction-change-capture.ts — records one applied transaction as operations.
 *
 * This is the lifecycle around detection. It does not dispatch the transaction
 * and it does not attach to the editor. The caller already applied the
 * transaction and passes both documents.
 *
 * @hidden
 */

/**
 * Captures insert, delete, and replace operations from one transaction.
 *
 * @hidden
 */
export class TransactionChangeCapture {
    /**
     * Records the transaction when the capture policy allows it.
     *
     * A skipped transaction returns an equal, empty change set so callers can
     * append the result without a special case. Mark, attribute, and structure
     * detection are not performed here.
     *
     * @param {PMTransaction} transaction - The applied transaction.
     * @param {PMNode} beforeDoc - The document the transaction started from.
     * @param {PMNode} afterDoc - The document after the transaction.
     * @param {DiffEngineConfig} config - Version labels stored on the change set.
     * @returns {ChangeDiffResult} Detected operations, or an empty equal result.
     * @hidden
     */
    public static capture(
        transaction: PMTransaction,
        beforeDoc: PMNode,
        afterDoc: PMNode,
        config: DiffEngineConfig
    ): ChangeDiffResult {
        if (!CapturePolicy.shouldCapture(transaction)) {
            return { changes: emptyChangeSet(config), isEqual: true };
        }
        const content: ChangeDiffResult = ChangesetAdapter.detect(transaction, beforeDoc, afterDoc, config);
        const nextId: () => string = (): string => ChangesetAdapter.nextId();
        const splits: ChangeOperation[] = SplitDiff.detect(transaction, beforeDoc, afterDoc, nextId);
        // The structural detector reports the second half of a split as an
        // inserted block. The split operation already records both halves,
        // so that inserted block is a duplicate description of the same edit.
        const structural: ChangeOperation[] = StructuralDiff.detect(transaction, beforeDoc, afterDoc, nextId)
            .filter((operation: ChangeOperation): boolean => !coveredBySplit(operation, splits));
        const extra: ChangeOperation[] = []
            .concat(MarkDiff.detect(transaction, beforeDoc, afterDoc, nextId))
            .concat(AttributeDiff.detect(transaction, beforeDoc, afterDoc, nextId))
            .concat(structural)
            .concat(splits);
        if (extra.length === 0) {
            return content;
        }
        // A structural operation already describes the whole block. The content
        // detector's insert/delete/replace of that same range would be a second
        // description of the same edit.
        const contentOps: ChangeOperation[] = content.changes.operations.filter(
            (operation: ChangeOperation): boolean =>
                !coveredByStructure(operation, structural) && !isSplitPointInsertion(operation, splits)
        );
        const operations: ChangeOperation[] = contentOps.concat(extra);
        return {
            changes: {
                id: content.changes.id,
                baseVersion: content.changes.baseVersion,
                targetVersion: content.changes.targetVersion,
                operations
            },
            isEqual: false
        };
    }
}

/**
 * Returns true when an insert operation is the collapsed split point.
 *
 * The content detector reports the position between the two halves of a
 * split as an insert with no proposed content. The split operation already
 * records both halves, so that insertion is a duplicate description of the
 * same edit.
 *
 * @param {ChangeOperation} operation - The operation to test.
 * @param {ChangeOperation[]} splits - Split operations from the same transaction.
 * @returns {boolean} Whether the operation is the split point's insertion.
 * @hidden
 */
function isSplitPointInsertion(operation: ChangeOperation, splits: ChangeOperation[]): boolean {
    if (operation.type !== 'insert' || !operation.range || splits.length === 0) {
        return false;
    }
    if (operation.proposed.content.length > 0) {
        return false;
    }
    for (let i: number = 0; i < splits.length; i++) {
        // The index is a bounded loop counter over the array built above, not
        // caller-controlled input.
        // eslint-disable-next-line security/detect-object-injection
        const split: ChangeOperation = splits[i];
        if (split.type !== 'structure' || !split.range) {
            continue;
        }
        if (operation.range.from >= split.range.from && operation.range.from <= split.range.to) {
            return true;
        }
    }
    return false;
}

/**
 * Returns true when an operation describes a half of a recorded split.
 *
 * The structural detector reports the second half of a split as an inserted
 * block. The split operation already records both halves, so that inserted
 * block is a duplicate description of the same edit.
 *
 * @param {ChangeOperation} operation - The operation to test.
 * @param {ChangeOperation[]} splits - Split operations from the same transaction.
 * @returns {boolean} Whether the operation is part of a recorded split.
 * @hidden
 */
function coveredBySplit(operation: ChangeOperation, splits: ChangeOperation[]): boolean {
    if (operation.type !== 'structure' || !operation.range || !operation.metadata) {
        return false;
    }
    if (operation.metadata.action !== 'inserted') {
        return false;
    }
    for (let i: number = 0; i < splits.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        const split: ChangeOperation = splits[i];
        if (split.type !== 'structure' || !split.range) {
            continue;
        }
        if (operation.range.from >= split.range.from && operation.range.from <= split.range.to) {
            return true;
        }
    }
    return false;
}

/**
 * Returns true when a content operation is the same edit as a structural one.
 *
 * An inserted block is a collapsed content range at the insertion point. A
 * deleted or replaced block covers the block's original range.
 *
 * @param {ChangeOperation} operation - A content operation.
 * @param {ChangeOperation[]} structural - Structural operations from the same transaction.
 * @returns {boolean} Whether the content operation should be dropped.
 * @hidden
 */
function coveredByStructure(operation: ChangeOperation, structural: ChangeOperation[]): boolean {
    if (operation.type !== 'insert' && operation.type !== 'delete' && operation.type !== 'replace') {
        return false;
    }
    for (let i: number = 0; i < structural.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        const structure: ChangeOperation = structural[i];
        if (structure.type !== 'structure' || structure.range === undefined) {
            continue;
        }
        if (structure.range.from === operation.range.from && structure.range.to === operation.range.to) {
            return true;
        }
        // A deleted block already describes everything inside it. A text
        // delete that falls within the removed block would restore the same
        // content a second time when it is rejected, so it is a duplicate
        // description of the same edit.
        const deletedBlock: boolean = !!structure.metadata
            && (structure.metadata['action'] === 'deleted' || structure.metadata['action'] === 'merge');
        if (deletedBlock && operation.range.from <= structure.range.to
            && operation.range.to >= structure.range.from) {
            return true;
        }
    }
    return false;
}

/**
 * Builds an empty change set that still carries the caller version labels.
 *
 * @param {DiffEngineConfig} config - Version labels.
 * @returns {ChangeSet} A change set with no operations.
 * @hidden
 */
function emptyChangeSet(config: DiffEngineConfig): ChangeSet {
    const changes: ChangeSet = {
        id: 'cs-skipped',
        baseVersion: config.baseVersion,
        operations: []
    };
    if (config.targetVersion !== undefined) {
        changes.targetVersion = config.targetVersion;
    }
    return changes;
}
