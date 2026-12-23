/**
 * Resolution: accept and reject of tracked changes.
 *
 * Resolving a text change never removes content directly. It writes a
 * resolution marker (`action|lamport|clientId`) on the change's marks. Each
 * client then derives the winner of every marked change from the merged
 * document: the largest lamport value wins and the smallest client id breaks a
 * tie. Only then is content removed. Two reviewers who accept and reject the
 * same replacement at once therefore end in exactly one alternative; neither
 * half is lost. Node-level changes (attributes, blocks, node type) resolve
 * directly because they carry no mark to hold a marker.
 *
 * @hidden
 */

import { PMMark, PMNode, PMTransaction, canJoin } from '../../../pm/pm-guard';
import { TrackedChange, TrackedSpan, scanChanges } from '../scan/scan';
import {
    ResolutionMarker, TRACKED_ATTR_PREFIX, TRACKED_BLOCK, TRACKED_DELETION, TRACKED_FORMAT, TRACKED_INSERTION,
    TRACKED_NODE_TYPE, TrackedAttrInfo, TrackedNodeTypeInfo, isTrackingMark, readJson, readNodeInfo, readResolution,
    trackedAttrKeys, writeResolution
} from '../marks/marks';
import { TrackRuntime } from '../runtime/runtime';

/**
 * What a resolution pass changed.
 *
 * @hidden
 */
export interface ResolutionOutcome {
    /** Change ids whose content was resolved. */
    resolved: string[];
    /** Inner change ids removed together with a rejected outer change. */
    dropped: string[];
    /** Reasons a requested change was refused. */
    conflicts: { changeId: string; reason: string }[];
}

function largestLamport(changes: TrackedChange[]): number {
    let largest: number = 0;
    changes.forEach((change: TrackedChange): void => {
        change.markers.forEach((marker: ResolutionMarker): void => {
            largest = Math.max(largest, marker.lamport);
        });
    });
    return largest;
}

function winner(markers: ResolutionMarker[]): ResolutionMarker {
    return markers.slice().sort((a: ResolutionMarker, b: ResolutionMarker): number => {
        return b.lamport - a.lamport || (a.clientId < b.clientId ? -1 : a.clientId > b.clientId ? 1 : 0);
    })[0];
}

function forEachMark(
    doc: PMNode, change: TrackedChange, fn: (mark: PMMark, from: number, to: number) => void
): void {
    change.spans.forEach((span: TrackedSpan): void => {
        doc.nodesBetween(span.from, span.to, (node: PMNode, pos: number): boolean => {
            if (node.isText || (node.isInline && node.isAtom)) {
                node.marks.forEach((mark: PMMark): void => {
                    if (change.changeIds.indexOf(mark.attrs['changeId']) !== -1 && isTrackingMark(mark.type.name)) {
                        fn(mark, Math.max(pos, span.from), Math.min(pos + node.nodeSize, span.to));
                    }
                });
            }
            return true;
        });
    });
}

function removeChangeMarks(tr: PMTransaction, change: TrackedChange, types: string[]): void {
    const found: { mark: PMMark; from: number; to: number }[] = [];
    forEachMark(tr.doc, change, (mark: PMMark, from: number, to: number): void => {
        if (types.indexOf(mark.type.name) !== -1) {
            found.push({ mark, from, to });
        }
    });
    found.forEach((entry: { mark: PMMark; from: number; to: number }): void => {
        tr.removeMark(entry.from, entry.to, entry.mark);
    });
}

function removeBlocks(tr: PMTransaction, positions: number[]): void {
    positions.slice().sort((a: number, b: number): number => b - a).forEach((pos: number): void => {
        const node: PMNode | null = tr.doc.nodeAt(pos);
        if (node) {
            tr.delete(pos, pos + node.nodeSize);
        }
    });
}

function clearBlockAttr(tr: PMTransaction, positions: number[]): void {
    positions.forEach((pos: number): void => {
        tr.setNodeAttribute(pos, TRACKED_BLOCK, null);
    });
}

function blockKind(doc: PMNode, change: TrackedChange): string {
    const first: number | undefined = (change.blockPositions || [])[0];
    const node: PMNode | null = first === undefined ? null : doc.nodeAt(first);
    const info: { kind?: string } | undefined = node ? readNodeInfo<{ kind?: string }>(node, TRACKED_BLOCK) : undefined;
    return info && info.kind ? info.kind : '';
}

/**
 * Applies one resolved text change to the transaction.
 *
 * @param {PMTransaction} tr - The transaction to edit.
 * @param {TrackedChange} change - The change, scanned from `tr.doc`.
 * @param {'accept' | 'reject'} action - The winning action.
 * @returns {void}
 * @hidden
 */
function applyText(tr: PMTransaction, change: TrackedChange, action: 'accept' | 'reject'): void {
    const since: number = tr.steps.length;
    const blocks: number[] = change.blockPositions || [];
    const kind: string = blockKind(tr.doc, change);
    if (change.kind === 'format') {
        if (action === 'reject') {
            undoFormat(tr, change);
        }
        removeChangeMarks(tr, change, [TRACKED_FORMAT]);
        return;
    }
    const removeInsertion: boolean = action === 'reject';
    const removeDeletion: boolean = action === 'accept';
    if (kind === 'merge' || kind === 'split') {
        if (change.kind === 'delete') {
            applyTextOnly(tr, change, removeDeletion);
        }
        applyBoundaries(tr, blocks, kind, action, since);
        return;
    }
    if (blocks.length > 0 && ((kind === 'insert' && removeInsertion) || (kind === 'delete' && removeDeletion))) {
        removeBlocks(tr, blocks);
        return;
    }
    if (change.kind === 'insert' || change.kind === 'replace') {
        if (removeInsertion) {
            deleteMarkedOf(tr, change, TRACKED_INSERTION, change.kind === 'replace' ? change.changeIds[1] : change.changeIds[0]);
        } else {
            removeChangeMarks(tr, { ...change, changeIds: [change.changeIds[change.changeIds.length - 1]] }, [TRACKED_INSERTION]);
        }
    }
    if (change.kind === 'delete' || change.kind === 'replace') {
        const deletionId: string = change.changeIds[0];
        if (removeDeletion) {
            deleteMarkedOf(tr, change, TRACKED_DELETION, deletionId);
        } else {
            removeChangeMarks(tr, { ...change, changeIds: [deletionId] }, [TRACKED_DELETION]);
        }
    }
    if (blocks.length > 0) {
        clearBlockAttr(tr, blocks.map((pos: number): number => tr.mapping.slice(since).map(pos)));
    }
}

function applyTextOnly(tr: PMTransaction, change: TrackedChange, removeDeletion: boolean): void {
    if (removeDeletion) {
        deleteMarkedOf(tr, change, TRACKED_DELETION, change.changeIds[0]);
    } else {
        removeChangeMarks(tr, { ...change, changeIds: [change.changeIds[0]] }, [TRACKED_DELETION]);
    }
}

// Resolves the block boundaries that belong to a text change, from the last one backwards so earlier
// positions stay valid. A `merge` boundary joins on accept; a `split` boundary joins on reject.
function applyBoundaries(
    tr: PMTransaction, positions: number[], kind: string, action: 'accept' | 'reject', since: number
): void {
    const join: boolean = (kind === 'split') === (action === 'reject');
    positions.slice().sort((a: number, b: number): number => b - a).forEach((basePos: number): void => {
        const pos: number = tr.mapping.slice(since).map(basePos);
        const node: PMNode | null = tr.doc.nodeAt(pos);
        if (!node) {
            return;
        }
        const info: { depth?: number } | undefined = readNodeInfo<{ depth?: number }>(node, TRACKED_BLOCK);
        tr.setNodeAttribute(pos, TRACKED_BLOCK, null);
        if (join && canJoin(tr.doc, pos)) {
            tr.join(pos, (info && info.depth) || 1);
        }
    });
}

function deleteMarkedOf(tr: PMTransaction, change: TrackedChange, type: string, changeId: string): void {
    const ranges: { from: number; to: number }[] = [];
    forEachMark(tr.doc, { ...change, changeIds: [changeId] }, (mark: PMMark, from: number, to: number): void => {
        if (mark.type.name === type) {
            ranges.push({ from, to });
        }
    });
    merge(ranges).sort((a: { from: number }, b: { from: number }): number => b.from - a.from).forEach(
        (range: { from: number; to: number }): void => {
            tr.delete(range.from, range.to);
        }
    );
}

function merge(ranges: { from: number; to: number }[]): { from: number; to: number }[] {
    const sorted: { from: number; to: number }[] = ranges.slice().sort(
        (a: { from: number }, b: { from: number }): number => a.from - b.from
    );
    const out: { from: number; to: number }[] = [];
    sorted.forEach((range: { from: number; to: number }): void => {
        const last: { from: number; to: number } | undefined = out[out.length - 1];
        if (last && range.from <= last.to) {
            last.to = Math.max(last.to, range.to);
        } else {
            out.push({ ...range });
        }
    });
    return out;
}

function undoFormat(tr: PMTransaction, change: TrackedChange): void {
    const type: string = change.markType || '';
    const markType: PMMark['type'] | undefined = tr.doc.type.schema.marks[`${type}`];
    if (!markType) {
        return;
    }
    const ranges: { from: number; to: number }[] = [];
    forEachMark(tr.doc, change, (mark: PMMark, from: number, to: number): void => {
        if (mark.type.name === TRACKED_FORMAT) {
            ranges.push({ from, to });
        }
    });
    merge(ranges).forEach((range: { from: number; to: number }): void => {
        tr.removeMark(range.from, range.to, markType);
        if (change.action === 'removed') {
            tr.addMark(range.from, range.to, markType.create(change.originalAttrs || {}));
        }
    });
}

/**
 * Resolves the node-level changes (attributes, node type, standalone blocks) of one change.
 *
 * @param {PMTransaction} tr - The transaction to edit.
 * @param {TrackedChange} change - The change.
 * @param {'accept' | 'reject'} action - What the reviewer chose.
 * @param {number} basePos - Position of the node when the change was scanned.
 * @returns {boolean} False when the content no longer fits the original type.
 * @hidden
 */
function applyOneNode(tr: PMTransaction, change: TrackedChange, action: 'accept' | 'reject', basePos: number): boolean {
    const pos: number = tr.mapping.map(basePos);
    const node: PMNode | null = tr.doc.nodeAt(pos);
    if (!node) {
        return false;
    }
    if (change.kind === 'block') {
        return applyBlockBoundary(tr, change, action, pos, node);
    }
    if (change.kind === 'nodeType') {
        const info: TrackedNodeTypeInfo | undefined = readNodeInfo<TrackedNodeTypeInfo>(node, TRACKED_NODE_TYPE);
        if (!info) {
            return false;
        }
        if (action === 'reject') {
            const type: PMNode['type'] | undefined = node.type.schema.nodes[info.original.type];
            if (!type || !type.validContent(node.content)) {
                return false;
            }
            tr.setNodeMarkup(pos, type, { ...info.original.attrs, [TRACKED_NODE_TYPE]: null }, node.marks);
        } else {
            tr.setNodeAttribute(pos, TRACKED_NODE_TYPE, null);
        }
        return true;
    }
    trackedAttrKeys(node).forEach((key: string): void => {
        const info: TrackedAttrInfo | undefined = readJson<TrackedAttrInfo>(node.attrs[`${key}`]);
        if (!info || info.changeId !== change.id) {
            return;
        }
        if (action === 'reject') {
            tr.setNodeAttribute(pos, key.substring(TRACKED_ATTR_PREFIX.length), info.original);
        }
        tr.setNodeAttribute(pos, key, null);
    });
    return true;
}

// Resolves a block boundary the user added (`split`) or removed (`merge`), or a whole block.
// A `split` leaves two blocks: accept keeps them, reject joins them. A `merge` leaves two blocks too,
// with the boundary marked as removed: accept joins them, reject keeps them.
function applyBlockBoundary(
    tr: PMTransaction, change: TrackedChange, action: 'accept' | 'reject', pos: number, node: PMNode
): boolean {
    const kind: string | undefined = change.action;
    if (kind === 'split' || kind === 'merge') {
        const join: boolean = (kind === 'split') === (action === 'reject');
        tr.setNodeAttribute(pos, TRACKED_BLOCK, null);
        if (join) {
            const joinAt: number = tr.mapping.map(pos);
            if (!canJoin(tr.doc, joinAt)) {
                return false;
            }
            tr.join(joinAt, change.blockDepth || 1);
        }
        return true;
    }
    if ((action === 'accept') === (kind === 'delete')) {
        tr.delete(pos, pos + node.nodeSize);
    } else {
        tr.setNodeAttribute(pos, TRACKED_BLOCK, null);
    }
    return true;
}

function applyNode(tr: PMTransaction, change: TrackedChange, action: 'accept' | 'reject'): boolean {
    const positions: number[] = change.nodePositions && change.nodePositions.length > 0
        ? change.nodePositions : [change.nodePos as number];
    let done: boolean = true;
    positions.slice().sort((a: number, b: number): number => b - a).forEach((basePos: number): void => {
        done = applyOneNode(tr, change, action, basePos) && done;
    });
    return done;
}

/**
 * Writes a resolution marker on every mark of the requested changes, and applies node-level changes at once.
 *
 * @param {PMTransaction} tr - The transaction to edit.
 * @param {string[] | 'all'} ids - Change ids to resolve, or `'all'`.
 * @param {'accept' | 'reject'} action - What the reviewer chose.
 * @param {TrackRuntime} runtime - Tracking runtime of the editor.
 * @returns {ResolutionOutcome} The ids that were resolved and the ones that could not be.
 * @hidden
 */
export function requestResolution(
    tr: PMTransaction, ids: string[] | 'all', action: 'accept' | 'reject', runtime: TrackRuntime
): ResolutionOutcome {
    const outcome: ResolutionOutcome = { resolved: [], dropped: [], conflicts: [] };
    const changes: TrackedChange[] = scanChanges(tr.doc);
    const wanted: TrackedChange[] = ids === 'all' ? changes : [];
    if (ids !== 'all') {
        ids.forEach((id: string): void => {
            const found: TrackedChange | undefined = changes.filter(
                (c: TrackedChange): boolean => c.id === id || c.changeIds.indexOf(id) !== -1 || c.groupId === id
            )[0];
            if (found) {
                wanted.push(found);
            } else {
                outcome.conflicts.push({ changeId: id, reason: 'The change is no longer in the document.' });
            }
        });
    }
    const lamport: number = largestLamport(changes) + 1;
    const marker: string = writeResolution({ action, lamport, clientId: runtime.clientId });
    const nodeLevel: TrackedChange[] = [];
    wanted.forEach((change: TrackedChange): void => {
        if (change.kind === 'attribute' || change.kind === 'nodeType' || (change.kind === 'block' && change.spans.length === 1 && !change.blockPositions)) {
            nodeLevel.push(change);
            return;
        }
        const incomplete: boolean = !!change.groupId && change.kind !== 'replace';
        if (incomplete) {
            outcome.conflicts.push({ changeId: change.id, reason: 'One span of the replacement is missing.' });
            return;
        }
        const targets: { mark: PMMark; from: number; to: number }[] = [];
        forEachMark(tr.doc, change, (mark: PMMark, from: number, to: number): void => {
            targets.push({ mark, from, to });
        });
        targets.forEach((target: { mark: PMMark; from: number; to: number }): void => {
            tr.removeMark(target.from, target.to, target.mark);
            tr.addMark(target.from, target.to, target.mark.type.create({ ...target.mark.attrs, resolution: marker }));
        });
        if (targets.length === 0 && (change.blockPositions || []).length > 0) {
            nodeLevel.push(change);
            return;
        }
        outcome.resolved.push(change.id);
    });
    nodeLevel.sort((a: TrackedChange, b: TrackedChange): number => (b.nodePos || 0) - (a.nodePos || 0)).forEach(
        (change: TrackedChange): void => {
            if (applyNode(tr, change, action)) {
                outcome.resolved.push(change.id);
            } else {
                outcome.conflicts.push({ changeId: change.id, reason: 'The content does not fit the original node type.' });
            }
        }
    );
    return outcome;
}

/**
 * Applies the winning action of every change that carries a resolution marker.
 *
 * Outer changes go first (the one whose span holds the other), so an inner
 * marker whose text was removed by an outer reject has nothing left to act on.
 *
 * @param {PMTransaction} tr - The transaction to edit.
 * @returns {ResolutionOutcome} What was resolved and dropped.
 * @hidden
 */
export function applyResolutions(tr: PMTransaction): ResolutionOutcome {
    const outcome: ResolutionOutcome = { resolved: [], dropped: [], conflicts: [] };
    for (let guard: number = 0; guard < 10000; guard++) {
        const changes: TrackedChange[] = scanChanges(tr.doc);
        const resolving: TrackedChange[] = changes.filter((c: TrackedChange): boolean => c.resolving && c.markers.length > 0);
        if (resolving.length === 0) {
            break;
        }
        resolving.sort((a: TrackedChange, b: TrackedChange): number => {
            return (b.to - b.from) - (a.to - a.from) || a.from - b.from;
        });
        const change: TrackedChange = resolving[0];
        const decided: ResolutionMarker = winner(change.markers);
        if (decided.action === 'reject') {
            const removed: TrackedSpan = { from: change.from, to: change.to };
            changes.forEach((other: TrackedChange): void => {
                const inside: boolean = other !== change && other.from >= removed.from && other.to <= removed.to
                    && other.author !== change.author && (change.kind === 'insert' || change.kind === 'replace');
                if (inside && other.changeIds.every((id: string): boolean => change.changeIds.indexOf(id) === -1)) {
                    outcome.dropped.push(other.id);
                }
            });
        }
        const before: number = tr.steps.length;
        applyText(tr, change, decided.action);
        outcome.resolved.push(change.id);
        if (tr.steps.length === before) {
            // Nothing changed (its marks are gone); strip any marker left so the loop ends.
            removeStaleMarkers(tr, change);
        }
    }
    return outcome;
}

function removeStaleMarkers(tr: PMTransaction, change: TrackedChange): void {
    forEachMark(tr.doc, change, (mark: PMMark, from: number, to: number): void => {
        if (readResolution(mark)) {
            tr.removeMark(from, to, mark);
            tr.addMark(from, to, mark.type.create({ ...mark.attrs, resolution: '' }));
        }
    });
}
