/**
 * Capture: turns the edit a user just made into tracking marks and attributes.
 *
 * It runs inside ProseMirror's `appendTransaction`, so the marks land in the
 * same editor update as the edit and travel with it as one document change.
 * Text that a user physically deleted is put back as struck text.
 *
 * @hidden
 */

import {
    AddMarkStep, AttrStep, Mapping, PMChange, PMChangeSet, PMEditorState, PMFragment, PMMark, PMMarkType, PMNode,
    PMSlice, PMStep, PMTransaction, RemoveMarkStep, ReplaceAroundStep, StepMap, TextSelection
} from '../../../pm/pm-guard';
import { newChangeId, TrackRuntime } from '../runtime/runtime';
import {
    TRACKED_ATTR_PREFIX, TRACKED_BLOCK, TRACKED_DELETION, TRACKED_FORMAT, TRACKED_INSERTION, TRACKED_NODE_TYPE,
    TrackStamp, TrackedAttrInfo, TrackedBlockInfo, TrackedNodeTypeInfo, createContentMark, isTrackingMark,
    marksOf, readJson, readNodeInfo
} from '../marks/marks';

/**
 * What a capture pass found.
 *
 * @hidden
 */
export interface CaptureResult {
    transaction: PMTransaction | null;
    unsupported: string[];
    changeIds: string[];
}

interface AttrEdit {
    pos: number;
    before: PMNode;
    after: PMNode;
    nodeTypeChange: boolean;
}

interface FormatEdit {
    from: number;
    to: number;
    mark: PMMark;
    added: boolean;
}

const IGNORED_ATTRIBUTES: string[] = ['commentThreads'];

function sameJson(a: unknown, b: unknown): boolean {
    return JSON.stringify(a) === JSON.stringify(b);
}

function isTrackingAttr(name: string): boolean {
    return name === TRACKED_BLOCK || name === TRACKED_NODE_TYPE || name.indexOf(TRACKED_ATTR_PREFIX) === 0;
}

function mapFragment(fragment: PMFragment, fn: (node: PMNode) => PMNode | null): PMFragment {
    const nodes: PMNode[] = [];
    fragment.forEach((child: PMNode): void => {
        const mapped: PMNode | null = fn(child);
        if (mapped) {
            nodes.push(mapped);
        }
    });
    return PMFragment.fromArray(nodes);
}

function wholeDocReplace(transactions: readonly PMTransaction[], oldState: PMEditorState): boolean {
    return transactions.some((tr: PMTransaction): boolean => {
        return tr.steps.some((step: PMStep): boolean => {
            const json: { stepType?: string; from?: number; to?: number } =
                step.toJSON() as { stepType?: string; from?: number; to?: number };
            return json.stepType === 'replace' && json.from === 0 && json.to === oldState.doc.content.size
                && oldState.doc.content.size > 0;
        });
    });
}

/**
 * Builds the transaction that adds tracking data for a user edit.
 *
 * @param {PMTransaction[]} transactions - Transactions of this update.
 * @param {PMEditorState} oldState - State before them.
 * @param {PMEditorState} newState - State after them.
 * @param {TrackRuntime} runtime - Tracking runtime.
 * @returns {CaptureResult} The transaction to append, plus unsupported edit kinds.
 * @hidden
 */
export function captureEdit(
    transactions: readonly PMTransaction[],
    oldState: PMEditorState,
    newState: PMEditorState,
    runtime: TrackRuntime
): CaptureResult {
    const result: CaptureResult = { transaction: null, unsupported: [], changeIds: [] };
    if (wholeDocReplace(transactions, oldState)) {
        return result;
    }
    const author: string = runtime.author || 'unknown';
    const capturedAt: number = Math.max(Date.now(), runtime.enabledAt + 1);
    const maps: StepMap[] = [];
    const attrEdits: AttrEdit[] = [];
    const formatEdits: FormatEdit[] = [];
    const steps: { map: StepMap; step: PMStep; before: PMNode; after: PMNode; tr: PMTransaction }[] = [];
    transactions.forEach((tr: PMTransaction): void => {
        tr.steps.forEach((step: PMStep, i: number): void => {
            steps.push({
                map: step.getMap(), step, before: tr.docs[`${i}`],
                after: i + 1 < tr.docs.length ? tr.docs[i + 1] : tr.doc, tr
            });
        });
    });
    steps.forEach((entry: { map: StepMap; step: PMStep; before: PMNode; after: PMNode }, index: number): void => {
        const later: Mapping = new Mapping(steps.slice(index + 1).map((s: { map: StepMap }): StepMap => s.map));
        let map: StepMap = entry.map;
        const step: PMStep = entry.step;
        if (step instanceof AttrStep) {
            const before: PMNode | null = entry.before.nodeAt(step.pos);
            const after: PMNode | null = entry.after.nodeAt(step.pos);
            if (before && after) {
                attrEdits.push({ pos: later.map(step.pos), before, after, nodeTypeChange: false });
            }
        } else if (step instanceof ReplaceAroundStep && isMarkupStep(step)) {
            const before: PMNode | null = entry.before.nodeAt(step.from);
            const after: PMNode | null = entry.after.nodeAt(step.from);
            if (before && after) {
                attrEdits.push({
                    pos: later.map(step.from), before, after, nodeTypeChange: before.type !== after.type
                });
                map = StepMap.empty;
            }
        } else if (step instanceof AddMarkStep || step instanceof RemoveMarkStep) {
            const mark: PMMark = step.mark;
            if (!isTrackingMark(mark.type.name) && runtime.ignoredMarks.indexOf(mark.type.name) === -1) {
                formatEdits.push({
                    from: later.map(step.from, 1), to: later.map(step.to, -1), mark, added: step instanceof AddMarkStep
                });
            }
        }
        maps.push(map);
    });
    const tr: PMTransaction = newState.tr;
    tr.setMeta('trackingApplied', true);
    tr.setMeta('addToHistory', true);
    const stamp: () => TrackStamp = (): TrackStamp => ({ changeId: newChangeId(runtime), author, capturedAt });

    const changes: readonly PMChange[] = (steps.length > 0
        ? PMChangeSet.create(oldState.doc).addSteps(newState.doc, maps, null).changes
        : []) as readonly PMChange[];
    let selectionTarget: number | undefined;
    for (let i: number = changes.length - 1; i >= 0; i--) {
        const change: PMChange = changes[`${i}`];
        const caret: number | undefined = captureChange(change, oldState, newState, tr, runtime, stamp, result);
        if (caret !== undefined && selectionTarget === undefined) {
            selectionTarget = caret;
        }
    }
    // One user action is one change: every node and range it touched shares one stamp.
    const attrStamp: TrackStamp = stamp();
    const attrUsed: { value: boolean } = { value: false };
    attrEdits.forEach((edit: AttrEdit): void => {
        captureAttributes(edit, tr, runtime, attrStamp, attrUsed, stamp, result);
    });
    if (attrUsed.value) {
        result.changeIds.push(attrStamp.changeId);
    }
    const formatStamp: TrackStamp = stamp();
    const formatUsed: { value: boolean } = { value: false };
    formatEdits.forEach((edit: FormatEdit): void => {
        captureFormat(edit, tr, formatStamp, formatUsed);
    });
    if (formatUsed.value) {
        result.changeIds.push(formatStamp.changeId);
    }
    if (selectionTarget !== undefined && tr.docChanged) {
        tr.setSelection(TextSelection.create(tr.doc, Math.min(selectionTarget, tr.doc.content.size)));
    }
    result.transaction = tr.steps.length > 0 ? tr : null;
    return result;
}

function isMarkupStep(step: ReplaceAroundStep): boolean {
    const json: { gapFrom: number; gapTo: number; from: number; to: number; insert: number; structure?: boolean } =
        step.toJSON() as never;
    return json.gapFrom === json.from + 1 && json.gapTo === json.to - 1 && json.insert === 1
        && step.slice.size === 2 && step.slice.openStart === 0 && step.slice.openEnd === 0;
}

function inlineParent(doc: PMNode, from: number, to: number): boolean {
    const $from: ReturnType<PMNode['resolve']> = doc.resolve(from);
    return $from.parent.inlineContent && $from.sameParent(doc.resolve(to));
}

function closedBlocks(slice: PMSlice): boolean {
    return slice.openStart === 0 && slice.openEnd === 0 && slice.content.childCount > 0
        && !slice.content.firstChild.isInline;
}

function captureChange(
    change: PMChange,
    oldState: PMEditorState,
    newState: PMEditorState,
    tr: PMTransaction,
    runtime: TrackRuntime,
    stamp: () => TrackStamp,
    result: CaptureResult
): number | undefined {
    const author: string = runtime.author || 'unknown';
    const deleted: boolean = change.toA > change.fromA;
    const inserted: boolean = change.toB > change.fromB;
    const oldDoc: PMNode = oldState.doc;
    const newDoc: PMNode = newState.doc;
    const schema: PMNode['type']['schema'] = newDoc.type.schema;
    const insertSlice: PMSlice | undefined = inserted ? newDoc.slice(change.fromB, change.toB) : undefined;
    const deleteSlice: PMSlice | undefined = deleted ? oldDoc.slice(change.fromA, change.toA) : undefined;
    const inlineInsert: boolean = !inserted || inlineParent(newDoc, change.fromB, change.toB);
    const inlineDelete: boolean = !deleted || inlineParent(oldDoc, change.fromA, change.toA);
    const blockInsert: boolean = !!insertSlice && closedBlocks(insertSlice);
    const blockDelete: boolean = !!deleteSlice && closedBlocks(deleteSlice);
    if (inserted && !deleted && !inlineInsert && !blockInsert && insertSlice && isBoundary(insertSlice)) {
        markBoundary(tr, change.toB, insertSlice.openStart, 'split', stamp(), result);
        return undefined;
    }
    if (deleted && !inserted && !inlineDelete && !blockDelete && deleteSlice) {
        if (isBoundary(deleteSlice)) {
            return restoreBoundary(change, deleteSlice, tr, stamp(), result);
        }
        if (isCrossBlockText(deleteSlice)) {
            return restoreCrossBlock(change, deleteSlice, oldState, tr, stamp(), author, result);
        }
    }
    if ((inserted && !inlineInsert && !blockInsert) || (deleted && !inlineDelete && !blockDelete)) {
        result.unsupported.push(inserted && deleted ? 'structure' : deleted ? 'merge' : 'split');
        return undefined;
    }
    // A replacement pairs its insertion and deletion through a group id. When
    // everything replaced is the author's own pending insertion (for example a
    // typed `@query` replaced by a mention), nothing is struck: the deletion half
    // does not exist, so the insertion must not wait for a partner.
    const pairs: boolean = deleted && inserted && (blockDelete || strikesSomething(deleteSlice as PMSlice, author));
    const groupId: string = pairs ? 'grp-' + stamp().changeId : '';
    let caret: number | undefined;
    // Descending order inside one change: mark the insertion first, so the
    // restored deletion that goes in front of it does not move its range.
    if (inserted) {
        if (blockInsert) {
            markInsertedBlocks(tr, change.fromB, change.toB, stamp(), result);
        } else {
            markInsertedInline(tr, change, stamp, groupId, author, runtime, result);
        }
    }
    if (deleted) {
        const deletionStamp: TrackStamp = stamp();
        const fragment: PMFragment | null = blockDelete
            ? restoreBlocks(deleteSlice as PMSlice, deletionStamp, schema)
            : restoreInline(deleteSlice as PMSlice, deletionStamp, groupId, author, tr, change.fromB);
        if (fragment && fragment.size > 0) {
            tr.insert(change.fromB, fragment);
            result.changeIds.push(deletionStamp.changeId);
            if (!inserted) {
                const backward: boolean = oldState.selection.empty && oldState.selection.from === change.toA;
                caret = backward ? change.fromB : change.fromB + fragment.size;
            }
        }
    }
    return caret;
}

// A slice that is only a block boundary: two empty nodes, open on both sides.
// Enter inserts one, Backspace at a block start (or Delete at its end) removes one.
function isBoundary(slice: PMSlice): boolean {
    return slice.openStart > 0 && slice.openStart === slice.openEnd && slice.content.childCount === 2
        && slice.size === 2 * slice.openStart;
}

// A slice that cuts through several text blocks: a multi-paragraph selection, or a selection across
// list items. Every top-level child must reach a text block after the same number of levels, so one
// join depth describes every boundary between them.
function isCrossBlockText(slice: PMSlice): boolean {
    const depth: number = slice.openStart;
    if (depth < 1 || slice.openEnd !== depth || slice.content.childCount < 2) {
        return false;
    }
    let uniform: boolean = true;
    slice.content.forEach((child: PMNode): void => {
        uniform = uniform && textblockDepth(child, true) === depth && textblockDepth(child, false) === depth;
    });
    return uniform;
}

//  Levels from a node down to the first (or last) text block, counting the node itself.
function textblockDepth(node: PMNode, first: boolean): number {
    let levels: number = 1;
    let current: PMNode | null = node;
    while (current && !current.isTextblock) {
        current = first ? current.firstChild : current.lastChild;
        levels++;
    }
    return current ? levels : -1;
}

//  Marks every inline node below a block as deleted, keeping the block structure.
function strikeBlock(node: PMNode, deletion: PMMark, author: string): PMNode {
    if (node.isTextblock) {
        return node.copy(strikeFragment(node.content, deletion, author));
    }
    return node.copy(mapFragment(node.content, (child: PMNode): PMNode | null => strikeBlock(child, deletion, author)));
}

// Marks the block that starts a boundary the user added or removed.
function markBoundary(
    tr: PMTransaction, inside: number, depth: number, kind: 'split' | 'merge', created: TrackStamp, result: CaptureResult
): void {
    const $inside: ReturnType<PMNode['resolve']> = tr.doc.resolve(inside);
    const level: number = $inside.depth - depth + 1;
    if (level < 1) {
        return;
    }
    const pos: number = $inside.before(level);
    const node: PMNode | null = tr.doc.nodeAt(pos);
    if (!node || !node.type.spec.attrs || !(TRACKED_BLOCK in node.type.spec.attrs)) {
        return;
    }
    const existing: TrackedBlockInfo | undefined = readNodeInfo<TrackedBlockInfo>(node, TRACKED_BLOCK);
    if (existing && existing.kind === 'insert') {
        return;
    }
    const info: TrackedBlockInfo = { ...created, kind, depth };
    tr.setNodeAttribute(pos, TRACKED_BLOCK, JSON.stringify(info));
    result.changeIds.push(created.changeId);
}

// Backspace at a block start or Delete at a block end removed a boundary. The boundary goes back and is
// marked as removed, so the two blocks stay apart until the change is accepted.
function restoreBoundary(
    change: PMChange, slice: PMSlice, tr: PMTransaction, created: TrackStamp, result: CaptureResult
): number | undefined {
    tr.replace(change.fromB, change.fromB, slice);
    markBoundary(tr, change.fromB + slice.size, slice.openStart, 'merge', created, result);
    return change.fromB;
}

// A selection across several blocks was deleted. The text comes back struck, the boundaries come back
// marked as removed, and all of it shares one change id, so it is one entry to accept or reject.
function restoreCrossBlock(
    change: PMChange, slice: PMSlice, oldState: PMEditorState, tr: PMTransaction, created: TrackStamp,
    author: string, result: CaptureResult
): number | undefined {
    const deletion: PMMark | undefined = createContentMark(tr.doc.type.schema, TRACKED_DELETION, created);
    if (!deletion) {
        return undefined;
    }
    const depth: number = slice.openStart;
    const fragment: PMFragment = mapFragment(slice.content, (block: PMNode): PMNode | null => {
        return strikeBlock(block, deletion, author);
    });
    tr.replace(change.fromB, change.fromB, new PMSlice(fragment, depth, depth));
    // Start of each top-level child; the first one begins `depth` tokens before the insert point.
    let childStart: number = change.fromB - depth;
    fragment.forEach((block: PMNode, _offset: number, index: number): void => {
        if (index > 0) {
            markBoundary(tr, childStart + depth, depth, 'merge', created, result);
        }
        childStart += block.nodeSize;
    });
    result.changeIds.push(created.changeId);
    const backward: boolean = oldState.selection.empty && oldState.selection.from === change.toA;
    return backward ? change.fromB : change.fromB + slice.size;
}

function markInsertedInline(
    tr: PMTransaction, change: PMChange, stamp: () => TrackStamp,
    groupId: string, author: string, runtime: TrackRuntime, result: CaptureResult
): void {
    const insertion: PMMarkType | undefined = tr.doc.type.schema.marks[`${TRACKED_INSERTION}`];
    if (!insertion) {
        return;
    }
    let reuse: TrackStamp | undefined;
    if (!groupId) {
        const before: PMNode | null = tr.doc.resolve(change.fromB).nodeBefore;
        const own: PMMark | undefined = before ? marksOf(before, TRACKED_INSERTION).filter(
            (mark: PMMark): boolean => mark.attrs['author'] === author
        )[0] : undefined;
        if (own && (own.attrs['capturedAt'] as number) > runtime.enabledAt) {
            reuse = { changeId: own.attrs['changeId'], author, capturedAt: own.attrs['capturedAt'] };
        }
    }
    const created: TrackStamp = reuse || stamp();
    const mark: PMMark = createContentMark(tr.doc.type.schema, TRACKED_INSERTION, created, groupId) as PMMark;
    const ranges: { from: number; to: number }[] = [];
    tr.doc.nodesBetween(change.fromB, change.toB, (node: PMNode, pos: number): boolean => {
        if (!node.isInline) {
            return true;
        }
        const own: boolean = marksOf(node, TRACKED_INSERTION).some(
            (existing: PMMark): boolean => existing.attrs['author'] === author && !groupId
                && (existing.attrs['capturedAt'] as number) > runtime.enabledAt
        );
        if (!own) {
            ranges.push({ from: Math.max(pos, change.fromB), to: Math.min(pos + node.nodeSize, change.toB) });
        }
        return false;
    });
    ranges.forEach((range: { from: number; to: number }): void => {
        tr.doc.nodesBetween(range.from, range.to, (node: PMNode, pos: number): boolean => {
            if (!node.isInline) {
                return true;
            }
            marksOf(node, TRACKED_INSERTION).filter(
                (existing: PMMark): boolean => existing.attrs['author'] === author && !groupId
                    && (existing.attrs['capturedAt'] as number) <= runtime.enabledAt
            ).forEach((stale: PMMark): void => {
                tr.removeMark(Math.max(pos, range.from), Math.min(pos + node.nodeSize, range.to), stale);
            });
            return false;
        });
        tr.addMark(range.from, range.to, mark);
    });
    if (ranges.length > 0) {
        result.changeIds.push(created.changeId);
    }
}

function markInsertedBlocks(tr: PMTransaction, from: number, to: number, created: TrackStamp, result: CaptureResult): void {
    const info: TrackedBlockInfo = { ...created, kind: 'insert' };
    const $from: ReturnType<PMNode['resolve']> = tr.doc.resolve(from);
    const start: number = $from.start();
    const targets: { pos: number; node: PMNode }[] = [];
    $from.parent.forEach((child: PMNode, offset: number): void => {
        const pos: number = start + offset;
        if (pos >= from && pos + child.nodeSize <= to) {
            targets.push({ pos, node: child });
        }
    });
    const mark: PMMark | undefined = createContentMark(tr.doc.type.schema, TRACKED_INSERTION, created);
    targets.forEach((target: { pos: number; node: PMNode }): void => {
        if (target.node.type.spec.attrs && TRACKED_BLOCK in target.node.type.spec.attrs) {
            tr.setNodeAttribute(target.pos, TRACKED_BLOCK, JSON.stringify(info));
        }
    });
    if (mark) {
        tr.addMark(from, to, mark);
    }
    result.changeIds.push(created.changeId);
}

function restoreInline(
    slice: PMSlice, created: TrackStamp, groupId: string, author: string, tr: PMTransaction, at: number
): PMFragment | null {
    const deletion: PMMark | undefined = createContentMark(tr.doc.type.schema, TRACKED_DELETION, created, groupId);
    if (!deletion) {
        return null;
    }
    const resolved: ReturnType<PMNode['resolve']> = tr.doc.resolve(at);
    const neighbour: PMMark | undefined = !groupId ? [resolved.nodeBefore, resolved.nodeAfter]
        .map((node: PMNode | null): PMMark | undefined => node ? marksOf(node, TRACKED_DELETION).filter(
            (mark: PMMark): boolean => mark.attrs['author'] === author && !mark.attrs['groupId']
        )[0] : undefined).filter((mark: PMMark | undefined): boolean => !!mark)[0] : undefined;
    const effective: PMMark = neighbour || deletion;
    if (neighbour) {
        created.changeId = neighbour.attrs['changeId'];
    }
    return strikeFragment(slice.content, effective, author);
}

// Whether deleting a slice leaves anything struck: an inline node that is not
// the author's own pending insertion (own insertions are dropped, not struck).
function strikesSomething(slice: PMSlice, author: string): boolean {
    let found: boolean = false;
    slice.content.descendants((node: PMNode): boolean => {
        if (found) {
            return false;
        }
        if (node.isInline) {
            found = !marksOf(node, TRACKED_INSERTION).some((mark: PMMark): boolean => mark.attrs['author'] === author);
            return false;
        }
        return true;
    });
    return found;
}

// Marks every inline node of a fragment as deleted. Text that is the author's own pending insertion is
// dropped instead, and text that is already struck is kept as it is.
function strikeFragment(fragment: PMFragment, effective: PMMark, author: string): PMFragment {
    return mapFragment(fragment, (node: PMNode): PMNode | null => {
        const ownInsertion: boolean = marksOf(node, TRACKED_INSERTION).some(
            (mark: PMMark): boolean => mark.attrs['author'] === author
        );
        if (ownInsertion) {
            return null;
        }
        if (marksOf(node, TRACKED_DELETION).length > 0) {
            return node;
        }
        return node.mark(effective.addToSet(node.marks));
    });
}

function restoreBlocks(slice: PMSlice, created: TrackStamp, schema: PMNode['type']['schema']): PMFragment | null {
    const deletion: PMMark | undefined = createContentMark(schema, TRACKED_DELETION, created);
    if (!deletion) {
        return null;
    }
    const strike: (node: PMNode) => PMNode = (node: PMNode): PMNode => {
        if (node.isInline) {
            return marksOf(node, TRACKED_DELETION).length > 0 ? node : node.mark(deletion.addToSet(node.marks));
        }
        return node.copy(mapFragment(node.content, strike));
    };
    return mapFragment(slice.content, (node: PMNode): PMNode | null => {
        const existing: TrackedBlockInfo | undefined = readNodeInfo<TrackedBlockInfo>(node, TRACKED_BLOCK);
        if (existing && existing.kind === 'insert' && existing.author === created.author) {
            return null;
        }
        if (existing && existing.kind === 'delete') {
            return node;
        }
        const info: TrackedBlockInfo = { ...created, kind: 'delete' };
        const struck: PMNode = strike(node);
        return struck.type.create({ ...struck.attrs, [TRACKED_BLOCK]: JSON.stringify(info) }, struck.content, struck.marks);
    });
}

function captureAttributes(
    source: AttrEdit, tr: PMTransaction, runtime: TrackRuntime, actionStamp: TrackStamp,
    used: { value: boolean }, stamp: () => TrackStamp, result: CaptureResult
): void {
    const edit: AttrEdit = { ...source, pos: tr.mapping.map(source.pos, -1) };
    const node: PMNode | null = tr.doc.nodeAt(edit.pos);
    if (!node) {
        return;
    }
    if (edit.nodeTypeChange) {
        // The type change carries its own attribute differences (`original.attrs`).
        captureNodeType(edit, node, tr, runtime, actionStamp, used, result);
        return;
    }
    const pendingType: TrackedNodeTypeInfo | undefined = readNodeInfo<TrackedNodeTypeInfo>(edit.before, TRACKED_NODE_TYPE);
    if (pendingType || readNodeInfo(node, TRACKED_NODE_TYPE)) {
        // Attribute changes on a node whose type change is pending belong to that change. Commands that
        // rebuild a node's attributes drop the marker, so it is written back.
        if (pendingType && !readNodeInfo(node, TRACKED_NODE_TYPE)) {
            tr.setNodeAttribute(edit.pos, TRACKED_NODE_TYPE, JSON.stringify(pendingType));
        }
        return;
    }
    const names: string[] = Object.keys(edit.before.attrs).concat(Object.keys(edit.after.attrs))
        .filter((name: string, i: number, all: string[]): boolean => all.indexOf(name) === i)
        .filter((name: string): boolean => !isTrackingAttr(name) && IGNORED_ATTRIBUTES.indexOf(name) === -1
            && runtime.trackedAttributes.indexOf(name) !== -1);
    const stampOnce: TrackStamp = actionStamp;
    names.forEach((name: string): void => {
        const key: string = TRACKED_ATTR_PREFIX + name;
        if (!node.type.spec.attrs || !(key in node.type.spec.attrs)) {
            return;
        }
        const previous: unknown = edit.before.attrs[`${name}`];
        const next: unknown = edit.after.attrs[`${name}`];
        if (sameJson(previous, next)) {
            return;
        }
        const existing: TrackedAttrInfo | undefined = readNodeInfo<TrackedAttrInfo>(edit.before, key);
        const original: unknown = existing ? existing.original : previous;
        if (sameJson(original, next)) {
            tr.setNodeAttribute(edit.pos, key, null);
            return;
        }
        const info: TrackedAttrInfo = existing
            ? { ...existing, original }
            : { ...stampOnce, original };
        used.value = used.value || !existing;
        tr.setNodeAttribute(edit.pos, key, JSON.stringify(info));
    });
    void stamp;
    void result;
}

function captureNodeType(
    edit: AttrEdit, node: PMNode, tr: PMTransaction, runtime: TrackRuntime, actionStamp: TrackStamp,
    used: { value: boolean }, result: CaptureResult
): void {
    const listed: boolean = runtime.nodeTypeChanges.indexOf(edit.before.type.name) !== -1
        && runtime.nodeTypeChanges.indexOf(edit.after.type.name) !== -1;
    if (!listed || edit.before.textContent !== edit.after.textContent) {
        result.unsupported.push('structure');
        return;
    }
    if (readNodeInfo(edit.before, TRACKED_BLOCK)) {
        return;
    }
    const existing: TrackedNodeTypeInfo | undefined = readNodeInfo<TrackedNodeTypeInfo>(edit.before, TRACKED_NODE_TYPE);
    const created: TrackStamp = existing || actionStamp;
    const original: { type: string; attrs: Record<string, unknown> } = existing ? existing.original : {
        type: edit.before.type.name, attrs: plainAttrs(edit.before)
    };
    if (original.type === edit.after.type.name) {
        tr.setNodeAttribute(edit.pos, TRACKED_NODE_TYPE, null);
        return;
    }
    if (node.type.spec.attrs && TRACKED_NODE_TYPE in node.type.spec.attrs) {
        tr.setNodeAttribute(edit.pos, TRACKED_NODE_TYPE, JSON.stringify({
            changeId: created.changeId, author: created.author, capturedAt: created.capturedAt, original
        }));
        used.value = used.value || !existing;
    }
    void result;
}

function plainAttrs(node: PMNode): Record<string, unknown> {
    const attrs: Record<string, unknown> = {};
    Object.keys(node.attrs).forEach((name: string): void => {
        if (!isTrackingAttr(name) && node.attrs[`${name}`] !== null && node.attrs[`${name}`] !== undefined) {
            attrs[`${name}`] = node.attrs[`${name}`];
        }
    });
    return attrs;
}

function captureFormat(source: FormatEdit, tr: PMTransaction, created: TrackStamp, used: { value: boolean }): void {
    const edit: FormatEdit = { ...source, from: tr.mapping.map(source.from, 1), to: tr.mapping.map(source.to, -1) };
    if (edit.to <= edit.from) {
        return;
    }
    const schema: PMNode['type']['schema'] = tr.doc.type.schema;
    const formatType: PMMarkType | undefined = schema.marks[`${TRACKED_FORMAT}`];
    if (!formatType) {
        return;
    }
    const author: string = created.author;
    const spans: { from: number; to: number; node: PMNode }[] = [];
    tr.doc.nodesBetween(edit.from, edit.to, (node: PMNode, pos: number): boolean => {
        if (node.isInline) {
            spans.push({ from: Math.max(pos, edit.from), to: Math.min(pos + node.nodeSize, edit.to), node });
        }
        return true;
    });
    spans.forEach((span: { from: number; to: number; node: PMNode }): void => {
        // Format on text that is itself a pending insertion belongs to that insertion.
        if (marksOf(span.node, TRACKED_INSERTION).length > 0) {
            return;
        }
        const type: string = edit.mark.type.name;
        const existing: PMMark | undefined = marksOf(span.node, TRACKED_FORMAT).filter(
            (mark: PMMark): boolean => mark.attrs['markType'] === type && mark.attrs['author'] === author
        )[0];
        const attrs: Record<string, unknown> = { ...edit.mark.attrs };
        if (existing) {
            const first: string = existing.attrs['action'];
            const originalAttrs: Record<string, unknown> | undefined = readJson<Record<string, unknown>>(existing.attrs['originalAttrs']);
            const cancels: boolean = (first === 'added' && !edit.added)
                || (first === 'removed' && edit.added && sameJson(originalAttrs, attrs));
            tr.removeMark(span.from, span.to, existing);
            if (!cancels) {
                tr.addMark(span.from, span.to, formatType.create({
                    ...existing.attrs, proposedAttrs: edit.added ? JSON.stringify(attrs) : ''
                }));
            }
            return;
        }
        tr.addMark(span.from, span.to, formatType.create({
            changeId: created.changeId, author, capturedAt: created.capturedAt, markType: type,
            action: edit.added ? 'added' : 'removed',
            originalAttrs: edit.added ? '' : JSON.stringify(attrs),
            proposedAttrs: edit.added ? JSON.stringify(attrs) : ''
        }));
        used.value = true;
    });
}
