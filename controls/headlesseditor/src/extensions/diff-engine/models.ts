/**
 * change-range.ts — document range used by a generic change operation.
 *
 * Positions are document offsets at the operation's recorded version. They are
 * not permanent identifiers and must be mapped forward before reuse.
 *
 * @hidden
 */

/**
 * A half-open document range, `from` inclusive and `to` exclusive.
 *
 * Public because it appears on `ChangeOperation`, which is part of the public
 * event payload.
 *
 * @public
 */
export interface ChangeRange {
    /** Start offset in the document version the operation was recorded against. */
    from: number;
    /** End offset in the same document version. Equal to `from` for a pure insertion. */
    to: number;
}

/**
 * serialized-slice.ts — headless content payload for a change operation.
 *
 * Content is stored as EditorNode JSON so the operation model and any later
 * persistence format stay free of ProseMirror types. Open-start and open-end
 * context is reconstructed by the adapter at apply time, not stored here.
 *
 * @hidden
 */

import { EditorNode } from '../../core/model/editor-node';

/**
 * A serializable fragment of document content.
 *
 * Public because it appears on insert, delete and replace operations.
 *
 * @public
 */
export interface SerializedSlice {
    /** Top-level nodes of the fragment, in document order. */
    content: EditorNode[];
}

/**
 * change-set.ts — a flat list of generic operations between two document versions.
 *
 * @hidden
 */

/**
 * Operations detected between a base document version and an optional target version.
 *
 * @hidden
 */
export interface ChangeSet {
    /** Unique within the persistence boundary that stores this set. */
    id: string;
    /** Version identifier of the document the operations were recorded against. */
    baseVersion: string;
    /** Version identifier of the document after the operations, when known. */
    targetVersion?: string;
    /** Detected operations, in document order of their starting ranges. */
    operations: ChangeOperation[];
    /** Caller-supplied data. The engine does not interpret it. */
    metadata?: Record<string, unknown>;
}

/**
 * operation-result.ts — structured outcomes for validating and applying operations.
 *
 * Apply and invert never throw for a stale or mismatched operation. Callers
 * branch on these results and leave the document unchanged when applied is false.
 *
 * @hidden
 */

/**
 * Why an operation could not be validated, applied, or inverted.
 *
 * Public because it appears on `OperationFailure`, which is part of the public
 * resolution and restore results.
 *
 * @public
 */
export type OperationFailureCode =
    | 'stale'
    | 'deleted-range'
    | 'content-mismatch'
    | 'node-mismatch'
    | 'attribute-mismatch'
    | 'mark-mismatch'
    | 'schema-mismatch'
    | 'not-invertible'
    | 'invalid-operation';

/**
 * A failed validation, apply, or invert. The operation id is the change-set id,
 * not a document node id.
 *
 * Public because it appears on the public resolution and restore results.
 *
 * @public
 */
export interface OperationFailure {
    /** Id of the operation that failed. */
    operationId: string;
    /** Stable failure category. */
    code: OperationFailureCode;
    /** Human-readable reason. Not a localized user string. */
    message: string;
}

/**
 * Result of checking an operation against the current document.
 *
 * @hidden
 */
export interface OperationValidation {
    /** True when the operation still refers to the recorded content. */
    valid: boolean;
    /** Present only when valid is false. */
    failure?: OperationFailure;
}

/**
 * Result of applying or inverting one operation.
 *
 * @hidden
 */
export interface OperationApplyResult {
    /** True when the document was changed. */
    applied: boolean;
    /** Present only when applied is false. */
    failure?: OperationFailure;
}

/**
 * change-diff-result.ts — result of comparing two documents or one transaction.
 *
 * @hidden
 */

/**
 * The operations that turn the base document into the target document.
 *
 * @hidden
 */
export interface ChangeDiffResult {
    /** Detected operations. Empty when the documents are equal. */
    changes: ChangeSet;
    /** True when no insert, delete, or replace operation was detected. */
    isEqual: boolean;
}

/**
 * change-operation.ts — discriminated union of generic document operations.
 *
 * The union is the normative operation model (knowledge pack 16, §5.4).
 * Phase 2 produces only insert, delete, and replace. Mark, attribute, and
 * structure members exist so later detection can extend the same contract
 * without changing consumers that already switch on `type`.
 *
 * @hidden
 */

/**
 * Fields shared by every operation. `id` identifies the operation, not a
 * document node. Document nodes have no persistent id.
 *
 * @hidden
 */
interface ChangeOperationBase {
    /** Unique within the change set that owns this operation. */
    id: string;
    /** Optional logical group shared by related operations. */
    groupId?: string;
    /** Caller-supplied data. The engine does not interpret it. */
    metadata?: Record<string, unknown>;
}

/**
 * Content inserted at a collapsed range in the starting document.
 *
 * Public because it is a member of `ChangeOperation`, the public event payload.
 *
 * @public
 */
export interface InsertOperation extends ChangeOperationBase {
    type: 'insert';
    /** Collapsed range in the starting document (`from === to`). */
    range: ChangeRange;
    /** Content present in the resulting document. */
    proposed: SerializedSlice;
}

/**
 * Content removed from the starting document.
 *
 * Public because it is a member of `ChangeOperation`.
 *
 * @public
 */
export interface DeleteOperation extends ChangeOperationBase {
    type: 'delete';
    /** Range of the removed content in the starting document. */
    range: ChangeRange;
    /** Content that was removed. Required so the deletion can be inverted. */
    original: SerializedSlice;
}

/**
 * Content in the starting document replaced by different content.
 *
 * Public because it is a member of `ChangeOperation`.
 *
 * @public
 */
export interface ReplaceOperation extends ChangeOperationBase {
    type: 'replace';
    /** Range of the replaced content in the starting document. */
    range: ChangeRange;
    /** Content that was replaced. */
    original: SerializedSlice;
    /** Content that replaced it. */
    proposed: SerializedSlice;
}

/**
 * A mark added to or removed from an existing range.
 * Not produced by Phase 2 detection.
 *
 * Public because it is a member of `ChangeOperation`.
 *
 * @public
 */
export interface MarkOperation extends ChangeOperationBase {
    type: 'mark';
    range: ChangeRange;
    /** Mark type name, matching a registered mark definition. */
    markType: string;
    action: 'added' | 'removed';
    originalAttrs?: Record<string, unknown>;
    proposedAttrs?: Record<string, unknown>;
}

/**
 * One attribute change on a node addressed by a mapped position.
 * Not produced by Phase 2 detection.
 *
 * Public because it appears on `AttributeOperation`.
 *
 * @public
 */
export interface AttributeChange {
    name: string;
    original?: unknown;
    proposed?: unknown;
}

/**
 * Node attribute changes. `nodePos` is a mapped position, not an identity.
 *
 * Public because it is a member of `ChangeOperation`.
 *
 * @public
 */
export interface AttributeOperation extends ChangeOperationBase {
    type: 'attribute';
    /** Expected node type at the mapped position. */
    nodeType: string;
    /** Mapped position of the target node. Always revalidated before use. */
    nodePos: number;
    attrs: AttributeChange[];
}

/**
 * A structural change that is not a plain text insertion, deletion, or replacement.
 * Not produced by Phase 2 detection.
 *
 * Public because it is a member of `ChangeOperation`.
 *
 * @public
 */
export interface StructureOperation extends ChangeOperationBase {
    type: 'structure';
    range?: ChangeRange;
    original?: SerializedSlice;
    proposed?: SerializedSlice;
}

/**
 * A generic document operation. Switch on `type` to narrow the payload.
 *
 * Public because recorded operations are delivered on the public
 * `trackingChangeRecorded` event.
 *
 * @public
 */
export type ChangeOperation =
    | InsertOperation
    | DeleteOperation
    | ReplaceOperation
    | MarkOperation
    | AttributeOperation
    | StructureOperation;

/**
 * Public models of the generic diff engine.
 *
 * These types contain no ProseMirror types. Operation models that appear in
 * public event payloads are `@public`. Engine results stay `@hidden`.
 *
 * @hidden
 */
