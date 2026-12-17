/**
 * Restore filter.
 *
 * Version History restores a snapshot taken at some earlier time. The snapshot can carry comment
 * anchors of threads that were deleted since, or that never existed in this document. Comments knows how
 * its anchors are stored, so it also knows how to take them out: a `commentThread` mark on text and inline
 * atoms, and thread ids in the `commentThreads` attribute of block nodes. The Collaboration extension
 * decides which thread ids are valid and calls this function with them.
 *
 * @hidden
 */
import type { EditorNode, DocumentRoot } from '../../../core/model/editor-node';
import type { Mark } from '../../../core/model/mark';

const MARK_NAME: string = 'commentThread';

/**
 * Removes the anchors of unknown threads from a list of marks.
 *
 * @param {Mark[]} marks Marks of one node.
 * @param {ReadonlySet<string>} valid Thread ids whose anchors stay.
 * @returns {Mark[]} The same array when nothing was removed, otherwise a filtered copy.
 */
function filterMarks(marks: Mark[], valid: ReadonlySet<string>): Mark[] {
    const kept: Mark[] = marks.filter((mark: Mark): boolean => {
        if (mark.type !== MARK_NAME) {
            return true;
        }
        const id: unknown = mark.attrs['threadId'];
        return typeof id === 'string' && valid.has(id.trim());
    });
    return kept.length === marks.length ? marks : kept;
}

/**
 * Removes the thread ids that are not valid from the `commentThreads` attribute.
 *
 * @param {object} attrs Attributes of one node.
 * @param {ReadonlySet<string>} valid Thread ids whose anchors stay.
 * @returns {object} The same object when nothing was removed, otherwise a copy. The attribute is dropped when no id is left.
 */
function filterAttributes(attrs: Record<string, unknown>, valid: ReadonlySet<string>): Record<string, unknown> {
    const raw: unknown = attrs['commentThreads'];
    if (typeof raw !== 'string' || raw.trim().length === 0) {
        return attrs;
    }
    const ids: string[] = raw.trim().split(/\s+/);
    const kept: string[] = ids.filter((id: string): boolean => valid.has(id));
    if (kept.length === ids.length) {
        return attrs;
    }
    const next: Record<string, unknown> = Object.assign({}, attrs);
    if (kept.length === 0) {
        delete next['commentThreads'];
    } else {
        next['commentThreads'] = kept.join(' ');
    }
    return next;
}

/**
 * Copies a node with its anchors filtered. A node and a subtree that carry no stale anchor are shared, not copied.
 *
 * @param {EditorNode} node The node to filter.
 * @param {ReadonlySet<string>} valid Thread ids whose anchors stay.
 * @returns {EditorNode} The same node when nothing changed in its subtree, otherwise a copy.
 */
function filterNode(node: EditorNode, valid: ReadonlySet<string>): EditorNode {
    const marks: Mark[] = filterMarks(node.marks, valid);
    const attrs: Record<string, unknown> = filterAttributes(node.attrs, valid);
    let childrenChanged: boolean = false;
    const children: EditorNode[] = node.children.map((child: EditorNode): EditorNode => {
        const next: EditorNode = filterNode(child, valid);
        childrenChanged = childrenChanged || next !== child;
        return next;
    });
    if (marks === node.marks && attrs === node.attrs && !childrenChanged) {
        return node;
    }
    return Object.assign({}, node, { marks, attrs, children: childrenChanged ? children : node.children });
}

/**
 * Returns a copy of the document without the comment anchors of threads outside `validThreadIds`.
 * Pure: the input is never changed, and a document with nothing to remove is returned as it is.
 *
 * @param {DocumentRoot} document The document to filter, for example a Version History snapshot.
 * @param {ReadonlySet<string>} validThreadIds Ids of the threads whose anchors stay.
 * @returns {DocumentRoot} The filtered document.
 * @hidden
 */
export function filterDocumentAnchors(document: DocumentRoot, validThreadIds: ReadonlySet<string>): DocumentRoot {
    return filterNode(document, validThreadIds) as DocumentRoot;
}
