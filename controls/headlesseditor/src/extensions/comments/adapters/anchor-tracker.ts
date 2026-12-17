/**
 * PM-aware anchor tracker.
 *
 * The tracker walks the document once and produces a `ReadonlyMap<string, ThreadAnchor>`.
 * It is PM-aware because it has to read the `commentThread` mark and the
 * `commentThreads` block attribute out of a PM doc, but it is the only
 * place in the comments extension outside `pm-guard.ts` that does so
 * directly. Everything downstream of this function consumes the
 * PM-free `ThreadAnchor` shape.
 *
 * Two entry points are provided:
 *
 * - `buildAnchorIndex(state)` — full rebuild from a PM state.
 * - `mapAnchorIndex(prev, mapping, state, options)` — incremental update:
 *   remap existing segments, then rescan only the touched ranges.
 *
 * Incremental and full rebuild must produce the same result. The
 * `anchor-tracker.spec.ts` randomized test proves that.
 */

import {
    PMEditorState,
    PMMark,
    PMMarkType,
    PMNode,
    PMNodeType,
    PMTransaction,
    Mapping,
    isHistoryTransaction as pmIsHistoryTransaction
} from '../../../pm/pm-guard';
import type { AnchorSegment, AnchorState, ThreadAnchor } from '../models/anchor';

/**
 * Anchor name constants.
 *
 * The mark and the block attribute use names that the extension's
 * `marks()` and `globalAttributes()` declarations contribute. They are
 * looked up dynamically on each call to stay tolerant of schema builds
 * where a node type does not exist (the tracker then returns an empty
 * index instead of throwing).
 */
const COMMENT_THREAD_MARK_NAME: string = 'commentThread';
const COMMENT_THREADS_ATTR_NAME: string = 'commentThreads';

/**
 * Configuration for `mapAnchorIndex`.
 *
 * `fullRebuildThreshold` is the step count above which the tracker
 * skips the incremental path and runs a full rebuild instead.
 *
 * @internal
 */
export interface AnchorTrackerOptions {
    readonly fullRebuildThreshold: number;
}

/**
 * Determines whether the given transaction is the result of an undo or redo operation.
 *
 * ProseMirror annotates transactions produced by the history plugin with
 * `origin: 'undo'` metadata. This helper uses that metadata to identify
 * transactions created through undo/redo actions rather than direct user edits.
 *
 * @param {PMTransaction} tr - The ProseMirror transaction to inspect.
 * @returns {boolean} `true` when the transaction originates from an undo or redo action; otherwise, `false`.
 * @internal
 */
export function isHistoryTransaction(tr: PMTransaction): boolean {
    // `prosemirror-history` tags its own undo and redo transactions; the
    // `origin: 'undo'` meta is kept for hosts that tag history themselves.
    const meta: unknown = (tr as unknown as { getMeta: (key: string) => unknown }).getMeta('origin');
    return pmIsHistoryTransaction(tr) || meta === 'undo';
}

/**
 * Returns the starting document position of the specified anchor segment.
 *
 * Inline segments use their `from` position, while block segments use
 * their node position.
 *
 * @param {AnchorSegment} segment - The anchor segment whose start position should be returned.
 * @returns {number} The starting document position of the segment.
 */
function segmentStart(segment: AnchorSegment): number {
    return segment.kind === 'inline' ? segment.from : segment.pos;
}

/**
 * Returns the ending document position of the specified anchor segment.
 *
 * Inline segments use their `to` position, while block segments use
 * their node position.
 *
 * @param {AnchorSegment} segment - The anchor segment whose end position should be returned.
 * @returns {number} The ending document position of the segment.
 */
function segmentEnd(segment: AnchorSegment): number {
    return segment.kind === 'inline' ? segment.to : segment.pos;
}

/**
 * Compares two anchor segments based on their document positions.
 *
 * Segments are ordered first by their start position and then by their
 * end position when the start positions are equal.
 *
 * @param {AnchorSegment} a - The first segment to compare.
 * @param {AnchorSegment} b - The second segment to compare.
 * @returns {number} A negative value if `a` precedes `b`, a positive value if `a`
 * precedes `b`, or `0` when both segments occupy the same range.
 */
function compareSegments(a: AnchorSegment, b: AnchorSegment): number {
    const sa: number = segmentStart(a);
    const sb: number = segmentStart(b);
    if (sa !== sb) {
        return sa - sb;
    }
    return segmentEnd(a) - segmentEnd(b);
}

/**
 * Resolves the schema information required by the comment anchor tracker.
 *
 * Returns `null` when the comments extension is not registered so the
 * tracker can safely skip processing without failing.
 *
 * @param {PMEditorState} state - The editor state whose schema is inspected.
 * @returns {object|null} The resolved schema configuration, or `null` if comment support is unavailable.
 */
function resolveSchema(state: PMEditorState): {
    markType: PMMarkType | null;
    attributeNames: ReadonlySet<string>;
    blockNodeTypes: ReadonlySet<string>;
} {
    const markType: PMMarkType | null = state.schema.marks[COMMENT_THREAD_MARK_NAME as string] ?? null;

    const attributeNames: Set<string> = new Set<string>();
    const blockNodeTypes: Set<string> = new Set<string>();
    if (markType) {
        for (const nodeName of Object.keys(state.schema.nodes)) {
            const nodeType: PMNodeType = state.schema.nodes[nodeName as string];
            if (!nodeType) {
                continue;
            }
            const spec: { attrs?: Record<string, unknown> } | undefined = nodeType.spec as { attrs?: Record<string, unknown> };
            if (spec && spec.attrs && Object.prototype.hasOwnProperty.call(spec.attrs, COMMENT_THREADS_ATTR_NAME)) {
                attributeNames.add(COMMENT_THREADS_ATTR_NAME);
                blockNodeTypes.add(nodeName);
            }
        }
    }

    return { markType, attributeNames, blockNodeTypes };
}

/**
 * Extracts the thread identifier from a comment thread mark.
 *
 * Returns `undefined` when the `threadId` attribute is missing, empty,
 * or contains only whitespace. Such marks are ignored by the anchor
 * tracker and do not contribute to thread registration.
 *
 * @param {PMMark} mark - The comment thread mark to inspect.
 * @returns {string | undefined} The normalized thread identifier, or
 * `undefined` when no valid identifier is available.
 */
function readThreadId(mark: PMMark): string | undefined {
    const raw: unknown = (mark.attrs as Record<string, unknown>)['threadId'];
    if (typeof raw !== 'string') {
        return undefined;
    }
    const trimmed: string = raw.trim();
    return trimmed.length === 0 ? undefined : trimmed;
}

/**
 * Scans the editor document and groups comment anchor segments by thread.
 *
 * The resulting collection maps each thread identifier to the anchor
 * segments associated with that thread, including both inline and
 * block-level comment anchors.
 *
 * @param {PMEditorState} state - The editor state containing the document to scan.
 * @param {PMMarkType} markType - The mark type used to identify inline comment anchors.
 * @param {ReadonlySet<string>} attributeNames - The set of node attributes that may contain thread identifiers.
 * @param {ReadonlySet<string>} blockNodeTypes - The set of block node types that support comment anchoring.
 * @returns {Map<string, AnchorSegment[]>} A map of thread identifiers to their
 * corresponding anchor segments.
 */
function scanDocument(
    state: PMEditorState,
    markType: PMMarkType,
    attributeNames: ReadonlySet<string>,
    blockNodeTypes: ReadonlySet<string>
): Map<string, AnchorSegment[]> {
    const grouped: Map<string, AnchorSegment[]> = new Map<string, AnchorSegment[]>();
    const doc: PMNode = state.doc;

    doc.content.forEach((topChild: PMNode, _offset: number, index: number): void => {
        const pos: number = index === 0 ? 0 : resolveTopChildPos(doc, index);
        scanInto(topChild, pos, markType, attributeNames, blockNodeTypes, grouped);
    });

    return grouped;
}

/**
 * Resolves the absolute document position of a top-level child node.
 *
 * Calculates the position by summing the sizes of all preceding sibling
 * nodes, ensuring the returned offset matches the ProseMirror document
 * structure.
 *
 * @param {PMNode} doc - The root document node.
 * @param {number} index - The index of the top-level child node.
 * @returns {number} The absolute document position of the specified child node.
 */
function resolveTopChildPos(doc: PMNode, index: number): number {
    let pos: number = 0;
    for (let i: number = 0; i < index; i++) {
        const child: PMNode = doc.child(i);
        pos += child.nodeSize;
    }
    return pos;
}

/**
 * Recursively scans a node and its descendants to collect comment anchors.
 *
 * Discovers both inline and block-level comment segments and groups them
 * by thread identifier for later anchor tracking and decoration creation.
 *
 * @param {PMNode} node - The node to scan.
 * @param {number} pos - The absolute document position of the node.
 * @param {PMMarkType} markType - The mark type used to identify inline comment anchors.
 * @param {ReadonlySet<string>} attributeNames - The set of node attributes that may contain comment thread identifiers.
 * @param {ReadonlySet<string>} blockNodeTypes - The set of block node types that support comment anchoring.
 * @param {Map<string, AnchorSegment[]>} grouped - The collection used to group discovered anchor segments by thread identifier.
 * @returns {void} Does not return a value. Discovered anchor segments are added to the provided grouping collection.
 */
function scanInto(
    node: PMNode,
    pos: number,
    markType: PMMarkType,
    attributeNames: ReadonlySet<string>,
    blockNodeTypes: ReadonlySet<string>,
    grouped: Map<string, AnchorSegment[]>
): void {
    if (node.isText) {
        // Overlapping threads put several `commentThread` marks on one text node
        // (the mark has `excludes: ''`). Each one is an anchor of its own thread.
        node.marks.forEach((candidate: PMMark): void => {
            if (candidate.type !== markType) {
                return;
            }
            const threadId: string | undefined = readThreadId(candidate);
            if (threadId !== undefined) {
                appendSegment(grouped, threadId, { kind: 'inline', from: pos, to: pos + node.nodeSize });
            }
        });
        return;
    }

    if (blockNodeTypes.has(node.type.name) && attributeNames.has(COMMENT_THREADS_ATTR_NAME)) {
        const raw: unknown = (node.attrs as Record<string, unknown>)[COMMENT_THREADS_ATTR_NAME as string];
        if (typeof raw === 'string') {
            for (const id of raw.trim().split(/\s+/)) {
                if (id.length === 0) {
                    continue;
                }
                appendSegment(grouped, id, { kind: 'block', pos, nodeType: node.type.name });
            }
        }
    }

    if (node.content.childCount > 0) {
        let childPos: number = pos + 1;
        node.content.forEach((child: PMNode): void => {
            scanInto(child, childPos, markType, attributeNames, blockNodeTypes, grouped);
            childPos += child.nodeSize;
        });
    }
}

/**
 * Creates a stable identifier for an anchor segment.
 *
 * The generated key uniquely represents a segment based on its type and
 * document position, and is used for segment comparison, deduplication,
 * and change detection.
 *
 * @param {AnchorSegment} segment - The anchor segment for which to generate a key.
 * @returns {string} A stable string representation of the segment identifier.
 */
function segmentKey(segment: AnchorSegment): string {
    return segment.kind === 'inline'
        ? `inline:${segment.from}-${segment.to}`
        : `block:${segment.pos}-${segment.nodeType}`;
}

/**
 * Appends an anchor segment to the collection associated with the specified thread.
 *
 * Creates a new segment collection when the thread is encountered for the
 * first time; otherwise, the segment is added to the existing collection.
 *
 * @param {Map<string, AnchorSegment[]>} grouped - The collection of segments grouped by thread identifier.
 * @param {string} threadId - The identifier of the thread that owns the segment.
 * @param {AnchorSegment} segment - The anchor segment to append.
 * @returns {void} Does not return a value. The segment is added to the target thread collection.
 */
function appendSegment(
    grouped: Map<string, AnchorSegment[]>,
    threadId: string,
    segment: AnchorSegment
): void {
    const existing: AnchorSegment[] = grouped.get(threadId) ?? [];
    // The incremental update remaps the old segments and then rescans the changed
    // range, which can include text that was already there. A segment that is
    // already recorded must not be added a second time.
    if (existing.some((seen: AnchorSegment): boolean => segmentKey(seen) === segmentKey(segment))) {
        return;
    }
    existing.push(segment);
    grouped.set(threadId, existing);
}

/**
 * Converts grouped anchor segments into the public thread anchor model.
 *
 * Segments are sorted in document order before constructing each thread
 * anchor. The anchor kind is derived from the first segment, as a thread
 * is expected to contain either inline anchors or block anchors, but not
 * a combination of both.
 *
 * Existing thread state is preserved when available; otherwise, the
 * provided default state is applied.
 *
 * @param {Map<string, AnchorSegment[]>} grouped - Anchor segments grouped by thread identifier.
 * @param {ReadonlyMap<string, ThreadAnchor>} prev - Previously resolved thread anchors used to preserve state.
 * @param {AnchorState} stateDefault - The default state assigned to newly discovered threads.
 * @returns {ReadonlyMap<string, ThreadAnchor>} A collection of resolved thread anchors keyed by thread identifier.
 */
function finalizeAnchors(
    grouped: Map<string, AnchorSegment[]>,
    prev: ReadonlyMap<string, ThreadAnchor>,
    stateDefault: AnchorState
): ReadonlyMap<string, ThreadAnchor> {
    const next: Map<string, ThreadAnchor> = new Map<string, ThreadAnchor>();
    grouped.forEach((segments: AnchorSegment[], threadId: string): void => {
        const sorted: AnchorSegment[] = segments.slice().sort(compareSegments);
        const first: AnchorSegment = sorted[0] as AnchorSegment;
        const previous: ThreadAnchor | undefined = prev.get(threadId);
        const kind: AnchorKind = first.kind === 'inline' ? 'content' : 'document';
        const state: AnchorState = previous ? previous.state : stateDefault;
        next.set(threadId, {
            threadId,
            kind,
            segments: sorted,
            ...(previous && previous.quote !== undefined ? { quote: previous.quote } : {}),
            state
        });
    });
    return next;
}

type AnchorKind = 'content' | 'document';

/**
 * Builds the anchor index from a PM state. Full rebuild path.
 *
 * @param {PMEditorState} state - PM state to scan.
 * @returns {ReadonlyMap<string, ThreadAnchor>} Anchor index keyed by thread id.
 * @internal
 */
export function buildAnchorIndex(state: PMEditorState): ReadonlyMap<string, ThreadAnchor> {
    const schema: { markType: PMMarkType | null; attributeNames: ReadonlySet<string>; blockNodeTypes: ReadonlySet<string> } =
        resolveSchema(state);
    if (!schema.markType) {
        return new Map<string, ThreadAnchor>();
    }
    const grouped: Map<string, AnchorSegment[]> = scanDocument(
        state,
        schema.markType,
        schema.attributeNames,
        schema.blockNodeTypes
    );
    return finalizeAnchors(grouped, new Map(), 'pending');
}

/**
 * Merges adjacent inline anchor segments that belong to the same thread.
 *
 * Inline segments are combined when they represent a continuous commented
 * range that has been split only by marks unrelated to comment anchoring.
 * Block segments are not merged, as each block node is treated as a
 * distinct anchor segment.
 *
 * @param {ReadonlyMap<string, ThreadAnchor>} anchors - The thread anchors to process.
 * @returns {ReadonlyMap<string, ThreadAnchor>} A new collection of thread
 * anchors with adjacent inline segments merged where applicable.
 */
function mergeAdjacent(anchors: ReadonlyMap<string, ThreadAnchor>): ReadonlyMap<string, ThreadAnchor> {
    const merged: Map<string, ThreadAnchor> = new Map<string, ThreadAnchor>();
    anchors.forEach((anchor: ThreadAnchor, id: string): void => {
        const segments: AnchorSegment[] = [];
        for (const segment of anchor.segments) {
            const last: AnchorSegment | undefined = segments[segments.length - 1];
            // Touching or overlapping inline segments are one range. The incremental
            // update can produce an overlap: the remapped old segment and the rescan
            // of the changed range both cover text typed at the edge of a highlight.
            if (
                last && last.kind === 'inline' && segment.kind === 'inline' &&
                segment.from <= last.to
            ) {
                segments[segments.length - 1] = { kind: 'inline', from: last.from, to: Math.max(last.to, segment.to) };
            } else {
                segments.push(segment);
            }
        }
        merged.set(id, { ...anchor, segments });
    });
    return merged;
}

/**
 * Updates an existing anchor index by remapping tracked segments through
 * the transaction mapping and rescanning affected document ranges.
 *
 * Existing anchor segments are translated to their new document positions
 * using the provided mapping. Areas impacted by the transaction are then
 * rescanned to discover newly added, modified, or removed comment anchors.
 *
 * When the number of transaction steps exceeds the configured
 * `fullRebuildThreshold`, a full anchor index rebuild is performed
 * instead of the incremental update path.
 *
 * @param {ReadonlyMap<string, ThreadAnchor>} prev - The previously computed anchor index.
 * @param {Mapping} mapping - The transaction mapping used to remap existing anchor positions.
 * @param {PMEditorState} state - The editor state containing the updated document.
 * @param {AnchorTrackerOptions} options - Configuration controlling anchor tracking behavior.
 * @returns {ReadonlyMap<string, ThreadAnchor>} The updated anchor index after applying
 * the transaction mapping and rescanning affected ranges.
 *
 * @internal
 */
export function mapAnchorIndex(
    prev: ReadonlyMap<string, ThreadAnchor>,
    mapping: Mapping,
    state: PMEditorState,
    options: AnchorTrackerOptions
): ReadonlyMap<string, ThreadAnchor> {
    const stepCount: number = (mapping as unknown as { maps: ReadonlyArray<unknown> }).maps.length;
    if (stepCount > options.fullRebuildThreshold) {
        return buildAnchorIndex(state);
    }

    // Mark steps (`AddMarkStep`, `RemoveMarkStep`) change no positions, so their
    // StepMap reports no ranges and an incremental rescan would never see the
    // mark that was added or removed. Rebuild instead; it is the documented
    // fallback and is always correct.
    const hasRangelessStep: boolean = (mapping as unknown as { maps: ReadonlyArray<{ ranges: ReadonlyArray<number> }> })
        .maps.some((stepMap: { ranges: ReadonlyArray<number> }): boolean => stepMap.ranges.length === 0);
    if (hasRangelessStep) {
        return buildAnchorIndex(state);
    }

    const mapped: Map<string, AnchorSegment[]> = new Map<string, AnchorSegment[]>();
    prev.forEach((anchor: ThreadAnchor, threadId: string): void => {
        const kept: AnchorSegment[] = [];
        for (const segment of anchor.segments) {
            const start: number = segmentStart(segment);
            const end: number = segmentEnd(segment);
            // The end maps backwards (assoc -1): text typed right after a highlighted
            // range is outside it, because the mark is not inclusive. The
            // default forward association would stretch the range over that text.
            const startResult: { deleted: boolean; pos: number } = mapping.mapResult(start);
            const endResult: { deleted: boolean; pos: number } = mapping.mapResult(end, -1);
            if (startResult.deleted || endResult.deleted) {
                continue;
            }
            if (segment.kind === 'inline') {
                kept.push({ kind: 'inline', from: startResult.pos, to: endResult.pos });
            } else {
                kept.push({ kind: 'block', pos: startResult.pos, nodeType: segment.nodeType });
            }
        }
        if (kept.length > 0) {
            mapped.set(threadId, kept);
        }
    });

    // Re-scan only the ranges this transaction changed. `Mapping` has no
    // `forEach`; each step's `StepMap` does, reporting the changed range in
    // that step's own coordinates. Map it through the later steps so it is
    // expressed in the final document.
    type RangeStepMap = {
        forEach: (cb: (oldStart: number, oldEnd: number, newStart: number, newEnd: number) => void) => void;
    };
    const ranges: AnchorSegment[] = [];
    const docSize: number = state.doc.content.size;
    const stepMaps: ReadonlyArray<RangeStepMap> = (mapping as unknown as { maps: ReadonlyArray<RangeStepMap> }).maps;
    stepMaps.forEach((stepMap: RangeStepMap, index: number): void => {
        const later: Mapping = mapping.slice(index + 1);
        stepMap.forEach((_oldStart: number, _oldEnd: number, newStart: number, newEnd: number): void => {
            const from: number = Math.max(0, Math.min(docSize, later.map(newStart, -1)));
            const to: number = Math.max(from, Math.min(docSize, later.map(newEnd, 1)));
            ranges.push({ kind: 'inline', from, to });
        });
    });

    const schema: { markType: PMMarkType | null; attributeNames: ReadonlySet<string>; blockNodeTypes: ReadonlySet<string> } =
        resolveSchema(state);
    if (!schema.markType) {
        return mergeAdjacent(new Map<string, ThreadAnchor>());
    }

    for (const range of ranges) {
        if (range.kind !== 'inline') {
            continue;
        }
        state.doc.nodesBetween(range.from, range.to, (node: PMNode, pos: number): void => {
            scanInto(node, pos, schema.markType as PMMarkType, schema.attributeNames, schema.blockNodeTypes, mapped);
        });
    }

    return mergeAdjacent(finalizeAnchors(mapped, prev, 'pending'));
}

/**
 * Compares two anchor maps and determines which thread identifiers were
 * added, removed, or retained.
 *
 * @param {ReadonlyMap<string, ThreadAnchor>} prev - The previously tracked anchor collection.
 * @param {ReadonlyMap<string, ThreadAnchor>} next - The updated anchor collection.
 * @returns {object} An object containing the added, removed, and retained thread identifiers.
 * @internal
 */
export function diffAnchors(
    prev: ReadonlyMap<string, ThreadAnchor>,
    next: ReadonlyMap<string, ThreadAnchor>
): { removed: readonly string[]; added: readonly string[]; kept: readonly string[] } {
    const removed: string[] = [];
    const kept: string[] = [];
    prev.forEach((_value: ThreadAnchor, id: string): void => {
        if (next.has(id)) {
            kept.push(id);
        } else {
            removed.push(id);
        }
    });
    const added: string[] = [];
    next.forEach((_value: ThreadAnchor, id: string): void => {
        if (!prev.has(id)) {
            added.push(id);
        }
    });
    return { removed, added, kept };
}
