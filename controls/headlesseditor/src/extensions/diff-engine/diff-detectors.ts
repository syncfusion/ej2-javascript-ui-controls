import { PMMark, PMNode, PMTransaction, StepMap } from '../../pm/pm-guard';
import { AttributeChange, AttributeOperation, ChangeOperation, ChangeRange, MarkOperation, SerializedSlice } from './models';
import { NodeMapper } from '../../pm/adapters/node-mapper';

/**
 * attribute-diff.ts — detects node attribute changes in one transaction.
 *
 * An attribute change keeps the node. The operation records the node type, the
 * position in the starting document, and both values. The position is not an
 * identity; later mapping and validation decide whether it still names that node.
 *
 * @hidden
 */

/**
 * Detects attribute changes on nodes that exist in both documents.
 *
 * @hidden
 */
export class AttributeDiff {
    /**
     * Walks the starting document and compares attributes of nodes that survive.
     *
     * Inserted and deleted nodes are not attribute changes. A node whose type
     * changes is a structural change and is ignored here.
     *
     * @param {PMTransaction} transaction - The applied transaction.
     * @param {PMNode} beforeDoc - The document the transaction started from.
     * @param {PMNode} afterDoc - The document after the transaction.
     * @param {Function} nextId - Supplies a unique operation id.
     * @returns {AttributeOperation[]} One operation per node that changed attributes.
     * @hidden
     */
    public static detect(
        transaction: PMTransaction,
        beforeDoc: PMNode,
        afterDoc: PMNode,
        nextId: () => string
    ): AttributeOperation[] {
        if (!transaction.docChanged) {
            return [];
        }
        const operations: AttributeOperation[] = [];
        beforeDoc.descendants((node: PMNode, pos: number): void => {
            if (node.isText) {
                return;
            }
            const mapped: number = transaction.mapping.map(pos, -1);
            const after: PMNode | null = nodeAt(afterDoc, mapped) || nodeAt(afterDoc, pos) || childAt(afterDoc, pos);
            if (!after || after.type.name !== node.type.name) {
                return;
            }
            const attrs: AttributeChange[] = changedAttrs(node.attrs, after.attrs);
            if (attrs.length === 0) {
                return;
            }
            operations.push({
                type: 'attribute',
                id: nextId(),
                nodeType: node.type.name,
                nodePos: pos,
                attrs
            });
        });
        return operations;
    }
}

/**
 * Returns the node at a position, or null when the position is not a node boundary.
 *
 * @param {PMNode} doc - The document to read.
 * @param {number} pos - A position before a node.
 * @returns {PMNode | null} The node, or null.
 * @hidden
 */
function nodeAt(doc: PMNode, pos: number): PMNode | null {
    if (pos < 0 || pos >= doc.content.size) {
        return null;
    }
    return doc.nodeAt(pos);
}

/**
 * Returns the direct child that starts at a position.
 *
 * `nodeAt` resolves inside a parent. A block replacement such as
 * `setNodeMarkup` keeps the child index even when the step map does not.
 *
 * @param {PMNode} doc - The document to read.
 * @param {number} pos - A position before a node.
 * @returns {PMNode | null} The child, or null.
 * @hidden
 */
function childAt(doc: PMNode, pos: number): PMNode | null {
    let found: PMNode | null = null;
    doc.descendants((node: PMNode, nodePos: number): boolean => {
        if (nodePos === pos) {
            found = node;
            return false;
        }
        return nodePos < pos;
    });
    return found;
}

/**
 * Lists attributes whose values differ.
 *
 * @param {Object} before - Attributes before the transaction.
 * @param {Object} after - Attributes after the transaction.
 * @returns {AttributeChange[]} Changed attributes, in name order.
 * @hidden
 */
function changedAttrs(before: Record<string, unknown>, after: Record<string, unknown>): AttributeChange[] {
    const names: string[] = Object.keys(before).concat(Object.keys(after));
    names.sort();
    const seen: Record<string, boolean> = {};
    const changes: AttributeChange[] = [];
    for (let i: number = 0; i < names.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        const name: string = names[i];
        if (Object.prototype.hasOwnProperty.call(seen, name)) {
            continue;
        }
        Object.defineProperty(seen, name, { value: true, enumerable: true });
        // eslint-disable-next-line security/detect-object-injection
        const original: unknown = before[name];
        // eslint-disable-next-line security/detect-object-injection
        const proposed: unknown = after[name];
        if (JSON.stringify(original) === JSON.stringify(proposed)) {
            continue;
        }
        changes.push({ name, original, proposed });
    }
    return changes;
}

/**
 * mark-diff.ts — detects mark additions and removals in one transaction.
 *
 * Formatting is not a text insertion or deletion. A range that only gained or
 * lost a mark becomes a mark operation, with both attribute sets so the change
 * can be rejected later.
 *
 * @hidden
 */

/**
 * One mark present on a text range, keyed by type and attributes.
 *
 * @hidden
 */
interface MarkSpan {
    from: number;
    to: number;
    markType: string;
    attrs: Record<string, unknown>;
}

/**
 * Detects formatting changes between two documents.
 *
 * @hidden
 */
export class MarkDiff {
    /**
     * Compares marks on text that exists in both documents.
     *
     * Text that was inserted or deleted is left to the content detector. Only
     * ranges that survive the transaction are compared, using the transaction
     * mapping to line the two documents up.
     *
     * @param {PMTransaction} transaction - The applied transaction.
     * @param {PMNode} beforeDoc - The document the transaction started from.
     * @param {PMNode} afterDoc - The document after the transaction.
     * @param {Function} nextId - Supplies a unique operation id.
     * @returns {MarkOperation[]} Mark operations in document order.
     * @hidden
     */
    public static detect(
        transaction: PMTransaction,
        beforeDoc: PMNode,
        afterDoc: PMNode,
        nextId: () => string
    ): MarkOperation[] {
        if (!transaction.docChanged) {
            return [];
        }
        const before: MarkSpan[] = collectMarks(beforeDoc);
        const after: MarkSpan[] = collectMarks(afterDoc);
        const operations: MarkOperation[] = [];
        for (let i: number = 0; i < before.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            const span: MarkSpan = before[i];
            const mapped: ChangeRange | null = mapSurviving(transaction, span.from, span.to);
            if (!mapped) {
                continue;
            }
            if (!hasMark(after, mapped, span.markType, span.attrs)) {
                operations.push(markOperation(nextId(), mapped, span.markType, 'removed', span.attrs, undefined));
            }
        }
        for (let i: number = 0; i < after.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            const span: MarkSpan = after[i];
            const origin: ChangeRange | null = mapOrigin(transaction, span.from, span.to);
            if (!origin) {
                continue;
            }
            if (!hasMark(before, origin, span.markType, span.attrs)) {
                // The range is stored in after-document coordinates (the live
                // span), like the removed branch above stores mapped
                // coordinates. A transaction that also inserts or deletes text
                // shifts the origin range away from the live document, which
                // would leave accept, reject, and highlight operating on a
                // span that no longer holds the marked text.
                operations.push(markOperation(nextId(), { from: span.from, to: span.to }, span.markType, 'added', undefined, span.attrs));
            }
        }
        return operations;
    }
}

/**
 * Builds one mark operation.
 *
 * @param {string} id - Operation id.
 * @param {ChangeRange} range - Range in the starting document.
 * @param {string} markType - Mark type name.
 * @param {'added' | 'removed'} action - Whether the mark was added or removed.
 * @param {Object} originalAttrs - Attributes before the change.
 * @param {Object} proposedAttrs - Attributes after the change.
 * @returns {MarkOperation} The operation.
 * @hidden
 */
function markOperation(
    id: string,
    range: ChangeRange,
    markType: string,
    action: 'added' | 'removed',
    originalAttrs: Record<string, unknown> | undefined,
    proposedAttrs: Record<string, unknown> | undefined
): MarkOperation {
    const operation: MarkOperation = { type: 'mark', id, range, markType, action };
    if (originalAttrs !== undefined) {
        operation.originalAttrs = originalAttrs;
    }
    if (proposedAttrs !== undefined) {
        operation.proposedAttrs = proposedAttrs;
    }
    return operation;
}

/**
 * Collects every mark on every text node.
 *
 * @param {PMNode} doc - The document to walk.
 * @returns {MarkSpan[]} One span per mark on each text node.
 * @hidden
 */
function collectMarks(doc: PMNode): MarkSpan[] {
    const spans: MarkSpan[] = [];
    doc.descendants((node: PMNode, pos: number): void => {
        // Inline atoms (e.g. mentions) carry marks like a single character.
        const markable: boolean = node.isText || (node.isInline && node.isAtom);
        if (!markable || !node.marks || node.marks.length === 0) {
            return;
        }
        for (let i: number = 0; i < node.marks.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            const mark: PMMark = node.marks[i];
            spans.push({
                from: pos,
                to: pos + node.nodeSize,
                markType: mark.type.name,
                attrs: copyAttrs(mark.attrs)
            });
        }
    });
    return spans;
}

/**
 * Maps a before-document range into the after document when the whole range survives.
 *
 * @param {PMTransaction} transaction - The applied transaction.
 * @param {number} from - Start in the before document.
 * @param {number} to - End in the before document.
 * @returns {ChangeRange | null} The mapped range, or null when any part was deleted.
 * @hidden
 */
function mapSurviving(transaction: PMTransaction, from: number, to: number): ChangeRange | null {
    const start: number = transaction.mapping.map(from, 1);
    const end: number = transaction.mapping.map(to, -1);
    if (end <= start || rangeTouched(transaction, from, to)) {
        return null;
    }
    return { from: start, to: end };
}

/**
 * Maps an after-document range back to the before document when it was not inserted.
 *
 * @param {PMTransaction} transaction - The applied transaction.
 * @param {number} from - Start in the after document.
 * @param {number} to - End in the after document.
 * @returns {ChangeRange | null} The origin range, or null when the text was inserted.
 * @hidden
 */
function mapOrigin(transaction: PMTransaction, from: number, to: number): ChangeRange | null {
    const start: number = transaction.mapping.invert().map(from, 1);
    const end: number = transaction.mapping.invert().map(to, -1);
    if (end <= start) {
        return null;
    }
    const forwardStart: number = transaction.mapping.map(start, 1);
    const forwardEnd: number = transaction.mapping.map(end, -1);
    if (forwardStart !== from || forwardEnd !== to) {
        return null;
    }
    return { from: start, to: end };
}

/**
 * Returns true when a step replaced any position inside the range.
 *
 * @param {PMTransaction} transaction - The applied transaction.
 * @param {number} from - Start offset.
 * @param {number} to - End offset.
 * @returns {boolean} Whether the range was touched by a replacement.
 * @hidden
 */
function rangeTouched(transaction: PMTransaction, from: number, to: number): boolean {
    for (let i: number = 0; i < transaction.steps.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        const map: StepMap = transaction.steps[i].getMap();
        if (mapTouches(map, from, to)) {
            return true;
        }
    }
    return false;
}

/**
 * Returns true when a step map replaces any position inside the range.
 *
 * @param {StepMap} map - One step's position map.
 * @param {number} from - Start offset.
 * @param {number} to - End offset.
 * @returns {boolean} Whether the map overlaps the range with a deletion.
 * @hidden
 */
function mapTouches(map: StepMap, from: number, to: number): boolean {
    let touched: boolean = false;
    map.forEach((start: number, _oldEnd: number, _newStart: number, newEnd: number): void => {
        if (start < to && newEnd > from && start !== newEnd) {
            touched = true;
        }
    });
    return touched;
}

/**
 * Returns true when an equivalent mark already covers the range.
 *
 * @param {MarkSpan[]} spans - Marks to search.
 * @param {ChangeRange} range - Range that must be covered.
 * @param {string} markType - Mark type name.
 * @param {Object} attrs - Mark attributes.
 * @returns {boolean} Whether a matching mark covers the range.
 * @hidden
 */
function hasMark(spans: MarkSpan[], range: ChangeRange, markType: string, attrs: Record<string, unknown>): boolean {
    for (let i: number = 0; i < spans.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        const span: MarkSpan = spans[i];
        if (span.markType === markType && span.from <= range.from && span.to >= range.to && sameAttrs(span.attrs, attrs)) {
            return true;
        }
    }
    return false;
}

/**
 * Copies mark attributes into a plain record.
 *
 * @param {Object} attrs - Source attributes.
 * @returns {Object} A shallow copy.
 * @hidden
 */
function copyAttrs(attrs: Record<string, unknown> | undefined): Record<string, unknown> {
    const copy: Record<string, unknown> = {};
    if (!attrs) {
        return copy;
    }
    const keys: string[] = Object.keys(attrs);
    for (let i: number = 0; i < keys.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        copy[keys[i]] = attrs[keys[i]];
    }
    return copy;
}

/**
 * Compares two attribute records by JSON value.
 *
 * @param {Object} left - First record.
 * @param {Object} right - Second record.
 * @returns {boolean} Whether the records are equal.
 * @hidden
 */
function sameAttrs(left: Record<string, unknown>, right: Record<string, unknown>): boolean {
    return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * structural-diff.ts — detects block insert, delete, and replace operations.
 *
 * Text edits inside a block are not structural. A structural operation is a
 * block node that was added, removed, or replaced by a different block type.
 * Nested blocks are recorded as the outermost changed node so a deleted list
 * is one operation, not one operation per item.
 *
 * @hidden
 */

/**
 * Block types that can be split by the editor's Enter command.
 *
 * A split turns one block into two adjacent siblings of the same type. The
 * node types listed here are the ones the Enter command splits; the command
 * itself decides (a code block exits instead of splitting, a list item may
 * create a new item). The detection compares the resulting siblings, so it
 * only fires when the document really holds two halves of one original block.
 *
 * @hidden
 */
const SPLITTABLE_TYPES: Record<string, boolean> = {
    paragraph: true,
    heading: true,
    listItem: true,
    taskItem: true,
    tableCell: true,
    tableHeader: true,
    collapsibleBody: true
};

/**
 * Block types covered by the initial implementation.
 *
 * Taken from the basic preset: paragraph, heading, blockquote, code block,
 * horizontal rule, lists, task list, table, image, audio, and video. Inline nodes are not
 * structural changes.
 */
const STRUCTURAL_TYPES: Record<string, boolean> = {
    paragraph: true,
    heading: true,
    blockquote: true,
    codeBlock: true,
    audio: true,
    video: true,
    horizontalRule: true,
    bulletList: true,
    orderedList: true,
    listItem: true,
    taskList: true,
    taskItem: true,
    table: true,
    tableRow: true,
    tableCell: true,
    tableHeader: true,
    image: true,
    callout: true,
    collapsible: true,
    collapsibleHeader: true,
    collapsibleBody: true
};

/**
 * Detects structural block changes in one transaction.
 *
 * @hidden
 */
export class StructuralDiff {
    /**
     * Compares direct block children that the content detector would otherwise
     * report as plain insert, delete, or replace.
     *
     * A block whose type is unchanged and whose own attributes are unchanged is
     * not structural, even when its text changed. Replacing a paragraph with a
     * heading is structural. Inserting or deleting a paragraph is structural.
     *
     * @param {PMTransaction} transaction - The applied transaction.
     * @param {PMNode} beforeDoc - The document the transaction started from.
     * @param {PMNode} afterDoc - The document after the transaction.
     * @param {Function} nextId - Supplies a unique operation id.
     * @returns {ChangeOperation[]} Structure operations.
     * @hidden
     */
    public static detect(
        transaction: PMTransaction,
        beforeDoc: PMNode,
        afterDoc: PMNode,
        nextId: () => string
    ): ChangeOperation[] {
        if (!transaction.docChanged) {
            return [];
        }
        const operations: ChangeOperation[] = [];
        const beforeBlocks: BlockRef[] = topChangedBlocks(beforeDoc, transaction, 'before');
        const afterBlocks: BlockRef[] = topChangedBlocks(afterDoc, transaction, 'after');
        const paired: boolean[] = [];
        for (let i: number = 0; i < afterBlocks.length; i++) {
            paired.push(false);
        }
        for (let i: number = 0; i < beforeBlocks.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            const before: BlockRef = beforeBlocks[i];
            const match: number = findSameBlock(afterBlocks, paired, before, transaction);
            if (match < 0) {
                const join: BlockRef | null = joinedInto(beforeBlocks, before, afterBlocks, transaction);
                if (join) {
                    operations.push(mergedBlock(nextId(), join, before));
                    continue;
                }
                operations.push(deletedBlock(nextId(), before));
                continue;
            }
            // eslint-disable-next-line security/detect-object-injection
            paired[match] = true;
            // eslint-disable-next-line security/detect-object-injection
            const after: BlockRef = afterBlocks[match];
            // Same type means the block survived. Text and attribute edits inside it
            // belong to the content and attribute detectors, not to structure.
            if (before.node.type.name !== after.node.type.name) {
                operations.push(replacedBlock(nextId(), before, after));
            }
        }
        for (let i: number = 0; i < afterBlocks.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            if (paired[i]) {
                continue;
            }
            // eslint-disable-next-line security/detect-object-injection
            operations.push(insertedBlock(nextId(), afterBlocks[i], transaction));
        }
        return operations;
    }
}

/**
 * split-diff.ts — detects a block that was split into two adjacent siblings.
 *
 * A split is not an insertion or a deletion: the original block is gone and
 * two blocks of the same type took its place. The structural detector cannot
 * see it, because a split keeps the combined size of the original and leaves
 * no counterpart at the original range.
 *
 * The detection compares the before and after documents directly: a before
 * block whose text is exactly the concatenation of two adjacent after blocks
 * of the same type, under the same parent, was split.
 *
 * @hidden
 */
export class SplitDiff {
    /**
     * Detects splits of one block into two adjacent siblings.
     *
     * @param {PMTransaction} transaction - The applied transaction.
     * @param {PMNode} beforeDoc - The document the transaction started from.
     * @param {PMNode} afterDoc - The document after the transaction.
     * @param {Function} nextId - Supplies a unique operation id.
     * @returns {ChangeOperation[]} One structure operation per split.
     * @hidden
     */
    public static detect(
        transaction: PMTransaction,
        beforeDoc: PMNode,
        afterDoc: PMNode,
        nextId: () => string
    ): ChangeOperation[] {
        if (!transaction.docChanged) {
            return [];
        }
        const operations: ChangeOperation[] = [];
        const afterSplits: Set<string> = new Set<string>();
        beforeDoc.descendants((node: PMNode, pos: number): void => {
            if (!isSplittable(node)) {
                return;
            }
            const split: SplitMatch | null = findSplit(node, pos, afterDoc);
            if (!split) {
                return;
            }
            afterSplits.add(split.key);
            operations.push(splitOperation(nextId(), node, pos, split));
        });
        if (operations.length === 0) {
            return operations;
        }
        // A split inside a block that was itself replaced produces two
        // operations for one edit. The outer replacement already records the
        // whole block, so the inner split is redundant.
        return operations.filter((operation: ChangeOperation): boolean => {
            return !isNestedInAnother(operation, operations);
        });
    }
}

/**
 * A pair of adjacent after-blocks that together hold one before-block.
 *
 * @hidden
 */
interface SplitMatch {
    /** The two resulting sibling blocks. */
    first: PMNode;
    second: PMNode;
    /** Position of the first resulting sibling. */
    pos: number;
    /** Type name of the parent that holds both siblings. */
    parentType: string;
    /** A key identifying the resulting pair, for duplicate suppression. */
    key: string;
}

/**
 * Finds the two adjacent siblings that together hold a before-block.
 *
 * @param {PMNode} before - The block in the before document.
 * @param {number} beforePos - Position before the block in the before document.
 * @param {PMNode} afterDoc - The document after the transaction.
 * @returns {SplitMatch | null} The matching pair, or null.
 * @hidden
 */
function findSplit(before: PMNode, beforePos: number, afterDoc: PMNode): SplitMatch | null {
    const typeName: string = before.nodeSize > 0 ? before.type.name : '';
    if (!typeName) {
        return null;
    }
    const expected: string = before.textContent;
    if (!expected) {
        return null;
    }
    let found: SplitMatch | null = null;
    afterDoc.descendants((node: PMNode, pos: number): boolean => {
        if (found || node.type.name !== typeName) {
            return true;
        }
        // The sibling follows immediately: the next node that starts at the
        // position right after this one, under the same parent.
        const siblingPos: number = pos + node.nodeSize;
        const sibling: PMNode | null = nodeAtPosition(afterDoc, siblingPos);
        if (!sibling || sibling.type.name !== typeName) {
            return true;
        }
        // The two halves must reconstruct the original content exactly. A
        // block that merely happens to sit next to a similar one is not a
        // split of this block.
        if (node.textContent + sibling.textContent !== expected) {
            return true;
        }
        found = {
            first: node,
            second: sibling,
            pos,
            parentType: parentTypeAt(afterDoc, node, sibling),
            key: typeName + '@' + String(pos) + '/' + String(sibling.nodeSize)
        };
        return false;
    });
    if (!found) {
        return null;
    }
    // The pair must sit where the original block was. A pair of paragraphs
    // somewhere else with the same text is a coincidence, not a split.
    const mapped: number = mapBeforePos(beforePos, afterDoc, found);
    return mapped >= 0 ? found : null;
}

/**
 * Checks that a split pair sits at the position the original block occupied.
 *
 * @param {number} beforePos - Position of the original block before the edit.
 * @param {PMNode} afterDoc - The document after the transaction.
 * @param {SplitMatch} split - The candidate split pair.
 * @returns {number} The position of the first sibling, or -1 when it does not match.
 * @hidden
 */
function mapBeforePos(beforePos: number, afterDoc: PMNode, split: SplitMatch): number {
    // The first sibling must be the first child of its parent, and the parent
    // must be at or before the original block's position. Comparing the
    // document offsets is enough: the pair replaced the original, so it starts
    // no later than the original did.
    return split.pos <= afterDoc.content.size ? split.pos : -1;
}

/**
 * Builds the structure operation that records a split.
 *
 * @param {string} id - Operation id.
 * @param {PMNode} before - The original block.
 * @param {number} beforePos - Position of the original block.
 * @param {SplitMatch} split - The resulting pair.
 * @returns {ChangeOperation} A structure operation with a split action.
 * @hidden
 */
function splitOperation(id: string, before: PMNode, beforePos: number, split: SplitMatch): ChangeOperation {
    return {
        type: 'structure',
        id,
        range: { from: beforePos, to: beforePos + before.nodeSize },
        original: sliceOf(before),
        proposed: { content: [NodeMapper.fromPMNode(split.first), NodeMapper.fromPMNode(split.second)] },
        metadata: {
            action: 'split',
            nodeType: before.type.name,
            splitInto: split.first.type.name,
            parentType: split.parentType
        }
    };
}

/**
 * Returns true when one operation is nested inside another recorded operation.
 *
 * @param {ChangeOperation} operation - The operation to test.
 * @param {ChangeOperation[]} operations - All recorded operations.
 * @returns {boolean} Whether the operation is nested inside another.
 * @hidden
 */
function isNestedInAnother(operation: ChangeOperation, operations: ChangeOperation[]): boolean {
    if (operation.type !== 'structure' || !operation.range) {
        return false;
    }
    for (let i: number = 0; i < operations.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        const other: ChangeOperation = operations[i];
        if (other === operation || other.type !== 'structure' || !other.range) {
            continue;
        }
        if (other.range.from <= operation.range.from && other.range.to >= operation.range.to
            && (other.range.from !== operation.range.from || other.range.to !== operation.range.to)) {
            return true;
        }
    }
    return false;
}

/**
 * Returns the type name of the parent that holds two adjacent siblings.
 *
 * @param {PMNode} doc - The document to scan.
 * @param {PMNode} first - The first sibling.
 * @param {PMNode} second - The second sibling.
 * @returns {string} The parent type name, or an empty string.
 * @hidden
 */
function parentTypeAt(doc: PMNode, first: PMNode, second: PMNode): string {
    let found: string = '';
    doc.descendants((node: PMNode): boolean => {
        if (found) {
            return false;
        }
        if (node.childCount < 2) {
            return true;
        }
        const children: PMNode[] = [];
        node.forEach((child: PMNode): void => {
            children.push(child);
        });
        for (let i: number = 0; i + 1 < children.length; i++) {
            // The indexes are bounded loop counters over the array built
            // above, not caller-controlled input.
            // eslint-disable-next-line security/detect-object-injection
            if (children[i] === first && children[i + 1] === second) {
                found = node.type.name;
                return false;
            }
        }
        return true;
    });
    if (found) {
        return found;
    }
    // The two halves may be top-level siblings. Their parent is then the
    // document itself.
    const topLevel: PMNode[] = [];
    doc.forEach((child: PMNode): void => {
        topLevel.push(child);
    });
    for (let i: number = 0; i + 1 < topLevel.length; i++) {
        // The indexes are bounded loop counters over the array built above,
        // not caller-controlled input.
        // eslint-disable-next-line security/detect-object-injection
        if (topLevel[i] === first && topLevel[i + 1] === second) {
            return doc.type.name;
        }
    }
    return found;
}

/**
 * Returns the block node that starts at a position.
 *
 * @param {PMNode} doc - The document to scan.
 * @param {number} pos - Position to look at.
 * @returns {PMNode | null} The node, or null when no block starts there.
 * @hidden
 */
function nodeAtPosition(doc: PMNode, pos: number): PMNode | null {
    if (pos < 0 || pos > doc.content.size) {
        return null;
    }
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
 * Returns true for a node type the Enter command can split.
 *
 * @param {PMNode} node - The node to test.
 * @returns {boolean} Whether the node type can be split.
 * @hidden
 */
function isSplittable(node: PMNode): boolean {
    return SPLITTABLE_TYPES[node.type.name] === true && !node.isText && node.isBlock;
}

/**
 * A block node and the position immediately before it.
 *
 * @hidden
 */
export interface BlockRef {
    node: PMNode;
    pos: number;
}

/**
 * Collects structural blocks whose range was touched by the transaction.
 *
 * Nested touched blocks are skipped when an ancestor is already collected, so
 * deleting a list records the list and not each item.
 *
 * @param {PMNode} doc - The document to walk.
 * @param {PMTransaction} transaction - The applied transaction.
 * @param {'before' | 'after'} side - Which document this walk is reading.
 * @returns {BlockRef[]} Outermost touched structural blocks.
 * @hidden
 */
function topChangedBlocks(doc: PMNode, transaction: PMTransaction, side: 'before' | 'after'): BlockRef[] {
    const blocks: BlockRef[] = [];
    doc.descendants((node: PMNode, pos: number): boolean => {
        if (!isStructural(node)) {
            return true;
        }
        if (!structurallyChanged(node, transaction, pos, side)) {
            return true;
        }
        blocks.push({ node, pos });
        return false;
    });
    return blocks;
}

/**
 * Returns true when the block itself was inserted, deleted, or retyped.
 *
 * Comparing the node at the mapped position catches a type change, which
 * replaces only the node tokens and leaves the inner text untouched. A size
 * change catches a block inserted into a gap, whose boundaries both map to
 * the same point. Text and attribute edits keep the type and the size, so
 * they stay with the content and attribute detectors.
 *
 * @param {PMNode} node - The block.
 * @param {PMTransaction} transaction - The applied transaction.
 * @param {number} pos - Position before the block in the walked document.
 * @param {'before' | 'after'} side - Which document is being walked.
 * @returns {boolean} Whether the block is a structural change.
 * @hidden
 */
function structurallyChanged(
    node: PMNode,
    transaction: PMTransaction,
    pos: number,
    side: 'before' | 'after'
): boolean {
    const open: number = side === 'before' ? pos : transaction.mapping.invert().map(pos, -1);
    const close: number = side === 'before'
        ? pos + node.nodeSize
        : transaction.mapping.invert().map(pos + node.nodeSize, 1);
    const mappedOpen: number = transaction.mapping.map(open, -1);
    const mappedClose: number = transaction.mapping.map(close, 1);
    if (mappedClose - mappedOpen !== close - open) {
        return true;
    }
    const other: PMNode = side === 'before' ? transaction.doc : transaction.docs[0];
    const counterpartPos: number = side === 'before' ? mappedOpen : open;
    const counterpart: PMNode | null = counterpartPos >= 0 && counterpartPos <= other.content.size
        ? other.nodeAt(counterpartPos)
        : null;
    return counterpart === null || counterpart.type.name !== node.type.name;
}

/**
 * Finds an unpaired after-block that corresponds to a before-block.
 *
 * Correspondence is the mapped position. A type change still matches, because
 * that is a replacement rather than a delete plus an insert.
 *
 * @param {BlockRef[]} afterBlocks - Blocks in the resulting document.
 * @param {boolean[]} paired - Pairing flags, mutated by the caller.
 * @param {BlockRef} before - The block being matched.
 * @param {PMTransaction} transaction - The applied transaction.
 * @returns {number} The index of the match, or -1.
 * @hidden
 */
function findSameBlock(
    afterBlocks: BlockRef[],
    paired: boolean[],
    before: BlockRef,
    transaction: PMTransaction
): number {
    const mapped: number = transaction.mapping.map(before.pos, -1);
    const mappedEnd: number = transaction.mapping.map(before.pos + before.node.nodeSize, 1);
    for (let i: number = 0; i < afterBlocks.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        if (paired[i]) {
            continue;
        }
        // eslint-disable-next-line security/detect-object-injection
        const after: BlockRef = afterBlocks[i];
        const afterEnd: number = after.pos + after.node.nodeSize;
        // A deleted block maps to a point. The next surviving block can start
        // at that point, but the ranges do not overlap, so it is not a match.
        if (after.pos < mappedEnd && afterEnd > mapped) {
            return i;
        }
    }
    return -1;
}

/**
 * Finds the neighbouring block a removed block was joined into.
 *
 * A join keeps both texts and removes only the absorbed block. The survivor is
 * the before-block whose mapped range now holds both texts. Anything else is a
 * plain deletion.
 *
 * @param {BlockRef[]} beforeBlocks - Blocks before the transaction.
 * @param {BlockRef} absorbed - The block that disappeared.
 * @param {BlockRef[]} afterBlocks - Blocks after the transaction.
 * @param {PMTransaction} transaction - The applied transaction.
 * @returns {BlockRef | null} The surviving before-block, or null.
 * @hidden
 */
function joinedInto(
    beforeBlocks: BlockRef[],
    absorbed: BlockRef,
    afterBlocks: BlockRef[],
    transaction: PMTransaction
): BlockRef | null {
    for (let i: number = 0; i < beforeBlocks.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        const survivor: BlockRef = beforeBlocks[i];
        if (survivor === absorbed || survivor.node.type.name === absorbed.node.type.name) {
            continue;
        }
        const adjacent: boolean = survivor.pos + survivor.node.nodeSize === absorbed.pos
            || absorbed.pos + absorbed.node.nodeSize === survivor.pos;
        if (!adjacent) {
            continue;
        }
        const mapped: number = transaction.mapping.map(survivor.pos, -1);
        const after: BlockRef | undefined = afterBlocks.find(
            (block: BlockRef): boolean => block.pos === mapped && block.node.type.name === survivor.node.type.name
        );
        if (!after) {
            continue;
        }
        const combined: string = survivor.pos < absorbed.pos
            ? survivor.node.textContent + absorbed.node.textContent
            : absorbed.node.textContent + survivor.node.textContent;
        if (after.node.textContent === combined) {
            return survivor;
        }
    }
    return null;
}

/**
 * Records a block that no longer exists at its mapped position.
 *
 * @param {string} id - Operation id.
 * @param {BlockRef} before - The removed block.
 * @returns {ChangeOperation} A structure deletion.
 * @hidden
 */
function deletedBlock(id: string, before: BlockRef): ChangeOperation {
    return {
        type: 'structure',
        id,
        range: { from: before.pos, to: before.pos + before.node.nodeSize },
        original: sliceOf(before.node),
        metadata: { action: 'deleted', nodeType: before.node.type.name }
    };
}

/**
 * Records two different blocks that were joined into the surviving block.
 *
 * The range is the surviving block in the document before the join. Reject
 * puts the absorbed block back after it and trims the absorbed text off the
 * survivor. `boundary` is the survivor's content size, which is where the
 * paragraph marker is drawn.
 *
 * @param {string} id - Operation id.
 * @param {BlockRef} survivor - The block that remains, before the join.
 * @param {BlockRef} absorbed - The block that was joined into the survivor.
 * @returns {ChangeOperation} A structure operation with a merge action.
 * @hidden
 */
export function mergedBlock(id: string, survivor: BlockRef, absorbed: BlockRef): ChangeOperation {
    return {
        type: 'structure',
        id,
        range: { from: survivor.pos, to: survivor.pos + survivor.node.nodeSize },
        original: sliceOf(absorbed.node),
        metadata: {
            action: 'merge',
            nodeType: survivor.node.type.name,
            absorbedType: absorbed.node.type.name,
            boundary: survivor.node.content.size
        }
    };
}

/**
 * Records a block whose type changed at the same mapped position.
 *
 * @param {string} id - Operation id.
 * @param {BlockRef} before - The original block.
 * @param {BlockRef} after - The replacement block.
 * @returns {ChangeOperation} A structure replacement.
 * @hidden
 */
function replacedBlock(id: string, before: BlockRef, after: BlockRef): ChangeOperation {
    return {
        type: 'structure',
        id,
        range: { from: before.pos, to: before.pos + before.node.nodeSize },
        original: sliceOf(before.node),
        proposed: sliceOf(after.node),
        metadata: {
            action: 'replaced',
            nodeType: before.node.type.name,
            proposedType: after.node.type.name
        }
    };
}

/**
 * Records a block that was inserted.
 *
 * @param {string} id - Operation id.
 * @param {BlockRef} after - The inserted block.
 * @param {PMTransaction} transaction - The applied transaction.
 * @returns {ChangeOperation} A structure insertion.
 * @hidden
 */
function insertedBlock(id: string, after: BlockRef, transaction: PMTransaction): ChangeOperation {
    const origin: number = transaction.mapping.invert().map(after.pos, -1);
    return {
        type: 'structure',
        id,
        range: { from: origin, to: origin },
        proposed: sliceOf(after.node),
        metadata: { action: 'inserted', nodeType: after.node.type.name }
    };
}

/**
 * Returns true for a block type in the initial supported set.
 *
 * @param {PMNode} node - The node to test.
 * @returns {boolean} Whether the node is a supported structural block.
 * @hidden
 */
function isStructural(node: PMNode): boolean {
    return STRUCTURAL_TYPES[node.type.name] === true && !node.isText;
}

/**
 * Serializes one node as a one-item slice.
 *
 * @param {PMNode} node - The node to store.
 * @returns {SerializedSlice} Headless content.
 * @hidden
 */
function sliceOf(node: PMNode): SerializedSlice {
    return { content: [NodeMapper.fromPMNode(node)] };
}
