/**
 * operation-adapter.ts — validates, applies, and inverts headless operations.
 *
 * The only module that turns a ChangeOperation into a ProseMirror document
 * change. Callers outside `src/pm/` receive a document and a structured result,
 * never a ProseMirror type. An operation that fails validation is not applied.
 *
 * @hidden
 */

import { EditorNode } from '../../core/model/editor-node';
import {
    AttributeChange,
    AttributeOperation,
    ChangeOperation,
    InsertOperation,
    MarkOperation,
    SerializedSlice,
    StructureOperation
} from './models';
import {
    OperationApplyResult,
    OperationFailure,
    OperationValidation
} from './models';
import { NodeMapper } from '../../pm/adapters/node-mapper';
import {
    PMEditorState,
    PMFragment,
    PMMark,
    PMNode,
    PMResolvedPos,
    PMSchema,
    PMSlice,
    PMTransaction
} from '../../pm/pm-guard';

/**
 * Applies and inverts generic operations against a ProseMirror document.
 *
 * @hidden
 */
export class OperationAdapter {
    /**
     * Names of leaf node types (inline atoms such as mentions, hard breaks,
     * inline images) seen in registered schemas. A serialized leaf occupies
     * one position, not the two boundary tokens of a node with content, so
     * slice sizes must know which childless nodes are leaves.
     */
    private static readonly leafTypes: { [name: string]: boolean } = {};
    private static readonly registeredSchemas: WeakSet<object> = new WeakSet<object>();

    /**
     * Records the leaf node types of a schema so serialized slice sizes are exact.
     * Cheap after the first call for a schema.
     *
     * @param {PMSchema} schema - The editor schema.
     * @returns {void}
     * @hidden
     */
    public static registerSchema(schema: PMSchema): void {
        if (!schema || OperationAdapter.registeredSchemas.has(schema)) {
            return;
        }
        OperationAdapter.registeredSchemas.add(schema);
        Object.keys(schema.nodes).forEach((name: string): void => {
            // eslint-disable-next-line security/detect-object-injection
            const type: { isLeaf: boolean; isText: boolean } = schema.nodes[name];
            if (type.isLeaf && !type.isText) {
                // eslint-disable-next-line security/detect-object-injection
                OperationAdapter.leafTypes[name] = true;
            }
        });
    }

    /**
     * Checks that an operation still refers to the intended content.
     *
     * @param {ChangeOperation} operation - The operation to check.
     * @param {PMNode} doc - The document it would be applied to.
     * @param {boolean} postState - When true, the document already shows the proposed state (restore validation) instead of the state the operation applies from.
     * @returns {OperationValidation} Valid, or a structured failure.
     * @hidden
     */
    public static validate(operation: ChangeOperation, doc: PMNode, postState: boolean = false): OperationValidation {
        if (doc) {
            OperationAdapter.registerSchema(doc.type.schema);
        }
        if (operation.metadata && operation.metadata.stale === true) {
            return OperationAdapter.invalid(operation, 'stale', 'Operation was marked stale by later mapping.');
        }
        if (operation.type === 'insert') {
            return OperationAdapter.validateInsert(operation, doc);
        }
        if (operation.type === 'delete') {
            // Post-state documents no longer hold the deleted content; the
            // deleted span now contains whatever followed it, so only the
            // range can be checked. The text check runs pre-state only.
            if (postState) {
                if (!OperationAdapter.rangeInDoc(doc, operation.range.from, operation.range.to)) {
                    return OperationAdapter.invalid(operation, 'deleted-range', 'Operation range is outside the document.');
                }
                return { valid: true };
            }
            return OperationAdapter.validateContentRange(operation, doc, operation.range.from, operation.range.to, operation.original);
        }
        if (operation.type === 'replace') {
            const expected: SerializedSlice = postState
                ? operation.proposed
                : operation.original;
            if (!expected) {
                return OperationAdapter.invalid(operation, 'invalid-operation', 'Replace operation has no content to check.');
            }
            return OperationAdapter.validateContentRange(operation, doc, operation.range.from, operation.range.to, expected);
        }
        if (operation.type === 'mark') {
            return OperationAdapter.validateMark(operation, doc, postState);
        }
        if (operation.type === 'attribute') {
            return postState
                ? OperationAdapter.validateAttributePostState(operation, doc)
                : OperationAdapter.validateAttribute(operation, doc);
        }
        if (operation.type === 'structure') {
            return OperationAdapter.validateStructure(operation, doc, postState);
        }
        return OperationAdapter.invalid(operation, 'invalid-operation', 'Unknown operation type.');
    }

    /**
     * Applies one operation when validation succeeds.
     *
     * @param {ChangeOperation} operation - The operation to apply.
     * @param {PMNode} doc - The document to change.
     * @returns {{ doc: PMNode, result: OperationApplyResult }} The document and outcome.
     * @hidden
     */
    public static apply(
        operation: ChangeOperation,
        doc: PMNode
    ): { doc: PMNode; result: OperationApplyResult } {
        const validation: OperationValidation = OperationAdapter.validate(operation, doc);
        if (!validation.valid) {
            return { doc, result: { applied: false, failure: validation.failure } };
        }
        const changed: PMNode | null = OperationAdapter.applyValid(operation, doc);
        if (!changed) {
            return {
                doc,
                result: {
                    applied: false,
                    failure: OperationAdapter.failure(operation, 'schema-mismatch', 'Operation could not be applied to this schema.')
                }
            };
        }
        return { doc: changed, result: { applied: true } };
    }

    /**
     * Restores the original state of one operation when that state is still applicable.
     *
     * @param {ChangeOperation} operation - The operation to invert.
     * @param {PMNode} doc - The document that currently contains the proposed state.
     * @returns {{ doc: PMNode, result: OperationApplyResult }} The document and outcome.
     * @hidden
     */
    public static invert(
        operation: ChangeOperation,
        doc: PMNode
    ): { doc: PMNode; result: OperationApplyResult } {
        OperationAdapter.registerSchema(doc.type.schema);
        const inverse: ChangeOperation | null = OperationAdapter.inverseOf(operation, doc);
        if (!inverse) {
            return {
                doc,
                result: {
                    applied: false,
                    failure: OperationAdapter.failure(
                        operation,
                        'not-invertible',
                        'Operation does not preserve enough original information to invert.'
                    )
                }
            };
        }
        return OperationAdapter.apply(inverse, doc);
    }

    /**
     * Inverts one operation and also returns the inverse transaction.
     *
     * @param {ChangeOperation} operation - The operation to invert.
     * @param {PMNode} doc - The document that currently contains the proposed state.
     * @returns {Object} The document, the inverse transaction when built, and the outcome.
     * @hidden
     */
    public static invertWithTransaction(
        operation: ChangeOperation,
        doc: PMNode
    ): { doc: PMNode; transaction: PMTransaction | null; result: OperationApplyResult } {
        OperationAdapter.registerSchema(doc.type.schema);
        const inverse: ChangeOperation | null = OperationAdapter.inverseOf(operation, doc);
        if (!inverse) {
            return {
                doc,
                transaction: null,
                result: {
                    applied: false,
                    failure: OperationAdapter.failure(
                        operation,
                        'not-invertible',
                        'Operation does not preserve enough original information to invert.'
                    )
                }
            };
        }
        const validation: OperationValidation = OperationAdapter.validate(inverse, doc);
        if (!validation.valid) {
            return { doc, transaction: null, result: { applied: false, failure: validation.failure } };
        }
        const changed: PMNode | null = OperationAdapter.applyValid(inverse, doc);
        if (!changed) {
            return {
                doc,
                transaction: null,
                result: {
                    applied: false,
                    failure: OperationAdapter.failure(operation, 'schema-mismatch', 'Operation could not be applied to this schema.')
                }
            };
        }
        let transaction: PMTransaction | null = null;
        try {
            const state: PMEditorState = PMEditorState.create({ schema: doc.type.schema, doc });
            const tr: PMTransaction = state.tr;
            OperationAdapter.applyValidToTransaction(inverse, tr);
            transaction = tr;
        } catch (_error) {
            transaction = null;
        }
        return { doc: changed, transaction, result: { applied: true } };
    }

    private static applyValidToTransaction(operation: ChangeOperation, tr: PMTransaction): void {
        if (operation.type === 'insert') {
            const fragment: PMFragment | null = OperationAdapter.toFragment(operation.proposed, tr.doc.type.schema);
            if (fragment) {
                tr.replaceWith(operation.range.from, operation.range.from, fragment);
            }
            return;
        }
        if (operation.type === 'delete' || operation.type === 'replace' || operation.type === 'structure') {
            // A merge suggestion has no proposed slice: accept joins the two
            // live blocks instead of replacing a recorded range.
            if (operation.type === 'structure' && operation.metadata && operation.metadata.action === 'merge') {
                return;
            }
            const fragment: PMFragment | null = operation.type === 'delete'
                ? PMFragment.empty
                : OperationAdapter.toFragment(operation.proposed, tr.doc.type.schema);
            if (fragment) {
                tr.replace(operation.range.from, operation.range.to, new PMSlice(fragment, 0, 0));
            }
            return;
        }
        if (operation.type === 'mark') {
            const markType: { create: (attrs?: Record<string, unknown>) => PMMark } | undefined =
                tr.doc.type.schema.marks[operation.markType];
            if (!markType) {
                return;
            }
            const mark: PMMark = markType.create(operation.proposedAttrs || {});
            if (operation.action === 'added') {
                tr.addMark(operation.range.from, operation.range.to, mark);
            } else {
                tr.removeMark(operation.range.from, operation.range.to, mark);
            }
            return;
        }
        if (operation.type === 'attribute') {
            const node: PMNode | null = tr.doc.nodeAt(operation.nodePos) || null;
            if (!node) {
                return;
            }
            const attrs: Record<string, unknown> = OperationAdapter.copyAttrs(node.attrs);
            operation.attrs.forEach((change: AttributeChange): void => {
                if (Object.prototype.hasOwnProperty.call(change, 'proposed')) {
                    OperationAdapter.assignAttr(attrs, change.name, change.proposed);
                }
            });
            tr.setNodeMarkup(operation.nodePos, undefined, attrs);
        }
    }

    private static applyValid(operation: ChangeOperation, doc: PMNode): PMNode | null {
        if (operation.type === 'insert') {
            return OperationAdapter.replaceRange(doc, operation.range.from, operation.range.from, operation.proposed);
        }
        if (operation.type === 'delete') {
            return OperationAdapter.replaceRange(doc, operation.range.from, operation.range.to, { content: [] });
        }
        if (operation.type === 'replace') {
            return OperationAdapter.replaceRange(doc, operation.range.from, operation.range.to, operation.proposed);
        }
        if (operation.type === 'structure') {
            if (!operation.range) {
                return null;
            }
            // A merge suggestion joins the two blocks into the survivor:
            // the survivor keeps its type, attributes, and marks and gains
            // the absorbed block's content at its end.
            if (operation.metadata && operation.metadata.action === 'merge') {
                return OperationAdapter.applyMerge(operation, doc);
            }
            if (!operation.proposed) {
                return null;
            }
            return OperationAdapter.replaceRange(doc, operation.range.from, operation.range.to, operation.proposed);
        }
        if (operation.type === 'mark') {
            return OperationAdapter.applyMark(operation, doc);
        }
        if (operation.type === 'attribute') {
            return OperationAdapter.applyAttribute(operation, doc);
        }
        return null;
    }

    private static inverseOf(operation: ChangeOperation, doc?: PMNode): ChangeOperation | null {
        if (operation.type === 'insert') {
            return OperationAdapter.inverseInsert(operation, doc);
        }
        if (operation.type === 'delete') {
            return {
                type: 'insert',
                id: operation.id,
                range: { from: operation.range.from, to: operation.range.from },
                proposed: operation.original
            };
        }
        if (operation.type === 'replace') {
            return {
                type: 'replace',
                id: operation.id,
                range: OperationAdapter.proposedRange(operation.range.from, operation.proposed),
                original: operation.proposed,
                proposed: operation.original
            };
        }
        if (operation.type === 'mark') {
            return OperationAdapter.inverseMark(operation);
        }
        if (operation.type === 'attribute') {
            return OperationAdapter.inverseAttribute(operation);
        }
        if (operation.type === 'structure') {
            return OperationAdapter.inverseStructure(operation, doc);
        }
        return null;
    }

    /**
     * Builds the inverse of a split: a structure operation that merges the two
     * resulting siblings back into the original block.
     *
     * The two halves must be adjacent siblings under the same parent, their
     * node types must match the original, and their combined content must
     * equal the original content. When any of that does not hold, the split
     * cannot be inverted safely and no inverse is produced.
     *
     * @param {StructureOperation} operation - The recorded split.
     * @param {PMNode} doc - The live document.
     * @returns {ChangeOperation | null} The merge operation, or null.
     * @hidden
     */
    private static inverseSplit(operation: StructureOperation, doc?: PMNode): ChangeOperation | null {
        if (!doc || !operation.original || !operation.proposed) {
            return null;
        }
        const originalType: string = operation.metadata && operation.metadata['nodeType']
            ? operation.metadata['nodeType'] as string
            : '';
        // Locate the two live halves. They start at the recorded range and
        // follow each other under the same parent.
        const first: PMNode | null = doc.nodeAt(operation.range.from);
        if (!first || first.type.name !== originalType) {
            return null;
        }
        const secondPos: number = operation.range.from + first.nodeSize;
        const second: PMNode | null = OperationAdapter.blockAt(doc, secondPos);
        if (!second || second.type.name !== originalType) {
            return null;
        }
        // The halves must be siblings: the second one starts exactly where the
        // first one ends, inside the same parent.
        const firstParent: PMNode | null = OperationAdapter.parentAt(doc, operation.range.from);
        const secondParent: PMNode | null = OperationAdapter.parentAt(doc, secondPos);
        if (!firstParent || !secondParent || firstParent !== secondParent) {
            return null;
        }
        // The combined content of the halves must reconstruct the original.
        const originalText: string = OperationAdapter.sliceText(operation.original, doc.type.schema);
        if (first.textContent + second.textContent !== originalText) {
            return null;
        }
        return {
            type: 'structure',
            id: operation.id,
            range: { from: operation.range.from, to: secondPos + second.nodeSize },
            original: { content: [NodeMapper.fromPMNode(first), NodeMapper.fromPMNode(second)] },
            proposed: operation.original,
            metadata: { action: 'merged', nodeType: originalType }
        };
    }

    /**
     * Applies a merge suggestion: joins the absorbed block into the survivor.
     *
     * The survivor keeps its own type, attributes, and marks and gains the
     * absorbed block's content at its end. Both blocks must still be separate
     * live siblings at the recorded positions; otherwise the suggestion is
     * stale and nothing is applied.
     *
     * @param {StructureOperation} operation - The recorded merge suggestion.
     * @param {PMNode} doc - The live document with both blocks separate.
     * @returns {PMNode | null} The merged document, or null when not applicable.
     * @hidden
     */
    private static applyMerge(operation: StructureOperation, doc: PMNode): PMNode | null {
        if (!doc || !operation.range || !operation.original) {
            return null;
        }
        const survivor: PMNode | null = doc.nodeAt(operation.range.from);
        if (!survivor) {
            return null;
        }
        const nodeType: string = operation.metadata && typeof operation.metadata.nodeType === 'string'
            ? operation.metadata.nodeType as string
            : '';
        if (nodeType && survivor.type.name !== nodeType) {
            return null;
        }
        const absorbedPos: number = operation.range.to;
        const absorbed: PMNode | null = doc.nodeAt(absorbedPos);
        if (!absorbed) {
            return null;
        }
        const absorbedType: string = operation.metadata && typeof operation.metadata.absorbedType === 'string'
            ? operation.metadata.absorbedType as string
            : '';
        if (absorbedType && absorbed.type.name !== absorbedType) {
            return null;
        }
        // The absorbed block must be the recorded original, so reject's
        // restore payload matches what accept joins.
        const liveAbsorbed: EditorNode | undefined = operation.original.content[0];
        if (liveAbsorbed && liveAbsorbed.type !== absorbed.type.name) {
            return null;
        }
        // The absorbed content must fit where the survivor's ends. Joining
        // replaces the boundary between them with nothing and appends the
        // absorbed block's content to the survivor's.
        return OperationAdapter.transform(doc, (tr: PMTransaction): void => {
            tr.join(absorbedPos, 1);
        });
    }

    /**
     * Builds the inverse of a merge: put the absorbed block back and trim it
     * off the surviving block.
     *
     * The survivor keeps its own type, attributes, and marks. The absorbed
     * block is the recorded original, inserted at the survivor's end.
     *
     * @param {StructureOperation} operation - The recorded merge.
     * @param {PMNode} doc - The live document.
     * @returns {ChangeOperation | null} The restore operation, or null.
     * @hidden
     */
    private static inverseMerge(operation: StructureOperation, doc?: PMNode): ChangeOperation | null {
        if (!doc || !operation.original || !operation.range) {
            return null;
        }
        const host: PMNode | null = doc.nodeAt(operation.range.from);
        const nodeType: string = operation.metadata && typeof operation.metadata.nodeType === 'string'
            ? operation.metadata.nodeType as string
            : '';
        if (!host || host.type.name !== nodeType) {
            return null;
        }
        // A merge suggestion that has not been applied holds both blocks
        // separately: rejecting it only clears the card, the document
        // already reflects the rejected state. The range of a suggestion
        // spans the survivor and the absorbed block (to === absorbed start),
        // an applied merge spans the single merged block.
        const absorbedPos: number = operation.range.to;
        const absorbed: PMNode | null = doc.nodeAt(absorbedPos);
        const absorbedType: string = operation.metadata && typeof operation.metadata.absorbedType === 'string'
            ? operation.metadata.absorbedType as string
            : '';
        if (absorbed && (!absorbedType || absorbed.type.name === absorbedType)) {
            return null;
        }
        const boundary: number = operation.metadata && typeof operation.metadata.boundary === 'number'
            ? operation.metadata.boundary as number
            : -1;
        if (boundary < 0 || boundary > host.content.size) {
            return null;
        }
        const kept: PMNode = host.cut(0, boundary);
        const restored: PMNode = host.type.create(host.attrs, kept.content, host.marks);
        return {
            type: 'structure',
            id: operation.id,
            range: { from: operation.range.from, to: operation.range.from + host.nodeSize },
            proposed: { content: [NodeMapper.fromPMNode(restored)].concat(operation.original.content) },
            metadata: { action: 'unmerged', nodeType: nodeType }
        };
    }

    /**
     * Returns the block node that starts at a position.
     *
     * @param {PMNode} doc - The document to scan.
     * @param {number} pos - Position to look at.
     * @returns {PMNode | null} The node, or null when no block starts there.
     * @hidden
     */
    private static blockAt(doc: PMNode, pos: number): PMNode | null {
        let found: PMNode | null = null;
        doc.descendants((node: PMNode, nodePos: number): boolean => {
            if (found) {
                return false;
            }
            if (nodePos === pos && !node.isText) {
                found = node;
                return false;
            }
            return true;
        });
        return found;
    }

    /**
     * Returns the node that contains a position.
     *
     * @param {PMNode} doc - The document to scan.
     * @param {number} pos - Position to look at.
     * @returns {PMNode | null} The containing node, or null.
     * @hidden
     */
    private static parentAt(doc: PMNode, pos: number): PMNode | null {
        if (pos < 0 || pos > doc.content.size) {
            return null;
        }
        // The resolved position names the node that holds it, and its parent.
        let resolved: PMResolvedPos | null = null;
        try {
            resolved = doc.resolve(pos);
        } catch (_error: unknown) {
            return null;
        }
        if (!resolved) {
            return null;
        }
        // A position before a block resolves to the block's parent. When the
        // position lands before a child of the resolved node, the child is
        // the block that starts there and its parent is the resolved node.
        const depth: number = resolved.depth;
        if (depth === 0) {
            // The document itself: the parent of a top-level block is the
            // document.
            return doc;
        }
        const parent: PMNode = resolved.node(depth - 1);
        const parentStart: number = resolved.pos - resolved.parentOffset;
        if (pos === parentStart) {
            return parent;
        }
        return parent;
    }

    private static inverseInsert(operation: InsertOperation, doc?: PMNode): ChangeOperation | null {
        const size: number | null = OperationAdapter.sliceSize(operation.proposed);
        if (size === null) {
            return null;
        }
        // A block insert (callout, table, image wrapper) whose recorded slice
        // lost its nested content still occupies its full node span in the live
        // document. Rejecting a wrapper block unwraps it: the inverse replaces
        // the whole inserted block with its inner content, which restores the
        // original block the wrapper had contained. A leaf block insert (image,
        // horizontal rule) has no inner content and inverts to a deletion.
        const head: EditorNode | undefined = operation.proposed.content[0];
        if (doc && head && head.type !== 'text') {
            const live: PMNode | null = doc.nodeAt(operation.range.from);
            if (live && live.type.name === head.type) {
                const inner: EditorNode[] = [];
                live.forEach((child: PMNode): void => {
                    inner.push(NodeMapper.fromPMNode(child));
                });
                if (inner.length > 0) {
                    return {
                        type: 'structure',
                        id: operation.id,
                        range: { from: operation.range.from, to: operation.range.from + live.nodeSize },
                        original: { content: [NodeMapper.fromPMNode(live)] },
                        proposed: { content: inner }
                    };
                }
                return {
                    type: 'delete',
                    id: operation.id,
                    range: { from: operation.range.from, to: operation.range.from + live.nodeSize },
                    original: { content: [NodeMapper.fromPMNode(live)] }
                };
            }
        }
        // An EMPTY block insert (the trailing paragraph a wrap action adds)
        // inverts to a delete of the WHOLE live node at the position: a
        // zero-width delete range would apply nothing and leave the block
        // behind after a reject.
        if (size === 0 && head && head.type !== 'text' && doc) {
            const live: PMNode | null = doc.nodeAt(operation.range.from);
            if (live && live.type.name === head.type) {
                return {
                    type: 'delete',
                    id: operation.id,
                    range: { from: operation.range.from, to: operation.range.from + live.nodeSize },
                    original: { content: [NodeMapper.fromPMNode(live)] }
                };
            }
        }
        return {
            type: 'delete',
            id: operation.id,
            range: { from: operation.range.from, to: operation.range.from + size },
            original: operation.proposed
        };
    }

    private static inverseMark(operation: MarkOperation): MarkOperation {
        if (operation.action === 'added') {
            return {
                type: 'mark',
                id: operation.id,
                range: operation.range,
                markType: operation.markType,
                action: 'removed',
                proposedAttrs: operation.proposedAttrs
            };
        }
        return {
            type: 'mark',
            id: operation.id,
            range: operation.range,
            markType: operation.markType,
            action: 'added',
            proposedAttrs: operation.originalAttrs
        };
    }

    private static inverseAttribute(operation: AttributeOperation): AttributeOperation | null {
        if (operation.attrs.some((change: AttributeChange): boolean => !Object.prototype.hasOwnProperty.call(change, 'original'))) {
            return null;
        }
        const attrs: AttributeChange[] = operation.attrs.map((change: AttributeChange): AttributeChange => ({
            name: change.name,
            original: change.proposed,
            proposed: change.original
        }));
        return {
            type: 'attribute',
            id: operation.id,
            nodeType: operation.nodeType,
            nodePos: operation.nodePos,
            attrs
        };
    }

    private static inverseStructure(operation: StructureOperation, doc?: PMNode): ChangeOperation | null {
        // A deleted block carries original + range but no proposed content
        // (the block is gone). The deleted branch handles it directly; the
        // early-return below only triggers for other gaps.
        if (!operation.range) {
            return null;
        }
        // A split is inverted by merging the two resulting siblings back into
        // the original single block. The merge has to happen inside the
        // original parent, so the inverse is a structure operation over the
        // live range the two siblings occupy.
        if (operation.metadata && operation.metadata.action === 'split') {
            return OperationAdapter.inverseSplit(operation, doc);
        }
        if (operation.metadata && operation.metadata.action === 'merge') {
            return OperationAdapter.inverseMerge(operation, doc);
        }
        // A structure op without a proposed payload is incomplete: the
        // recording path missed filling it in, and the inverse cannot know
        // what should replace the removed block.
        if (!operation.proposed) {
            return null;
        }
        const size: number | null = OperationAdapter.sliceSize(operation.proposed);
        if (size === null) {
            return null;
        }
        // Rejecting a structural insert (wrap) must restore the content that the
        // inserted wrapper contained, not an empty fragment: the document position
        // the wrapper occupied must end up holding the original block again, and
        // an empty replace fails the schema's block content requirement.
        // A plain block insert (a paragraph, heading, or image) has no wrapped
        // sibling blocks. Unwrapping it would lift its inline text into the
        // document, which the block content expression rejects. That insert
        // inverts to a deletion of the block itself.
        const unwrapped: SerializedSlice | undefined = OperationAdapter.isWrapperInsert(operation.proposed)
            ? OperationAdapter.firstBlockChildren(operation.proposed)
            : undefined;
        // A zero-width structure op that inserted an EMPTY block (the trailing
        // paragraph a wrap action appends) inverts to a plain delete of the
        // live node: a zero-width structure inverse has nothing to replace
        // and would leave the empty block behind.
        if (!operation.original && operation.range && operation.range.from === operation.range.to && doc) {
            const headNode: EditorNode | undefined = operation.proposed.content[0];
            const live: PMNode | null = doc.nodeAt(operation.range.from);
            if (headNode && headNode.type !== 'text' && live && live.type.name === headNode.type
                && live.textContent.length === 0) {
                return {
                    type: 'delete',
                    id: operation.id,
                    range: { from: operation.range.from, to: operation.range.from + live.nodeSize },
                    original: { content: [NodeMapper.fromPMNode(live)] }
                };
            }
        }
        // The recorded range of an inserted block is a collapsed point mapped
        // from the pre-transaction document. When the same transaction moved
        // content (a wrap also appends a trailing paragraph), the block no
        // longer starts there. Resolve the live block of the same type at or
        // after the recorded position so the inverse removes the real block.
        let from: number = operation.range.from;
        let liveSize: number = size;
        const head: EditorNode | undefined = operation.proposed.content[0];
        if (doc && !operation.original && head && head.type !== 'text') {
            const liveNode: PMNode | null = doc.nodeAt(from);
            if (liveNode && liveNode.type.name === head.type) {
                liveSize = liveNode.nodeSize;
            }
        }
        if (doc && !operation.original && head && head.type !== 'text') {
            const live: { pos: number; size: number } | null = OperationAdapter.findLiveBlock(doc, from, head.type);
            if (live) {
                from = live.pos;
                liveSize = live.size;
            }
        }
        const inverse: StructureOperation = {
            type: 'structure',
            id: operation.id,
            range: { from, to: from + liveSize },
            original: operation.proposed,
            proposed: operation.original || unwrapped || { content: [] }
        };
        return inverse;
    }

    /**
     * Finds the node of a type at or after a position, scanning forward.
     *
     * @param {PMNode} doc - The document to search.
     * @param {number} from - Position where the block is expected.
     * @param {string} typeName - The block type to find.
     * @returns {Object} The node's position and size, or null when absent.
     * @hidden
     */
    private static findLiveBlock(doc: PMNode, from: number, typeName: string): { pos: number; size: number } | null {
        let found: { pos: number; size: number } | null = null;
        doc.nodesBetween(Math.max(0, from - 2), doc.content.size, (node: PMNode, pos: number): boolean => {
            if (found) {
                return false;
            }
            if (node.type.name === typeName && pos >= from - 2) {
                found = { pos, size: node.nodeSize };
                return false;
            }
            return true;
        });
        return found;
    }

    /**
     * Returns true when an inserted slice is a wrapper around block children.
     *
     * A paragraph or heading whose only children are text is a plain block
     * insert, not a wrap. Callout, list, and table inserts contain blocks.
     *
     * @param {SerializedSlice} slice - The inserted content.
     * @returns {boolean} Whether rejecting the insert should restore inner blocks.
     * @hidden
     */
    private static isWrapperInsert(slice: SerializedSlice): boolean {
        for (const node of slice.content) {
            const children: EditorNode[] = node.children || [];
            for (const child of children) {
                if (child.type !== 'text') {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * Flattens the children of the first top-level block in a slice.
     *
     * Rejecting a structural wrap restores the wrapped inner blocks, so the
     * inverse of an inserted wrapper proposes its first child's content.
     *
     * @param {SerializedSlice} slice - The inserted wrapper content.
     * @returns {SerializedSlice | undefined} The inner content, or undefined when the slice has no block with children.
     * @hidden
     */
    private static firstBlockChildren(slice: SerializedSlice): SerializedSlice | undefined {
        for (const node of slice.content) {
            if (node.children && node.children.length > 0) {
                return { content: node.children.slice() };
            }
        }
        return undefined;
    }

    private static validateInsert(operation: InsertOperation, doc: PMNode): OperationValidation {
        if (operation.range.from !== operation.range.to) {
            return OperationAdapter.invalid(operation, 'invalid-operation', 'Insert range must be collapsed.');
        }
        if (!OperationAdapter.positionInDoc(doc, operation.range.from)) {
            return OperationAdapter.invalid(operation, 'deleted-range', 'Insert position is outside the document.');
        }
        if (OperationAdapter.toFragment(operation.proposed, doc.type.schema) === null) {
            return OperationAdapter.invalid(operation, 'schema-mismatch', 'Inserted content does not match the schema.');
        }
        const size: number | null = OperationAdapter.sliceSize(operation.proposed);
        if (size === null) {
            return OperationAdapter.invalid(operation, 'schema-mismatch', 'Inserted content has no measurable size.');
        }
        if (size === 0) {
            return { valid: true };
        }
        // The range is collapsed on the document before the insertion. The proposed
        // slice is the content to add, not content that must already be there.
        return { valid: true };
    }

    private static validateStructure(operation: StructureOperation, doc: PMNode, postState: boolean = false): OperationValidation {
        if (!operation.range) {
            return OperationAdapter.invalid(
                operation,
                'invalid-operation',
                'Structure operation has no applicable range or proposed content.'
            );
        }
        // A merge is validated against the surviving block, which still holds
        // the absorbed text. The recorded original is the absorbed block, so
        // it cannot be compared to the live range the way a split can.
        if (operation.metadata && operation.metadata.action === 'merge') {
            return OperationAdapter.validateMerge(operation, doc, postState);
        }
        if (!operation.proposed) {
            return OperationAdapter.invalid(
                operation,
                'invalid-operation',
                'Structure operation has no applicable range or proposed content.'
            );
        }
        if (operation.original) {
            return OperationAdapter.validateContentRange(
                operation,
                doc,
                operation.range.from,
                operation.range.to,
                operation.original
            );
        }
        if (!OperationAdapter.rangeInDoc(doc, operation.range.from, operation.range.to)) {
            return OperationAdapter.invalid(operation, 'deleted-range', 'Structure range is outside the document.');
        }
        return { valid: true };
    }

    /**
     * Validates a merge against the surviving block.
     *
     * The survivor must still be the recorded type and must still contain the
     * absorbed block's text, so reject has something to split back off. A
     * suggestion that has not been applied is valid while the absorbed block
     * is still its recorded live sibling; post-state validation is the
     * inverse test and fails while the blocks are separate.
     *
     * @param {StructureOperation} operation - The merge operation.
     * @param {PMNode} doc - The live document.
     * @param {boolean} postState - Whether the document should already show the merged state.
     * @returns {OperationValidation} Valid, or a structured failure.
     * @hidden
     */
    private static validateMerge(operation: StructureOperation, doc: PMNode, postState: boolean = false): OperationValidation {
        if (!operation.original || !OperationAdapter.positionInDoc(doc, operation.range.from)) {
            return OperationAdapter.invalid(operation, 'invalid-operation', 'Merge operation has no block to restore.');
        }
        const host: PMNode | null = doc.nodeAt(operation.range.from);
        const nodeType: string = operation.metadata && typeof operation.metadata.nodeType === 'string'
            ? operation.metadata.nodeType as string
            : '';
        if (!host || host.type.name !== nodeType) {
            return OperationAdapter.invalid(operation, 'node-mismatch', 'Merged block is no longer the recorded type.');
        }
        const absorbedType: string = operation.metadata && typeof operation.metadata.absorbedType === 'string'
            ? operation.metadata.absorbedType as string
            : '';
        // A merge suggestion that has not been applied yet holds both blocks
        // separately: the suggestion can be applied while the absorbed block
        // is still the recorded live sibling. Post-state validation (accept's
        // proposed-state check) is the inverse test: the proposal is absent
        // while the blocks are separate, so the merge still has to be applied.
        const absorbedPos: number = operation.range.to;
        const absorbed: PMNode | null = absorbedPos > operation.range.from
            ? doc.nodeAt(absorbedPos)
            : null;
        if (absorbed && (!absorbedType || absorbed.type.name === absorbedType)) {
            const liveAbsorbed: EditorNode | undefined = operation.original.content[0];
            if (liveAbsorbed && liveAbsorbed.type === absorbed.type.name) {
                return postState
                    ? OperationAdapter.invalid(operation, 'content-mismatch', 'The merge has not been applied yet.')
                    : { valid: true };
            }
        }
        if (postState) {
            return OperationAdapter.invalid(operation, 'content-mismatch', 'Merged text no longer contains the absorbed block.');
        }
        const absorbedText: string = OperationAdapter.sliceText(operation.original, doc.type.schema);
        if (host.textContent.indexOf(absorbedText) < 0) {
            return OperationAdapter.invalid(operation, 'content-mismatch', 'Merged text no longer contains the absorbed block.');
        }
        return { valid: true };
    }

    private static validateContentRange(
        operation: ChangeOperation,
        doc: PMNode,
        from: number,
        to: number,
        expected: SerializedSlice
    ): OperationValidation {
        if (!OperationAdapter.rangeInDoc(doc, from, to)) {
            return OperationAdapter.invalid(operation, 'deleted-range', 'Operation range is outside the document.');
        }
        let current: string = '';
        try {
            current = OperationAdapter.fragmentText(doc.slice(from, to).content);
        } catch (_error) {
            return OperationAdapter.invalid(operation, 'deleted-range', 'Operation range is not a valid document slice.');
        }
        if (current !== OperationAdapter.sliceText(expected, doc.type.schema)) {
            return OperationAdapter.invalid(
                operation,
                'content-mismatch',
                'Document content no longer matches the recorded content.'
            );
        }
        return { valid: true };
    }

    private static validateMark(operation: MarkOperation, doc: PMNode, postState: boolean = false): OperationValidation {
        if (!OperationAdapter.rangeInDoc(doc, operation.range.from, operation.range.to) || operation.range.from === operation.range.to) {
            return OperationAdapter.invalid(operation, 'deleted-range', 'Mark range is outside the document.');
        }
        if (!doc.type.schema.marks[operation.markType]) {
            return OperationAdapter.invalid(operation, 'schema-mismatch', 'Mark type is not in the schema.');
        }
        // Pre-state: an 'added' op runs against a doc without the mark; a
        // 'removed' op runs against a doc that still has it. Post-state (the
        // live tracked document, which already shows the edit) is the reverse.
        const expectedPresent: boolean = postState
            ? operation.action === 'added'
            : operation.action === 'removed';
        const attrs: Record<string, unknown> | undefined = expectedPresent
            ? operation.proposedAttrs
            : operation.originalAttrs;
        let mismatch: boolean = false;
        doc.nodesBetween(operation.range.from, operation.range.to, (node: PMNode): void => {
            if (!node.isText && !(node.isInline && node.isAtom)) {
                return;
            }
            if (OperationAdapter.hasMark(node, operation.markType, attrs) !== expectedPresent) {
                mismatch = true;
            }
        });
        if (mismatch) {
            return OperationAdapter.invalid(operation, 'mark-mismatch', 'Mark state no longer matches the recorded operation.');
        }
        return { valid: true };
    }

    private static validateAttribute(operation: AttributeOperation, doc: PMNode): OperationValidation {
        if (!OperationAdapter.positionInDoc(doc, operation.nodePos)) {
            return OperationAdapter.invalid(operation, 'deleted-range', 'Attribute target is outside the document.');
        }
        const node: PMNode | null = doc.nodeAt(operation.nodePos) || null;
        if (!node || node.type.name !== operation.nodeType) {
            return OperationAdapter.invalid(operation, 'node-mismatch', 'Node at the mapped position is not the recorded type.');
        }
        const mismatched: boolean = operation.attrs.some((change: AttributeChange): boolean =>
            Object.prototype.hasOwnProperty.call(change, 'original')
            && !OperationAdapter.sameValue(OperationAdapter.attrValue(node.attrs, change.name), change.original));
        if (mismatched) {
            return OperationAdapter.invalid(
                operation,
                'attribute-mismatch',
                'Node attributes no longer match the recorded original values.'
            );
        }
        return { valid: true };
    }

    /**
     * Validates an attribute operation against the document that already
     * shows the proposed attribute values.
     *
     * @param {AttributeOperation} operation - The operation to check.
     * @param {PMNode} doc - The post-change document.
     * @returns {OperationValidation} Valid, or a structured failure.
     * @hidden
     */
    private static validateAttributePostState(operation: AttributeOperation, doc: PMNode): OperationValidation {
        if (!OperationAdapter.positionInDoc(doc, operation.nodePos)) {
            return OperationAdapter.invalid(operation, 'deleted-range', 'Attribute target is outside the document.');
        }
        const node: PMNode | null = doc.nodeAt(operation.nodePos) || null;
        if (!node || node.type.name !== operation.nodeType) {
            return OperationAdapter.invalid(operation, 'node-mismatch', 'Node at the mapped position is not the recorded type.');
        }
        const mismatched: boolean = operation.attrs.some((change: AttributeChange): boolean =>
            Object.prototype.hasOwnProperty.call(change, 'proposed')
            && !OperationAdapter.sameValue(OperationAdapter.attrValue(node.attrs, change.name), change.proposed));
        if (mismatched) {
            return OperationAdapter.invalid(
                operation,
                'attribute-mismatch',
                'Node attributes no longer match the recorded proposed values.'
            );
        }
        return { valid: true };
    }

    private static applyMark(operation: MarkOperation, doc: PMNode): PMNode | null {
        const markType: { create: (attrs?: Record<string, unknown>) => PMMark } | undefined = doc.type.schema.marks[operation.markType];
        if (!markType) {
            return null;
        }
        const attrs: Record<string, unknown> = operation.proposedAttrs || {};
        const mark: PMMark = markType.create(attrs);
        return OperationAdapter.transform(doc, (tr: PMTransaction): void => {
            if (operation.action === 'added') {
                tr.addMark(operation.range.from, operation.range.to, mark);
            } else {
                tr.removeMark(operation.range.from, operation.range.to, mark);
            }
        });
    }

    private static applyAttribute(operation: AttributeOperation, doc: PMNode): PMNode | null {
        const node: PMNode | null = doc.nodeAt(operation.nodePos) || null;
        if (!node) {
            return null;
        }
        const attrs: Record<string, unknown> = OperationAdapter.copyAttrs(node.attrs);
        operation.attrs.forEach((change: AttributeChange): void => {
            if (Object.prototype.hasOwnProperty.call(change, 'proposed')) {
                OperationAdapter.assignAttr(attrs, change.name, change.proposed);
            }
        });
        return OperationAdapter.transform(doc, (tr: PMTransaction): void => {
            tr.setNodeMarkup(operation.nodePos, undefined, attrs);
        });
    }

    private static replaceRange(doc: PMNode, from: number, to: number, slice: SerializedSlice): PMNode | null {
        if (slice.content.length === 0) {
            // Removing content must not rebuild an empty slice with zero open
            // depths: a full-node replace needs the boundary depths PM computes
            // itself. Slice.empty normalizes the open depths for the removal.
            const replaced: PMNode | null = OperationAdapter.transform(doc, (tr: PMTransaction): void => {
                tr.replace(from, to, PMSlice.empty);
            });
            return replaced;
        }
        const fragment: PMFragment | null = OperationAdapter.toFragment(slice, doc.type.schema);
        if (!fragment) {
            return null;
        }
        try {
            return doc.replace(from, to, new PMSlice(fragment, 0, 0));
        } catch (_error) {
            return null;
        }
    }

    private static transform(doc: PMNode, build: (tr: PMTransaction) => void): PMNode | null {
        try {
            const state: PMEditorState = PMEditorState.create({ schema: doc.type.schema, doc });
            const tr: PMTransaction = state.tr;
            build(tr);
            return tr.doc;
        } catch (_error) {
            return null;
        }
    }

    private static toFragment(slice: SerializedSlice, schema: PMSchema): PMFragment | null {
        try {
            const nodes: PMNode[] = slice.content.map((node: EditorNode): PMNode => NodeMapper.toPMNode(node, schema));
            return PMFragment.from(nodes);
        } catch (_error) {
            return null;
        }
    }

    /**
     * Measures the document size a serialized slice occupies.
     *
     * @param {SerializedSlice} slice - The serialized content.
     * @returns {number | null} The size, or null when a node has no measurable size.
     * @hidden
     */
    public static sliceSize(slice: SerializedSlice): number | null {
        let size: number = 0;
        for (const node of slice.content) {
            const nodeSize: number | null = OperationAdapter.nodeSize(node);
            if (nodeSize === null) {
                return null;
            }
            size += nodeSize;
        }
        return size;
    }

    private static nodeSize(node: EditorNode): number | null {
        if (node.type === 'text') {
            const text: string | undefined = (node as { text?: string }).text;
            return typeof text === 'string' ? text.length : null;
        }
        if ((!node.children || node.children.length === 0) && OperationAdapter.leafTypes[node.type] === true) {
            return 1;
        }
        let size: number = 2;
        const children: EditorNode[] = node.children || [];
        for (const child of children) {
            const childSize: number | null = OperationAdapter.nodeSize(child);
            if (childSize === null) {
                return null;
            }
            size += childSize;
        }
        return size;
    }

    private static proposedRange(from: number, proposed: SerializedSlice): { from: number; to: number } {
        const size: number | null = OperationAdapter.sliceSize(proposed);
        return { from, to: from + (size || 0) };
    }

    /**
     * Text of a serialized slice, computed the same way as `PMNode.textContent`
     * when the schema is known, so leaf nodes that contribute text (inline
     * atoms such as mentions, through `leafText`) compare equal to the live
     * document. Falls back to concatenating text nodes.
     *
     * @param {SerializedSlice} slice - The serialized slice.
     * @param {PMSchema} schema - Optional schema used to rebuild the nodes.
     * @returns {string} The slice text.
     */
    private static sliceText(slice: SerializedSlice, schema?: PMSchema): string {
        return slice.content.map((node: EditorNode): string => {
            if (schema) {
                try {
                    return NodeMapper.toPMNode(node, schema).textContent;
                } catch (_error) {
                    return OperationAdapter.nodeText(node);
                }
            }
            return OperationAdapter.nodeText(node);
        }).join('');
    }

    private static nodeText(node: EditorNode): string {
        if (node.type === 'text') {
            return (node as { text?: string }).text || '';
        }
        return (node.children || []).map((child: EditorNode): string => OperationAdapter.nodeText(child)).join('');
    }

    private static fragmentText(fragment: PMFragment): string {
        let text: string = '';
        fragment.forEach((node: PMNode): void => {
            text += node.textContent;
        });
        return text;
    }

    private static hasMark(node: PMNode, markType: string, attrs?: Record<string, unknown>): boolean {
        return node.marks.some((mark: PMMark): boolean => {
            if (mark.type.name !== markType) {
                return false;
            }
            if (!attrs) {
                return true;
            }
            return OperationAdapter.attrsMatch(mark.attrs, attrs);
        });
    }

    private static attrsMatch(current: Record<string, unknown>, expected: Record<string, unknown>): boolean {
        const keys: string[] = Object.keys(expected);
        for (const key of keys) {
            if (!OperationAdapter.sameValue(OperationAdapter.attrValue(current, key), OperationAdapter.attrValue(expected, key))) {
                return false;
            }
        }
        return true;
    }

    private static copyAttrs(source: Record<string, unknown>): Record<string, unknown> {
        const copy: Record<string, unknown> = {};
        Object.keys(source).forEach((key: string): void => {
            OperationAdapter.assignAttr(copy, key, OperationAdapter.attrValue(source, key));
        });
        return copy;
    }

    private static attrValue(attrs: Record<string, unknown>, name: string): unknown {
        if (!OperationAdapter.isOwn(attrs, name)) {
            return undefined;
        }
        return Object.getOwnPropertyDescriptor(attrs, name).value;
    }

    private static assignAttr(attrs: Record<string, unknown>, name: string, value: unknown): void {
        Object.defineProperty(attrs, name, { value, enumerable: true, writable: true, configurable: true });
    }

    private static isOwn(record: Record<string, unknown>, name: string): boolean {
        return Object.prototype.hasOwnProperty.call(record, name);
    }

    private static positionInDoc(doc: PMNode, pos: number): boolean {
        return pos >= 0 && pos <= doc.content.size;
    }

    private static rangeInDoc(doc: PMNode, from: number, to: number): boolean {
        return from >= 0 && to <= doc.content.size && from <= to;
    }

    private static sameValue(left: unknown, right: unknown): boolean {
        return JSON.stringify(left) === JSON.stringify(right);
    }

    private static invalid(
        operation: ChangeOperation,
        code: OperationFailure['code'],
        message: string
    ): OperationValidation {
        return { valid: false, failure: OperationAdapter.failure(operation, code, message) };
    }

    private static failure(
        operation: ChangeOperation,
        code: OperationFailure['code'],
        message: string
    ): OperationFailure {
        return { operationId: operation.id, code, message };
    }
}
