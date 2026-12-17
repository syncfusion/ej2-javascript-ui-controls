/**
 * change-mapping.ts — maps recorded operations through a later transaction.
 *
 * Positions are not identities. Each later edit moves the recorded ranges to
 * the document version that edit produced. Original and proposed content are
 * left unchanged so a deletion can still be inverted.
 *
 * Association with the current document is lossy when a later deletion removes
 * the recorded range. That operation is marked stale in its metadata. Stale
 * means "do not apply this position blindly"; it is not a conflict report.
 * Conflict reporting belongs to resolution, which is a later phase.
 *
 * @hidden
 */

import { PMStep, PMTransaction, StepMap } from '../../pm/pm-guard';
import {
    AttributeOperation,
    ChangeOperation,
    ChangeRange,
    ChangeSet,
    DeleteOperation,
    InsertOperation,
    MarkOperation,
    ReplaceOperation,
    StructureOperation
} from './models';

/**
 * Bias used when a position sits on a later insertion.
 *
 * A point before the insertion stays before it. A point at or inside the
 * insertion moves after it, so an insertion at the end of a recorded range
 * grows that range.
 */
const MAP_BIAS: number = 1;

/**
 * Maps generic operations through one later transaction.
 *
 * @hidden
 */
export class ChangeMapping {
    /**
     * Returns a new change set whose positions match the document after `transaction`.
     *
     * Selection-only transactions return the same operations. Content payloads
     * are copied by reference; only positions and staleness metadata change.
     * Operations are mapped from the end of the document toward the start so
     * an earlier deletion does not shift a later range twice.
     *
     * @param {ChangeSet} changeSet - Operations recorded against an earlier version.
     * @param {PMTransaction} transaction - A transaction applied after those operations.
     * @returns {ChangeSet} The same operations with positions in the new version.
     * @hidden
     */
    public static mapChangeSet(changeSet: ChangeSet, transaction: PMTransaction): ChangeSet {
        if (!transaction.docChanged || transaction.steps.length === 0) {
            return changeSet;
        }
        const maps: StepMap[] = transaction.steps.map((step: PMStep): StepMap => step.getMap());
        const mapped: ChangeOperation[] = [];
        for (let i: number = changeSet.operations.length - 1; i >= 0; i--) {
            // The index is a bounded loop counter, not caller-controlled input.
            // eslint-disable-next-line security/detect-object-injection
            mapped.push(mapOperation(changeSet.operations[i], maps));
        }
        mapped.reverse();
        return {
            id: changeSet.id,
            baseVersion: changeSet.baseVersion,
            targetVersion: changeSet.targetVersion,
            operations: mapped,
            metadata: changeSet.metadata
        };
    }
}

/**
 * Maps one operation through the step maps of a later transaction.
 *
 * @param {ChangeOperation} operation - The recorded operation.
 * @param {StepMap[]} maps - Step maps, in application order.
 * @returns {ChangeOperation} The operation at the new document version.
 * @hidden
 */
function mapOperation(operation: ChangeOperation, maps: StepMap[]): ChangeOperation {
    if (operation.type === 'attribute') {
        return mapAttribute(operation, maps);
    }
    if (!operation.range) {
        return operation;
    }
    const range: ChangeRange = mapRange(operation.range, maps);
    const stale: boolean = isStale(operation.range, maps, insertionSpan(operation));
    return withRange(operation, range, stale);
}

/**
 * Maps an attribute target. The node type is not changed; the caller must
 * still validate the node at the mapped position before using it.
 *
 * @param {AttributeOperation} operation - The attribute operation.
 * @param {StepMap[]} maps - Step maps, in application order.
 * @returns {AttributeOperation} The operation with a mapped node position.
 * @hidden
 */
function mapAttribute(operation: AttributeOperation, maps: StepMap[]): AttributeOperation {
    const mappedPos: number = mapPoint(operation.nodePos, maps, -1);
    const deleted: boolean = rangeDeleted({ from: operation.nodePos, to: operation.nodePos + 1 }, maps);
    return {
        type: 'attribute',
        id: operation.id,
        nodeType: operation.nodeType,
        nodePos: mappedPos,
        attrs: operation.attrs,
        groupId: operation.groupId,
        metadata: withStale(operation.metadata, deleted)
    };
}

/**
 * Maps a range through every step map.
 *
 * An insertion landing exactly on the start boundary shifts the whole range
 * past the insertion, because inserted text inherits the left neighbour's
 * marks and the left neighbour is outside the range.
 *
 * @param {ChangeRange} range - The range at the previous version.
 * @param {StepMap[]} maps - Step maps, in application order.
 * @returns {ChangeRange} The range at the new version.
 * @hidden
 */
function mapRange(range: ChangeRange, maps: StepMap[]): ChangeRange {
    // An insertion landing exactly on the start boundary sits between the
    // character on the left (outside the range) and the first changed
    // character. Insertions inherit the left neighbour's marks, so the
    // inserted text is not part of the change and the whole range shifts
    // past it: both endpoints map with the forward bias.
    let from: number = range.from;
    let to: number = range.to;
    for (let i: number = 0; i < maps.length; i++) {
        // The index is a bounded loop counter, not caller-controlled input.
        // eslint-disable-next-line security/detect-object-injection
        const map: StepMap = maps[i];
        const insertionAtStart: boolean = map.map(from, 1) !== map.map(from, -1);
        const startBias: number = insertionAtStart ? 1 : -1;
        const mappedFrom: number = map.map(from, startBias);
        const mappedTo: number = from === to
            ? mappedFrom
            : map.map(to, insertionAtStart ? 1 : MAP_BIAS);
        from = mappedFrom;
        to = Math.max(mappedFrom, mappedTo);
    }
    return { from, to };
}

/**
 * Maps one offset through every step map.
 *
 * @param {number} position - The offset at the previous version.
 * @param {StepMap[]} maps - Step maps, in application order.
 * @param {number} bias - Which side of an insertion the offset stays on.
 * @returns {number} The offset at the new version.
 * @hidden
 */
function mapPoint(position: number, maps: StepMap[], bias: number): number {
    let mapped: number = position;
    for (let i: number = 0; i < maps.length; i++) {
        // The index is a bounded loop counter, not caller-controlled input.
        // eslint-disable-next-line security/detect-object-injection
        mapped = maps[i].map(mapped, bias);
    }
    return mapped;
}

/**
 * A recorded range is stale when a later deletion covered it entirely.
 *
 * A deletion inside the range, or an insertion at either edge, is not stale:
 * the mapped range still refers to the surviving content.
 *
 * @param {ChangeRange} before - The range before mapping.
 * @param {StepMap[]} maps - Step maps, in application order.
 * @param {ChangeRange | null} occupied - The range the change occupies after it was applied.
 * @returns {boolean} Whether the recorded range was deleted.
 * @hidden
 */
function isStale(before: ChangeRange, maps: StepMap[], occupied: ChangeRange | null): boolean {
    const target: ChangeRange = occupied && occupied.to > occupied.from ? occupied : before;
    if (target.from === target.to) {
        return pointDeleted(target.from, maps);
    }
    return rangeDeleted(target, maps) || rangeOverlapped(target, maps);
}

/**
 * Range occupied by an insertion after it was applied.
 *
 * An insertion is stored as a collapsed point. That point is also where the
 * proposed text starts in the next document, so deleting the proposed text
 * covers `[from, from + size)`.
 *
 * @param {ChangeOperation} operation - The recorded operation.
 * @returns {ChangeRange | null} The occupied range, or null when it has no width.
 * @hidden
 */
function insertionSpan(operation: ChangeOperation): ChangeRange | null {
    if (operation.type !== 'insert' || operation.range.from !== operation.range.to) {
        return null;
    }
    const size: number = textSize(operation.proposed.content);
    if (size <= 0) {
        return null;
    }
    return { from: operation.range.from, to: operation.range.from + size };
}

/**
 * Counts characters in a serialized slice.
 *
 * @param {Array} content - Serialized nodes.
 * @returns {number} Character count.
 * @hidden
 */
function textSize(content: { text?: string; children?: { text?: string; children?: unknown[] }[] }[]): number {
    let size: number = 0;
    for (let i: number = 0; i < content.length; i++) {
        // The index is a bounded loop counter, not caller-controlled input.
        // eslint-disable-next-line security/detect-object-injection
        const node: { text?: string; children?: { text?: string; children?: unknown[] }[] } = content[i];
        if (typeof node.text === 'string') {
            size += node.text.length;
            continue;
        }
        if (node.children) {
            size += textSize(node.children);
        }
    }
    return size;
}

/**
 * Returns true when a point sits strictly inside a later deletion.
 *
 * An insertion recorded as a point has no width. Mapping that point lands on
 * the deletion boundary, which would otherwise look like a surviving position.
 *
 * @param {number} position - The point at the version of the first map.
 * @param {StepMap[]} maps - Step maps, in application order.
 * @returns {boolean} Whether the point was deleted.
 * @hidden
 */
function pointDeleted(position: number, maps: StepMap[]): boolean {
    let point: number = position;
    for (let i: number = 0; i < maps.length; i++) {
        // The index is a bounded loop counter, not caller-controlled input.
        // eslint-disable-next-line security/detect-object-injection
        const map: StepMap = maps[i];
        let deleted: boolean = false;
        map.forEach((oldStart: number, oldEnd: number): void => {
            if (point > oldStart && point < oldEnd) {
                deleted = true;
            }
        });
        if (deleted) {
            return true;
        }
        point = map.map(point, -1);
    }
    return false;
}

/**
 * Returns true when a later deletion overlaps the range without covering it.
 *
 * The mapped range then no longer matches the content the operation recorded,
 * so the position must not be applied blindly.
 *
 * @param {ChangeRange} range - The range at the version of the first map.
 * @param {StepMap[]} maps - Step maps, in application order.
 * @returns {boolean} Whether a deletion overlaps the range.
 * @hidden
 */
function rangeOverlapped(range: ChangeRange, maps: StepMap[]): boolean {
    let from: number = range.from;
    let to: number = range.to;
    for (let i: number = 0; i < maps.length; i++) {
        // The index is a bounded loop counter, not caller-controlled input.
        // eslint-disable-next-line security/detect-object-injection
        const map: StepMap = maps[i];
        const mappedFrom: number = map.map(from, -1);
        const mappedTo: number = map.map(to, 1);
        let overlapped: boolean = false;
        map.forEach((oldStart: number, oldEnd: number, newStart: number, newEnd: number): void => {
            const shortened: boolean = (newEnd - newStart) < (oldEnd - oldStart);
            if (!shortened || oldEnd <= oldStart) {
                return;
            }
            const touches: boolean = oldEnd > from && oldStart < to;
            const coversOld: boolean = oldStart <= from && oldEnd >= to;
            const coversMapped: boolean = newStart <= mappedFrom && newEnd >= mappedTo && mappedTo > mappedFrom;
            if (touches && !coversOld && !coversMapped) {
                overlapped = true;
            }
        });
        if (overlapped) {
            return true;
        }
        from = mappedFrom;
        to = mappedTo;
    }
    return false;
}

/**
 * Returns true when some step deletes the whole range.
 *
 * @param {ChangeRange} range - The range at the version of the first map.
 * @param {StepMap[]} maps - Step maps, in application order.
 * @returns {boolean} Whether the range is fully deleted.
 * @hidden
 */
function rangeDeleted(range: ChangeRange, maps: StepMap[]): boolean {
    let from: number = range.from;
    let to: number = range.to;
    for (let i: number = 0; i < maps.length; i++) {
        // The index is a bounded loop counter, not caller-controlled input.
        // eslint-disable-next-line security/detect-object-injection
        const map: StepMap = maps[i];
        const covered: boolean = deletionCovers(map, from, to);
        const start: number = map.map(from, -1);
        const end: number = map.map(to, 1);
        if (covered || (end <= start && to > from)) {
            return true;
        }
        from = start;
        to = end;
    }
    return false;
}

/**
 * Returns true when a deletion span covers the whole range.
 *
 * A step that keeps the parent token reports a replacement, not a pure
 * deletion. Coverage is decided from the old span, not from the new length.
 *
 * @param {StepMap} map - One later step map.
 * @param {number} from - Range start at this map's version.
 * @param {number} to - Range end at this map's version.
 * @returns {boolean} Whether a deletion covers the range.
 * @hidden
 */
function deletionCovers(map: StepMap, from: number, to: number): boolean {
    let covered: boolean = false;
    map.forEach((oldStart: number, oldEnd: number): void => {
        // A parent-preserving replace still deletes the range when the old span
        // covers it. Coverage is decided from the old span, not from new length.
        if (oldEnd > oldStart && oldStart <= from && oldEnd >= to) {
            covered = true;
        }
    });
    return covered;
}

/**
 * Copies an operation with a new range and optional staleness flag.
 *
 * @param {ChangeOperation} operation - The source operation.
 * @param {ChangeRange} range - The mapped range.
 * @param {boolean} stale - Whether the original range was deleted.
 * @returns {ChangeOperation} The mapped operation.
 * @hidden
 */
function withRange(operation: ChangeOperation, range: ChangeRange, stale: boolean): ChangeOperation {
    const metadata: Record<string, unknown> | undefined = withStale(operation.metadata, stale);
    if (operation.type === 'insert') {
        const mapped: InsertOperation = {
            type: 'insert',
            id: operation.id,
            range,
            proposed: operation.proposed
        };
        return finish(mapped, operation.groupId, metadata);
    }
    if (operation.type === 'delete') {
        const mapped: DeleteOperation = {
            type: 'delete',
            id: operation.id,
            range,
            original: operation.original
        };
        return finish(mapped, operation.groupId, metadata);
    }
    if (operation.type === 'replace') {
        const mapped: ReplaceOperation = {
            type: 'replace',
            id: operation.id,
            range,
            original: operation.original,
            proposed: operation.proposed
        };
        return finish(mapped, operation.groupId, metadata);
    }
    if (operation.type === 'mark') {
        const mapped: MarkOperation = {
            type: 'mark',
            id: operation.id,
            range,
            markType: operation.markType,
            action: operation.action,
            originalAttrs: operation.originalAttrs,
            proposedAttrs: operation.proposedAttrs
        };
        return finish(mapped, operation.groupId, metadata);
    }
    if (operation.type !== 'structure') {
        return operation;
    }
    const mapped: StructureOperation = {
        type: 'structure',
        id: operation.id,
        range,
        original: operation.original,
        proposed: operation.proposed
    };
    return finish(mapped, operation.groupId, metadata);
}

/**
 * Adds the shared optional fields without writing undefined properties.
 *
 * @param {ChangeOperation} operation - The mapped operation.
 * @param {string | undefined} groupId - The original group, when present.
 * @param {Object} metadata - The mapped metadata.
 * @returns {ChangeOperation} The operation with optional fields restored.
 * @hidden
 */
function finish(
    operation: ChangeOperation,
    groupId: string | undefined,
    metadata: Record<string, unknown> | undefined
): ChangeOperation {
    if (groupId !== undefined) {
        operation.groupId = groupId;
    }
    if (metadata !== undefined) {
        operation.metadata = metadata;
    }
    return operation;
}

/**
 * Returns metadata with `stale` set, or the original metadata when not stale.
 *
 * @param {Object} metadata - Existing metadata.
 * @param {boolean} stale - Whether the mapped target was deleted.
 * @returns {Object} Metadata to store.
 * @hidden
 */
function withStale(
    metadata: Record<string, unknown> | undefined,
    stale: boolean
): Record<string, unknown> | undefined {
    if (!stale) {
        return metadata;
    }
    return Object.assign({}, metadata, { stale: true });
}
