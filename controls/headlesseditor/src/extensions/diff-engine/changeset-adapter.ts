/**
 * changeset-adapter.ts — the only module that imports prosemirror-changeset.
 *
 * Converts one document-changing transaction into generic insert, delete, and
 * replace operations. Mark, attribute, and structural changes are intentionally
 * not detected here: prosemirror-changeset tokenizes text and node boundaries
 * only, and those operation kinds have their own detectors in later phases.
 *
 * The returned model contains EditorNode JSON, never a ProseMirror type.
 *
 * @hidden
 */

import { EditorNode } from '../../core/model/editor-node';
import {
    ChangeDiffResult,
    ChangeOperation,
    ChangeSet,
    SerializedSlice
} from './models';
import { DiffEngineConfig } from './diff-engine';
import { PMChange, PMChangeSet, PMFragment, PMNode, PMSlice, PMStep, PMTransaction, StepMap } from '../../pm/pm-guard';
import { NodeMapper } from '../../pm/adapters/node-mapper';

let operationSequence: number = 0;

/**
 * Returns a new operation id. Unique within this process, not a document node id.
 *
 * @returns {string} The next operation id.
 * @hidden
 */
function nextOperationId(): string {
    return ChangesetAdapter.nextId();
}

/**
 * Returns a new change-set id.
 *
 * @returns {string} The next change-set id.
 * @hidden
 */
function nextChangeSetId(): string {
    operationSequence += 1;
    return 'cs-' + String(operationSequence);
}

/**
 * Serializes a ProseMirror slice into headless nodes.
 *
 * A slice may open into a parent node. The open edges are closed so the stored
 * content is a list of complete nodes, which is what the operation model stores.
 *
 * @param {PMSlice} slice - The slice to serialize.
 * @returns {SerializedSlice} Headless content with no ProseMirror objects.
 * @hidden
 */
function serializeSlice(slice: PMSlice): SerializedSlice {
    const content: EditorNode[] = [];
    closedContent(slice).forEach((child: PMNode): void => {
        content.push(NodeMapper.fromPMNode(child));
    });
    return { content };
}

/**
 * Returns the complete nodes inside a slice.
 *
 * A text replacement opens the surrounding block, so the slice content is a
 * paragraph whose only child is the inserted text. Walking the shared open
 * depth yields that text. A block insertion has no open depth and is returned
 * unchanged. An empty slice returns an empty fragment.
 *
 * @param {PMSlice} slice - The slice produced by a document range.
 * @returns {PMFragment} Complete nodes suitable for headless serialization.
 * @hidden
 */
function closedContent(slice: PMSlice): PMFragment {
    let fragment: PMFragment = slice.content;
    const depth: number = Math.min(slice.openStart, slice.openEnd);
    for (let i: number = 0; i < depth; i++) {
        if (!fragment.firstChild) {
            return PMFragment.empty;
        }
        fragment = fragment.firstChild.content;
    }
    return fragment;
}

/**
 * Serializes a document range. The range must be a valid slice boundary.
 *
 * @param {PMNode} doc - The document that contains the range.
 * @param {number} from - Start offset.
 * @param {number} to - End offset.
 * @returns {SerializedSlice} The content between the offsets.
 * @hidden
 */
function serializeRange(doc: PMNode, from: number, to: number): SerializedSlice {
    return serializeSlice(doc.slice(from, to));
}

/**
 * Classifies one changeset range as insert, delete, or replace.
 *
 * A range with neither deleted nor inserted tokens is a node-boundary token
 * change. Phase 2 does not report those as content operations.
 *
 * @param {PMChange} change - One replaced range from prosemirror-changeset.
 * @param {PMNode} beforeDoc - Document before the transaction.
 * @param {PMNode} afterDoc - Document after the transaction.
 * @returns {ChangeOperation | null} The operation, or null when the range has no content.
 * @hidden
 */
function toOperation(change: PMChange, beforeDoc: PMNode, afterDoc: PMNode): ChangeOperation | null {
    const deleted: boolean = change.toA > change.fromA;
    const inserted: boolean = change.toB > change.fromB;
    const id: string = nextOperationId();
    if (deleted && inserted) {
        return {
            type: 'replace',
            id,
            range: { from: change.fromA, to: change.toA },
            original: serializeRange(beforeDoc, change.fromA, change.toA),
            proposed: serializeRange(afterDoc, change.fromB, change.toB)
        };
    }
    if (deleted) {
        return {
            type: 'delete',
            id,
            range: { from: change.fromA, to: change.toA },
            original: serializeRange(beforeDoc, change.fromA, change.toA)
        };
    }
    return {
        type: 'insert',
        id,
        range: { from: change.fromA, to: change.fromA },
        proposed: serializeRange(afterDoc, change.fromB, change.toB)
    };
}

/**
 * Adapts prosemirror-changeset to the generic diff-engine model.
 *
 * @hidden
 */
export class ChangesetAdapter {
    /**
     * Returns the next operation id shared by every detector.
     *
     * @returns {string} The next operation id.
     * @hidden
     */
    public static nextId(): string {
        operationSequence += 1;
        return 'op-' + String(operationSequence);
    }

    /**
     * Detects insert, delete, and replace operations in one transaction.
     *
     * Selection-only transactions and transactions whose steps do not change
     * document content return an empty, equal result. The transaction is not
     * re-applied; the caller supplies the documents it already applied.
     *
     * @param {PMTransaction} transaction - The applied transaction.
     * @param {PMNode} beforeDoc - The document the transaction started from.
     * @param {PMNode} afterDoc - The document after the transaction.
     * @param {DiffEngineConfig} config - Version labels stored on the change set.
     * @returns {ChangeDiffResult} Headless operations. Never includes a ProseMirror object.
     * @hidden
     */
    public static detect(
        transaction: PMTransaction,
        beforeDoc: PMNode,
        afterDoc: PMNode,
        config: DiffEngineConfig
    ): ChangeDiffResult {
        const operations: ChangeOperation[] = [];
        if (transaction.docChanged && transaction.steps.length > 0) {
            const maps: StepMap[] = transaction.steps.map((step: PMStep): StepMap => step.getMap());
            const detected: PMChangeSet = PMChangeSet.create(beforeDoc).addSteps(afterDoc, maps, null);
            for (let i: number = 0; i < detected.changes.length; i++) {
                // The index is a bounded loop counter, not caller-controlled input.
                // eslint-disable-next-line security/detect-object-injection
                const operation: ChangeOperation | null = toOperation(detected.changes[i], beforeDoc, afterDoc);
                if (operation) {
                    operations.push(operation);
                }
            }
        }
        const changes: ChangeSet = {
            id: nextChangeSetId(),
            baseVersion: config.baseVersion,
            operations
        };
        if (config.targetVersion !== undefined) {
            changes.targetVersion = config.targetVersion;
        }
        return { changes, isEqual: operations.length === 0 };
    }
}
