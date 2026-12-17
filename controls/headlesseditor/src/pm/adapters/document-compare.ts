/**
 * Compares two ProseMirror documents of one schema and renders the newer one
 * with the changes marked.
 *
 * Pure: builds detached documents and a private schema copy. Never touches an
 * editor state, a view, a plugin or the event bus.
 *
 * @hidden
 */

import {
    PMChange, PMChangeSet, PMDOMSerializer, PMMark, PMNode, PMSchema, PMSlice, PMTokenEncoder,
    ReplaceStep, StepMap, Transform
} from '../pm-guard';
import type { MarkSpec } from '../pm-guard';
import type {
    CompareDocumentsOptions, DocumentChange, DocumentChangeKind, DocumentComparison
} from '../../core/model/document-comparison';

/** Mark added to the private schema copy to wrap changes in the rendered HTML. */
const CHANGE_MARK: string = 'headlessDocumentChange';

/** Working record before ids are assigned. */
interface RawChange {
    kind: DocumentChangeKind;
    fromA: number;
    toA: number;
    fromB: number;
    toB: number;
}

/**
 * Compares `before` with `after` and renders `after` with the changes marked.
 *
 * @param {PMSchema} schema - Schema both documents belong to.
 * @param {PMNode} before - Older document.
 * @param {PMNode} after - Newer document.
 * @param {CompareDocumentsOptions} [options] - Marks and attributes to ignore.
 * @returns {DocumentComparison} Changes and annotated HTML.
 * @hidden
 */
export function compareDocumentNodes(
    schema: PMSchema,
    before: PMNode,
    after: PMNode,
    options?: CompareDocumentsOptions
): DocumentComparison {
    const raw: RawChange[] = detectChanges(before, after, options);
    const changes: DocumentChange[] = raw.map((c: RawChange, index: number): DocumentChange => ({
        id: 'c' + String(index + 1),
        kind: c.kind,
        from: c.fromB,
        to: c.toB,
        fromBefore: c.fromA,
        toBefore: c.toA,
        text: c.toB > c.fromB ? after.textBetween(c.fromB, c.toB, '\n') : '',
        removedText: c.toA > c.fromA ? before.textBetween(c.fromA, c.toA, '\n') : ''
    }));
    return {
        identical: changes.length === 0,
        changes,
        html: render(schema, before, after, changes)
    };
}

/**
 * Detects changes with prosemirror-changeset over one full-document replace step.
 * The token encoder counts marks and block attributes, so formatting-only and
 * block-only edits are reported too.
 *
 * @param {PMNode} before - Older document.
 * @param {PMNode} after - Newer document.
 * @param {CompareDocumentsOptions} [options] - Marks and attributes to ignore.
 * @returns {RawChange[]} Changes in document order.
 */
function detectChanges(before: PMNode, after: PMNode, options?: CompareDocumentsOptions): RawChange[] {
    const ignoredMarks: string[] = options && options.ignoreMarks ? options.ignoreMarks.slice() : [];
    const ignoredAttrs: string[] = ['id'].concat(options && options.ignoreAttributes ? options.ignoreAttributes.slice() : []);
    const encoder: PMTokenEncoder<string | number> = {
        encodeCharacter: (char: number, marks: readonly PMMark[]): string | number => {
            const kept: PMMark[] = marks.filter((m: PMMark): boolean => ignoredMarks.indexOf(m.type.name) === -1);
            return kept.length === 0 ? char : char + '|' + kept.map(markKey).sort().join(',');
        },
        encodeNodeStart: (node: PMNode): string => '<' + node.type.name + attrKey(node.attrs, ignoredAttrs),
        encodeNodeEnd: (node: PMNode): string => '>' + node.type.name,
        compareTokens: (a: string | number, b: string | number): boolean => a === b
    };
    const step: ReplaceStep = new ReplaceStep(0, before.content.size, new PMSlice(after.content, 0, 0));
    const maps: StepMap[] = [step.getMap()];
    const set: PMChangeSet = PMChangeSet.create(before, undefined, encoder).addSteps(after, maps, null);
    const raw: RawChange[] = set.changes.map((c: PMChange): RawChange => classify(c, before, after));
    return mergeBlockChanges(raw, before, after);
}

/**
 * @param {PMChange} c - One changed range.
 * @param {PMNode} before - Older document.
 * @param {PMNode} after - Newer document.
 * @returns {RawChange} Classified change.
 */
function classify(c: PMChange, before: PMNode, after: PMNode): RawChange {
    const removed: string = c.toA > c.fromA ? before.textBetween(c.fromA, c.toA, '\n') : '';
    const added: string = c.toB > c.fromB ? after.textBetween(c.fromB, c.toB, '\n') : '';
    let kind: DocumentChangeKind;
    if (removed.length > 0 && added.length > 0) {
        kind = removed === added ? (sameInlineParent(before, c.fromA, c.toA) && sameInlineParent(after, c.fromB, c.toB) ? 'format' : 'block') : 'replace';
    } else if (added.length > 0) {
        kind = 'insert';
    } else if (removed.length > 0) {
        kind = 'delete';
    } else {
        kind = 'block';
    }
    return { kind, fromA: c.fromA, toA: c.toA, fromB: c.fromB, toB: c.toB };
}

/**
 * A block edit shows up as boundary tokens, and the end token of one block can
 * merge with the start token of the next. Each block change is split into one
 * change per block it touches, and duplicates are merged, so one edited block
 * is one change.
 *
 * @param {RawChange[]} raw - Classified changes in document order.
 * @param {PMNode} before - Older document.
 * @param {PMNode} after - Newer document.
 * @returns {RawChange[]} Changes in document order.
 */
function mergeBlockChanges(raw: RawChange[], before: PMNode, after: PMNode): RawChange[] {
    const others: RawChange[] = raw.filter((c: RawChange): boolean => c.kind !== 'block');
    const blocks: RawChange[] = [];
    raw.filter((c: RawChange): boolean => c.kind === 'block').forEach((c: RawChange): void => {
        const inA: Array<[number, number]> = blocksIn(before, c.fromA, c.toA);
        const inB: Array<[number, number]> = blocksIn(after, c.fromB, c.toB);
        for (let i: number = 0; i < Math.max(inA.length, inB.length); i++) {
            const a: [number, number] = inA[i as number] || [c.toA, c.toA];
            const b: [number, number] = inB[i as number] || [c.toB, c.toB];
            blocks.push({ kind: 'block', fromA: a[0], toA: a[1], fromB: b[0], toB: b[1] });
        }
    });
    // Keep a block unless another one covers it; of two equal ranges keep the first.
    const kept: RawChange[] = blocks.filter((x: RawChange, i: number): boolean =>
        !blocks.some((o: RawChange, j: number): boolean => j !== i && within(x, o) && (!within(o, x) || j < i)));
    return others.concat(kept).sort((x: RawChange, y: RawChange): number => x.fromB - y.fromB);
}

/**
 * @param {RawChange} inner - Candidate.
 * @param {RawChange} outer - Possible cover.
 * @returns {boolean} True when `outer` covers `inner` in both documents.
 */
function within(inner: RawChange, outer: RawChange): boolean {
    return inner.fromB >= outer.fromB && inner.toB <= outer.toB && inner.fromA >= outer.fromA && inner.toA <= outer.toA;
}

/**
 * Blocks a changed range touches: the textblocks (and block leaves) it overlaps.
 * A range that holds only a container's start or end token (for example a list
 * type change) gives that container.
 *
 * @param {PMNode} doc - Document.
 * @param {number} from - Range start.
 * @param {number} to - Range end.
 * @returns {Array<[number, number]>} Node ranges in document order.
 */
function blocksIn(doc: PMNode, from: number, to: number): Array<[number, number]> {
    const found: Array<[number, number]> = [];
    if (to <= from) {
        return found;
    }
    doc.nodesBetween(from, to, (node: PMNode, pos: number): boolean => {
        if (node.isTextblock || node.isLeaf) {
            found.push([pos, pos + node.nodeSize]);
            return false;
        }
        return true;
    });
    if (found.length === 0) {
        // Only a container token: the container starts at `from` or ends at `to`.
        const starting: PMNode | null = doc.nodeAt(from);
        const closing: PMNode | null = doc.resolve(to).nodeBefore;
        if (starting) {
            found.push([from, from + starting.nodeSize]);
        } else if (closing) {
            found.push([to - closing.nodeSize, to]);
        }
    }
    return found;
}

/**
 * @param {PMNode} doc - Document.
 * @param {number} from - Range start.
 * @param {number} to - Range end.
 * @returns {boolean} True when the range is inline content of one textblock.
 */
function sameInlineParent(doc: PMNode, from: number, to: number): boolean {
    const $from: ReturnType<PMNode['resolve']> = doc.resolve(from);
    const $to: ReturnType<PMNode['resolve']> = doc.resolve(to);
    return $from.sameParent($to) && $from.parent.inlineContent;
}

/**
 * @param {PMMark} mark - Mark.
 * @returns {string} Stable key for the mark type and attributes.
 */
function markKey(mark: PMMark): string {
    return mark.type.name + JSON.stringify(sortedAttrs(mark.attrs, []));
}

/**
 * @param {Record<string, unknown>} attrs - Node attributes.
 * @param {string[]} ignored - Attribute names to leave out.
 * @returns {string} Stable key.
 */
function attrKey(attrs: Record<string, unknown>, ignored: string[]): string {
    return JSON.stringify(sortedAttrs(attrs, ignored));
}

/**
 * @param {Record<string, unknown>} attrs - Attributes.
 * @param {string[]} ignored - Names to leave out.
 * @returns {Array<[string, unknown]>} Sorted entries.
 */
function sortedAttrs(attrs: Record<string, unknown>, ignored: string[]): Array<[string, unknown]> {
    return Object.keys(attrs)
        .filter((k: string): boolean => ignored.indexOf(k) === -1)
        .sort()
        .map((k: string): [string, unknown] => [k, attrs[k as string]]);
}

/**
 * Renders `after` with every change wrapped, and removed content re-inserted
 * before the place it was removed from.
 *
 * @param {PMSchema} schema - Live schema.
 * @param {PMNode} before - Older document.
 * @param {PMNode} after - Newer document.
 * @param {DocumentChange[]} changes - Changes with ids.
 * @returns {string} HTML.
 */
function render(schema: PMSchema, before: PMNode, after: PMNode, changes: readonly DocumentChange[]): string {
    const serializer: (doc: PMNode, s: PMSchema) => string = (doc: PMNode, s: PMSchema): string => {
        const container: HTMLElement = document.createElement('div');
        container.appendChild(PMDOMSerializer.fromSchema(s).serializeFragment(doc.content) as unknown as Node);
        return container.innerHTML;
    };
    if (changes.length === 0) {
        return serializer(after, schema);
    }
    const annotated: PMSchema = annotationSchema(schema);
    const markType: ReturnType<PMSchema['mark']>['type'] = annotated.marks[CHANGE_MARK as string];
    const oldDoc: PMNode = PMNode.fromJSON(annotated, before.toJSON());
    const tr: Transform = new Transform(PMNode.fromJSON(annotated, after.toJSON()));
    // Last change first, so the positions of earlier changes stay valid.
    const ordered: DocumentChange[] = changes.slice().sort((a: DocumentChange, b: DocumentChange): number => b.from - a.from);
    ordered.forEach((c: DocumentChange): void => {
        if (c.to > c.from) {
            tr.addMark(c.from, c.to, markType.create({ id: c.id, kind: c.kind }));
        }
        if ((c.kind === 'delete' || c.kind === 'replace') && c.toBefore > c.fromBefore) {
            try {
                const sizeBefore: number = tr.doc.content.size;
                tr.replace(c.from, c.from, oldDoc.slice(c.fromBefore, c.toBefore));
                tr.addMark(c.from, c.from + (tr.doc.content.size - sizeBefore), markType.create({ id: c.id, kind: 'delete' }));
            } catch {
                // Removed content that cannot be placed here is listed in `changes` only.
            }
        }
    });
    return serializer(tr.doc, annotated);
}

/**
 * Copy of the live schema with one extra mark used only for rendering.
 *
 * @param {PMSchema} schema - Live schema.
 * @returns {PMSchema} Private schema.
 */
function annotationSchema(schema: PMSchema): PMSchema {
    const spec: MarkSpec = {
        attrs: { id: { default: '' }, kind: { default: 'insert' } },
        inclusive: false,
        excludes: '',
        toDOM: (mark: PMMark): [string, Record<string, string>, number] => ['span', {
            'class': 'e-vh-change e-vh-' + String(mark.attrs.kind),
            'data-vh-change': String(mark.attrs.id),
            'data-vh-kind': String(mark.attrs.kind)
        }, 0]
    };
    return new PMSchema({
        nodes: schema.spec.nodes,
        marks: schema.spec.marks.addToEnd(CHANGE_MARK, spec),
        topNode: schema.spec.topNode
    });
}
