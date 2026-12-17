/**
 * Scans a document for pending tracked changes and projects them as operations.
 *
 * The document is the only store of pending changes. This module walks it once
 * and groups tracking marks and node attributes by change id. The result is
 * derived, never written back.
 *
 * @hidden
 */

import { PMMark, PMNode } from '../../../pm/pm-guard';
import { ChangeOperation, AttributeChange } from '../../diff-engine/models';
import { EditorNode, TextNode } from '../../../core/model/editor-node';
import {
    TRACKED_ATTR_PREFIX, TRACKED_BLOCK, TRACKED_NODE_TYPE, TrackedNodeTypeInfo, TRACKED_DELETION, TRACKED_FORMAT, TRACKED_INSERTION,
    ResolutionMarker, TrackedAttrInfo, TrackedBlockInfo, readJson, readNodeInfo, readResolution, trackedAttrKeys
} from '../marks/marks';

/**
 * One contiguous run of text that carries a tracking mark.
 *
 * @hidden
 */
export interface TrackedSpan {
    from: number;
    to: number;
}

/**
 * One pending change found in the document.
 *
 * @hidden
 */
export interface TrackedChange {
    /** Public id. A replacement uses its group id; every other change uses its change id. */
    id: string;
    kind: 'insert' | 'delete' | 'replace' | 'format' | 'attribute' | 'block' | 'nodeType';
    /** Change ids that make up this change (two for a replacement). */
    changeIds: string[];
    groupId?: string;
    author: string;
    capturedAt: number;
    from: number;
    to: number;
    /** Text this change contributed alone. */
    text: string;
    /** Text of the whole span, including inner changes by other authors. */
    fullText: string;
    spans: TrackedSpan[];
    /** Text of the deleted half of a replacement. */
    originalText?: string;
    markType?: string;
    action?: string;
    originalAttrs?: Record<string, unknown>;
    proposedAttrs?: Record<string, unknown>;
    nodePos?: number;
    nodeType?: string;
    attrs?: AttributeChange[];
    /** Whether a resolution marker is already written on this change. */
    resolving: boolean;
    /** Every resolution marker found on the change's marks. Concurrent reviewers can leave several. */
    markers: ResolutionMarker[];
    /** Positions of blocks that carry `trackedBlock` with this change id. */
    blockPositions?: number[];
    /** For a node-level change: every node the one user action touched. */
    nodePositions?: number[];
    /** For a block boundary change: how many levels of nesting the boundary crosses. */
    blockDepth?: number;
}

interface Entry {
    type: string;
    changeId: string;
    groupId: string;
    author: string;
    capturedAt: number;
    spans: TrackedSpan[];
    text: string;
    fullText: string;
    resolving: boolean;
    markers: ResolutionMarker[];
    seenNodes: Set<number>;
    markType?: string;
    action?: string;
    originalAttrs?: Record<string, unknown>;
    proposedAttrs?: Record<string, unknown>;
}

function addSpan(spans: TrackedSpan[], from: number, to: number): void {
    const last: TrackedSpan | undefined = spans[spans.length - 1];
    if (last && last.to === from) {
        last.to = to;
        return;
    }
    spans.push({ from, to });
}

function stringAttr(mark: PMMark, name: string): string {
    const value: unknown = mark.attrs[`${name}`];
    return typeof value === 'string' ? value : '';
}

/**
 * Walks the document and returns its pending changes in document order.
 *
 * @param {PMNode} doc - The document to scan.
 * @returns {TrackedChange[]} The pending changes.
 * @hidden
 */
export function scanChanges(doc: PMNode): TrackedChange[] {
    const entries: Map<string, Entry> = new Map();
    const attrChanges: Map<string, TrackedChange> = new Map();
    const typeChanges: Map<string, TrackedChange> = new Map();
    const blocks: TrackedChange[] = [];
    doc.descendants((node: PMNode, pos: number): void => {
        // Inline atoms (e.g. mentions) carry tracking marks like one character.
        if (node.isText || (node.isInline && node.isAtom)) {
            const tracking: PMMark[] = node.marks.filter((mark: PMMark): boolean => {
                const name: string = mark.type.name;
                return name === TRACKED_INSERTION || name === TRACKED_DELETION || name === TRACKED_FORMAT;
            });
            if (tracking.length === 0) {
                return;
            }
            const contentIds: Set<string> = new Set();
            tracking.forEach((mark: PMMark): void => {
                if (mark.type.name !== TRACKED_FORMAT) {
                    contentIds.add(stringAttr(mark, 'changeId'));
                }
            });
            const text: string = node.isText ? (node.text || '') : node.textContent;
            tracking.forEach((mark: PMMark): void => {
                const changeId: string = stringAttr(mark, 'changeId');
                const key: string = mark.type.name + ':' + changeId;
                let entry: Entry | undefined = entries.get(key);
                if (!entry) {
                    entry = {
                        type: mark.type.name,
                        changeId,
                        groupId: stringAttr(mark, 'groupId'),
                        author: stringAttr(mark, 'author'),
                        capturedAt: Number(mark.attrs['capturedAt']) || 0,
                        spans: [],
                        text: '',
                        fullText: '',
                        resolving: false,
                        markers: [],
                        seenNodes: new Set()
                    };
                    if (mark.type.name === TRACKED_FORMAT) {
                        entry.markType = stringAttr(mark, 'markType');
                        entry.action = stringAttr(mark, 'action');
                        entry.originalAttrs = readJson<Record<string, unknown>>(mark.attrs['originalAttrs']);
                        entry.proposedAttrs = readJson<Record<string, unknown>>(mark.attrs['proposedAttrs']);
                    }
                    entries.set(key, entry);
                }
                const marker: ResolutionMarker | undefined = readResolution(mark);
                if (marker) {
                    entry.resolving = true;
                    entry.markers.push(marker);
                }
                if (entry.seenNodes.has(pos)) {
                    return;
                }
                entry.seenNodes.add(pos);
                addSpan(entry.spans, pos, pos + node.nodeSize);
                entry.fullText += text;
                const alone: boolean = mark.type.name === TRACKED_FORMAT
                    || Array.from(contentIds).every((id: string): boolean => id === changeId);
                if (alone) {
                    entry.text += text;
                }
            });
            return;
        }
        const block: TrackedBlockInfo | undefined = readNodeInfo<TrackedBlockInfo>(node, TRACKED_BLOCK);
        if (block) {
            blocks.push({
                id: block.changeId, kind: 'block', changeIds: [block.changeId], author: block.author,
                capturedAt: block.capturedAt, from: pos, to: pos + node.nodeSize, text: node.textContent,
                fullText: node.textContent, spans: [{ from: pos, to: pos + node.nodeSize }], nodePos: pos,
                nodeType: node.type.name, action: block.kind, blockDepth: block.depth || 1, resolving: false,
                markers: []
            });
        }
        const typeInfo: TrackedNodeTypeInfo | undefined = readNodeInfo<TrackedNodeTypeInfo>(node, TRACKED_NODE_TYPE);
        if (typeInfo) {
            addNodeLevel(typeChanges, typeInfo.changeId, pos, node, (): TrackedChange => ({
                id: typeInfo.changeId, kind: 'nodeType', changeIds: [typeInfo.changeId], author: typeInfo.author,
                capturedAt: typeInfo.capturedAt, from: pos, to: pos + node.nodeSize, text: '', fullText: '',
                spans: [], nodePos: pos, nodePositions: [], nodeType: node.type.name,
                originalAttrs: typeInfo.original as never, resolving: false, markers: []
            }));
        }
        trackedAttrKeys(node).forEach((key: string): void => {
            const info: TrackedAttrInfo | undefined = readNodeInfo<TrackedAttrInfo>(node, key);
            if (!info) {
                return;
            }
            const name: string = key.substring(TRACKED_ATTR_PREFIX.length);
            const change: TrackedChange = addNodeLevel(attrChanges, info.changeId, pos, node, (): TrackedChange => ({
                id: info.changeId, kind: 'attribute', changeIds: [info.changeId], author: info.author,
                capturedAt: info.capturedAt, from: pos, to: pos + node.nodeSize, text: '', fullText: '',
                spans: [], nodePos: pos, nodePositions: [], nodeType: node.type.name, attrs: [], resolving: false,
                markers: []
            }));
            if (!(change.attrs as AttributeChange[]).some((existing: AttributeChange): boolean => existing.name === name)) {
                (change.attrs as AttributeChange[]).push({ name, original: info.original, proposed: node.attrs[`${name}`] });
            }
        });
    });
    typeChanges.forEach((change: TrackedChange): void => {
        blocks.push(change);
    });
    return assemble(entries, attrChanges, blocks);
}

function addNodeLevel(
    map: Map<string, TrackedChange>, changeId: string, pos: number, node: PMNode, create: () => TrackedChange
): TrackedChange {
    let change: TrackedChange | undefined = map.get(changeId);
    if (!change) {
        change = create();
        map.set(changeId, change);
    }
    const positions: number[] = change.nodePositions as number[];
    if (positions.indexOf(pos) === -1) {
        positions.push(pos);
        change.from = Math.min(change.from, pos);
        change.to = Math.max(change.to, pos + node.nodeSize);
    }
    return change;
}

function assemble(entries: Map<string, Entry>, attrChanges: Map<string, TrackedChange>, blocks: TrackedChange[]): TrackedChange[] {
    const result: TrackedChange[] = [];
    const used: Set<string> = new Set();
    const byGroup: Map<string, Entry[]> = new Map();
    entries.forEach((entry: Entry): void => {
        if (entry.groupId && entry.type !== TRACKED_FORMAT) {
            const list: Entry[] = byGroup.get(entry.groupId) || [];
            list.push(entry);
            byGroup.set(entry.groupId, list);
        }
    });
    byGroup.forEach((list: Entry[], groupId: string): void => {
        const insertion: Entry | undefined = list.filter((e: Entry): boolean => e.type === TRACKED_INSERTION)[0];
        const deletion: Entry | undefined = list.filter((e: Entry): boolean => e.type === TRACKED_DELETION)[0];
        if (!insertion || !deletion) {
            return;
        }
        used.add(TRACKED_INSERTION + ':' + insertion.changeId);
        used.add(TRACKED_DELETION + ':' + deletion.changeId);
        const spans: TrackedSpan[] = insertion.spans.concat(deletion.spans).sort(
            (a: TrackedSpan, b: TrackedSpan): number => a.from - b.from
        );
        result.push({
            id: groupId, kind: 'replace', changeIds: [deletion.changeId, insertion.changeId], groupId,
            author: insertion.author, capturedAt: insertion.capturedAt,
            from: spans[0].from, to: spans[spans.length - 1].to, text: insertion.text,
            fullText: insertion.fullText, originalText: deletion.fullText, spans,
            resolving: insertion.resolving || deletion.resolving,
            markers: insertion.markers.concat(deletion.markers)
        });
    });
    entries.forEach((entry: Entry, key: string): void => {
        if (used.has(key)) {
            return;
        }
        const kind: TrackedChange['kind'] = entry.type === TRACKED_INSERTION ? 'insert'
            : entry.type === TRACKED_DELETION ? 'delete' : 'format';
        const change: TrackedChange = {
            id: entry.changeId, kind, changeIds: [entry.changeId], author: entry.author,
            capturedAt: entry.capturedAt, from: entry.spans[0].from, to: entry.spans[entry.spans.length - 1].to,
            text: entry.text, fullText: entry.fullText, spans: entry.spans, resolving: entry.resolving,
            markers: entry.markers
        };
        if (entry.groupId) {
            change.groupId = entry.groupId;
        }
        if (kind === 'format') {
            change.markType = entry.markType;
            change.action = entry.action;
            change.originalAttrs = entry.originalAttrs;
            change.proposedAttrs = entry.proposedAttrs;
        }
        result.push(change);
    });
    attrChanges.forEach((change: TrackedChange): void => {
        result.push(change);
    });
    const textIds: Map<string, TrackedChange> = new Map();
    result.forEach((change: TrackedChange): void => {
        change.changeIds.forEach((id: string): void => {
            textIds.set(id, change);
        });
    });
    const standalone: TrackedChange[] = [];
    blocks.forEach((block: TrackedChange): void => {
        const owner: TrackedChange | undefined = block.kind === 'block' ? textIds.get(block.id) : undefined;
        if (owner) {
            owner.blockPositions = (owner.blockPositions || []).concat(block.nodePos as number);
            owner.from = Math.min(owner.from, block.from);
            owner.to = Math.max(owner.to, block.to);
        } else {
            standalone.push(block);
        }
    });
    return result.concat(standalone).sort((a: TrackedChange, b: TrackedChange): number => a.from - b.from);
}

function textSlice(text: string): { content: EditorNode[] } {
    if (text.length === 0) {
        return { content: [] };
    }
    const node: TextNode = { type: 'text', text, attrs: {}, children: [], marks: [] };
    return { content: [node] };
}

/**
 * Projects a scanned change as the operation shape hosts already consume.
 *
 * @param {TrackedChange} change - The scanned change.
 * @returns {ChangeOperation} The operation. Its range is live document coordinates.
 * @hidden
 */
export function toOperation(change: TrackedChange): ChangeOperation {
    const metadata: Record<string, unknown> = {
        author: change.author,
        capturedAt: change.capturedAt,
        text: change.text,
        fullText: change.fullText,
        changeIds: change.changeIds
    };
    const range: { from: number; to: number } = { from: change.from, to: change.to };
    switch (change.kind) {
    case 'insert':
        return { type: 'insert', id: change.id, range, proposed: textSlice(change.fullText), metadata };
    case 'delete':
        metadata.removedText = change.fullText;
        return { type: 'delete', id: change.id, range, original: textSlice(change.fullText), metadata };
    case 'replace':
        metadata.removedText = change.originalText;
        return {
            type: 'replace', id: change.id, groupId: change.groupId, range,
            original: textSlice(change.originalText || ''), proposed: textSlice(change.fullText), metadata
        };
    case 'format':
        return {
            type: 'mark', id: change.id, range, markType: change.markType || '',
            action: change.action === 'removed' ? 'removed' : 'added',
            originalAttrs: change.originalAttrs, proposedAttrs: change.proposedAttrs, metadata
        };
    case 'attribute':
        return {
            type: 'attribute', id: change.id, nodeType: change.nodeType || '', nodePos: change.nodePos || 0,
            attrs: change.attrs || [], metadata
        };
    case 'nodeType':
        return {
            type: 'attribute', id: change.id, nodeType: change.nodeType || '', nodePos: change.nodePos || 0,
            attrs: [{ name: 'type', original: (change.originalAttrs as { type?: string } | undefined)?.type, proposed: change.nodeType }],
            metadata
        };
    default:
        return { type: 'structure', id: change.id, range, metadata: { ...metadata, action: blockAction(change.action) } };
    }
}

function blockAction(action: string | undefined): string {
    if (action === 'delete') {
        return 'deleted';
    }
    return action === 'split' || action === 'merge' ? action : 'inserted';
}
