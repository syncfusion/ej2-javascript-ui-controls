/**
 * diff-engine.ts — entry point for generic document comparison.
 *
 * Phase 2 detects insert, delete, and replace operations from one transaction.
 * Phase 3 records those operations and maps them through later transactions.
 * Phase 4 adds mark, attribute, and structure detection on the same capture
 * path. This class never dispatches.
 *
 * @hidden
 */

import { ChangeDiffResult, ChangeOperation, ChangeSet, OperationApplyResult, OperationValidation } from './models';
import { ChangesetAdapter } from './changeset-adapter';
import { OperationAdapter } from './operation-adapter';
import { PMNode, PMTransaction } from '../../pm/pm-guard';
import { TransactionChangeCapture } from './capture';
import { ChangeMapping } from './mapping';

/**
 * Compares document versions and returns headless change operations.
 *
 * @hidden
 */
export class DiffEngine {
    /**
     * Detects content operations in one applied transaction.
     *
     * @param {PMTransaction} transaction - The applied transaction.
     * @param {PMNode} beforeDoc - The document the transaction started from.
     * @param {PMNode} afterDoc - The document after the transaction.
     * @param {DiffEngineConfig} config - Version labels stored on the change set.
     * @returns {ChangeDiffResult} Insert, delete, and replace operations. Never a ProseMirror object.
     * @hidden
     */
    public static diffTransaction(
        transaction: PMTransaction,
        beforeDoc: PMNode,
        afterDoc: PMNode,
        config: DiffEngineConfig
    ): ChangeDiffResult {
        return ChangesetAdapter.detect(transaction, beforeDoc, afterDoc, config);
    }

    /**
     * Records one applied transaction when the capture policy allows it.
     *
     * Programmatic transactions, resolution transactions, and appended
     * transactions (`addToHistory: false`) return an empty equal result.
     * Selection-only transactions do the same. The transaction is not dispatched.
     *
     * @param {PMTransaction} transaction - The applied transaction.
     * @param {PMNode} beforeDoc - The document the transaction started from.
     * @param {PMNode} afterDoc - The document after the transaction.
     * @param {DiffEngineConfig} config - Version labels stored on the change set.
     * @returns {ChangeDiffResult} Captured operations, or an empty equal result.
     * @hidden
     */
    public static captureTransaction(
        transaction: PMTransaction,
        beforeDoc: PMNode,
        afterDoc: PMNode,
        config: DiffEngineConfig
    ): ChangeDiffResult {
        return TransactionChangeCapture.capture(transaction, beforeDoc, afterDoc, config);
    }

    /**
     * Maps recorded operations through one later transaction.
     *
     * Content payloads are preserved. A range deleted by the later transaction
     * is marked `metadata.stale` so the position is not reused blindly.
     *
     * @param {ChangeSet} changeSet - Operations recorded against an earlier version.
     * @param {PMTransaction} transaction - A transaction applied after those operations.
     * @returns {ChangeSet} The same operations at the new document version.
     * @hidden
     */
    public static mapChanges(changeSet: ChangeSet, transaction: PMTransaction): ChangeSet {
        return ChangeMapping.mapChangeSet(changeSet, transaction);
    }

    /**
     * Checks that an operation still refers to the recorded content.
     *
     * Positions are not identity. A stale flag, a deleted range, or content that
     * no longer matches the recorded payload fails here. This method does not
     * change the document and does not throw.
     *
     * @param {ChangeOperation} operation - The operation to check.
     * @param {PMNode} doc - The document it would be applied to.
     * @param {boolean} postState - When true, the document already shows the proposed state (restore validation) instead of the state the operation applies from.
     * @returns {OperationValidation} Valid, or a structured failure.
     * @hidden
     */
    public static validateOperation(operation: ChangeOperation, doc: PMNode, postState: boolean = false): OperationValidation {
        return OperationAdapter.validate(operation, doc, postState);
    }

    /**
     * Applies one operation when validation succeeds.
     *
     * A failed operation leaves the document unchanged and returns a structured
     * failure. This method does not throw and does not dispatch a view transaction.
     *
     * @param {ChangeOperation} operation - The operation to apply.
     * @param {PMNode} doc - The document to change.
     * @returns {{ doc: PMNode, result: OperationApplyResult }} The document and outcome.
     * @hidden
     */
    public static applyOperation(
        operation: ChangeOperation,
        doc: PMNode
    ): { doc: PMNode; result: OperationApplyResult } {
        return OperationAdapter.apply(operation, doc);
    }

    /**
     * Restores the original state of one operation.
     *
     * Inversion is rejected when the current document no longer contains the
     * proposed state, or when the operation did not preserve enough original
     * information. This method does not throw.
     *
     * @param {ChangeOperation} operation - The operation to invert.
     * @param {PMNode} doc - The document that currently contains the proposed state.
     * @returns {{ doc: PMNode, result: OperationApplyResult }} The document and outcome.
     * @hidden
     */
    public static invertOperation(
        operation: ChangeOperation,
        doc: PMNode
    ): { doc: PMNode; result: OperationApplyResult } {
        return OperationAdapter.invert(operation, doc);
    }

    /**
     * Inverts one operation and returns the inverse transaction as well.
     *
     * @param {ChangeOperation} operation - The operation to invert.
     * @param {PMNode} doc - The document that currently contains the proposed state.
     * @returns {Object} The document, the inverse transaction when built, and the outcome.
     * @hidden
     */
    public static invertOperationWithTransaction(
        operation: ChangeOperation,
        doc: PMNode
    ): { doc: PMNode; transaction: PMTransaction | null; result: OperationApplyResult } {
        return OperationAdapter.invertWithTransaction(operation, doc);
    }
}

/**
 * diff-engine-config.ts — options for one diff-engine comparison.
 *
 * @hidden
 */

/**
 * Options that identify the document versions being compared.
 *
 * Version strings are caller-supplied labels. The engine does not allocate
 * or increment a document version counter; that belongs to transaction capture.
 *
 * @hidden
 */
export interface DiffEngineConfig {
    /** Label of the document the operations are recorded against. */
    baseVersion: string;
    /** Label of the document after the compared change, when known. */
    targetVersion?: string;
}
