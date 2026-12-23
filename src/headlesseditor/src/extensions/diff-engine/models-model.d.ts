import { EditorNode } from '../../core/model/editor-node';

/**
* A failed validation, apply, or invert. The operation id is the change-set id,
* not a document node id.
*
* Public because it appears on the public resolution and restore results.
*
* @public
*/

export interface OperationFailureModel {
    /** Id of the operation that failed. */
    operationId: string;
    /** Stable failure category. */
    code: OperationFailureCode;
    /** Human-readable reason. Not a localized user string. */
    message: string;
}

/**
* Content inserted at a collapsed range in the starting document.
*
* Public because it is a member of `ChangeOperation`, the public event payload.
*
* @public
*/

export interface InsertOperationModel {
    /**
    * Content inserted at a collapsed range in the starting document.
    *
    * Public because it is a member of `ChangeOperation`, the public event payload.
    *
    * @public
    */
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

export interface DeleteOperationModel {
    /**
    * Content removed from the starting document.
    *
    * Public because it is a member of `ChangeOperation`.
    *
    * @public
    */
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

export interface ReplaceOperationModel {
    /**
    * Content in the starting document replaced by different content.
    *
    * Public because it is a member of `ChangeOperation`.
    *
    * @public
    */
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

export interface MarkOperationModel {
    /**
    * A mark added to or removed from an existing range.
    * Not produced by Phase 2 detection.
    *
    * Public because it is a member of `ChangeOperation`.
    *
    * @public
    */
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

export interface AttributeChangeModel {
    /**
    * One attribute change on a node addressed by a mapped position.
    * Not produced by Phase 2 detection.
    *
    * Public because it appears on `AttributeOperation`.
    *
    * @public
    */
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

export interface AttributeOperationModel {
    /**
    * Node attribute changes. `nodePos` is a mapped position, not an identity.
    *
    * Public because it is a member of `ChangeOperation`.
    *
    * @public
    */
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

export interface StructureOperationModel {
    /**
    * A structural change that is not a plain text insertion, deletion, or replacement.
    * Not produced by Phase 2 detection.
    *
    * Public because it is a member of `ChangeOperation`.
    *
    * @public
    */
    type: 'structure';
    range?: ChangeRange;
    original?: SerializedSlice;
    proposed?: SerializedSlice;
}

