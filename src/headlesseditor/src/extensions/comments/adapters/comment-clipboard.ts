/**
 * Clipboard behaviour for comments.
 *
 * - A copy or cut inside the editor records which threads were in the slice.
 * - A paste of that same slice is internal: after a cut the marks move with it;
 *   after a copy `onPasteDuplicate` decides (`strip` removes the marks, `keep` and
 *   `merge` keep them).
 * - Any other paste is external and follows `pasteExternal` (`strip` by default).
 *
 * The internal sanitizer only removes scripts, event handlers and unsafe URLs, so
 * `data-comment-thread*` attributes survive an internal paste without an allowance.
 *
 * @hidden
 * @internal
 */
import { PMFragment, PMSlice } from '../../../pm/pm-guard';
import type { PMEditorView, PMMark, PMMarkType, PMNode } from '../../../pm/pm-guard';
import type { CommentsOptions } from '../models/comments-options';

/** What the last copy or cut put on the clipboard. */
interface CopiedThreads {
    readonly kind: 'copy' | 'cut';
    readonly ids: ReadonlySet<string>;
}

/**
 * Applies `fn` to every node of a fragment, children first.
 *
 * @param {PMFragment} fragment Fragment whose nodes are mapped.
 * @param {Function} fn Mapper applied to each node.
 * @returns {PMFragment} A new fragment holding the mapped nodes.
 */
function mapFragment(fragment: PMFragment, fn: (node: PMNode) => PMNode): PMFragment {
    const out: PMNode[] = [];
    fragment.forEach((child: PMNode): void => {
        out.push(fn(child.copy(mapFragment(child.content, fn))));
    });
    return PMFragment.fromArray(out);
}

/**
 * Splits a `commentThreads` attribute value into ids.
 *
 * @param {unknown} value Raw attribute value; non-strings yield an empty list.
 * @returns {string[]} The non-empty whitespace-separated ids.
 */
function splitIds(value: unknown): string[] {
    return typeof value === 'string' ? value.split(/\s+/).filter((part: string): boolean => part.length > 0) : [];
}

/**
 * Collects the thread ids carried by marks and block attributes in a fragment.
 *
 * @param {PMFragment} fragment Fragment scanned for comment marks and block attributes.
 * @param {PMMarkType} markType Comment thread mark type used to recognize inline anchors.
 * @returns {Set<string>} Every thread id found in the fragment.
 */
function collectIds(fragment: PMFragment, markType: PMMarkType | undefined): Set<string> {
    const ids: Set<string> = new Set<string>();
    fragment.descendants((node: PMNode): void => {
        node.marks.forEach((mark: PMMark): void => {
            if (mark.type === markType && typeof mark.attrs['threadId'] === 'string') {
                ids.add(mark.attrs['threadId'] as string);
            }
        });
        splitIds(node.attrs['commentThreads']).forEach((id: string): void => { ids.add(id); });
    });
    return ids;
}

/**
 * Removes every comment mark and block-attribute entry from a slice.
 *
 * @param {PMSlice} slice Slice whose comment anchors are removed.
 * @param {PMMarkType} markType Comment thread mark type used to recognize inline anchors.
 * @returns {PMSlice} A copy of the slice with comment anchors stripped.
 */
function stripComments(slice: PMSlice, markType: PMMarkType | undefined): PMSlice {
    const content: PMFragment = mapFragment(slice.content, (node: PMNode): PMNode => {
        let next: PMNode = node;
        if (markType && node.marks.some((mark: PMMark): boolean => mark.type === markType)) {
            next = next.mark(next.marks.filter((mark: PMMark): boolean => mark.type !== markType));
        }
        if (splitIds(next.attrs['commentThreads']).length > 0) {
            next = next.type.create({ ...next.attrs, commentThreads: '' }, next.content, next.marks);
        }
        return next;
    });
    return new PMSlice(content, slice.openStart, slice.openEnd);
}

/**
 * Builds the plugin props that implement the clipboard rules. The returned
 * object is spread into the comments plugin's `props`.
 *
 * @param {object} options Clipboard policy options.
 * @param {Function} options.onPasteDuplicate Policy invoked when a copy is pasted again.
 * @param {Function} options.pasteExternal Policy invoked when externally pasted content contains comments.
 * @returns {object} Plugin props providing `transformPasted` and `handleDOMEvents`.
 * @internal
 */
export function createCommentClipboardProps(options: Pick<CommentsOptions, 'onPasteDuplicate' | 'pasteExternal'>): {
    transformPasted(slice: PMSlice, view: PMEditorView): PMSlice;
    handleDOMEvents: Record<string, (view: PMEditorView) => boolean>;
} {
    let copied: CopiedThreads | null = null;

    const record: (view: PMEditorView, kind: 'copy' | 'cut') => boolean = (view: PMEditorView, kind: 'copy' | 'cut'): boolean => {
        const { from, to, empty } = view.state.selection;
        const markType: PMMarkType | undefined = view.state.schema.marks['commentThread'];
        copied = empty ? null : { kind, ids: collectIds(view.state.doc.slice(from, to).content, markType) };
        return false;
    };

    return {
        handleDOMEvents: {
            copy: (view: PMEditorView): boolean => record(view, 'copy'),
            cut: (view: PMEditorView): boolean => record(view, 'cut')
        },
        transformPasted(slice: PMSlice, view: PMEditorView): PMSlice {
            const markType: PMMarkType | undefined = view.state.schema.marks['commentThread'];
            const ids: Set<string> = collectIds(slice.content, markType);
            if (ids.size === 0) {
                return slice;
            }
            const last: CopiedThreads | null = copied;
            const internal: boolean = last !== null && Array.from(ids).every((id: string): boolean => last.ids.has(id));
            if (internal) {
                // A cut moves the anchor with the text; a copy follows `onPasteDuplicate`.
                return last!.kind === 'copy' && options.onPasteDuplicate === 'strip'
                    ? stripComments(slice, markType)
                    : slice;
            }
            return options.pasteExternal === 'keep' ? slice : stripComments(slice, markType);
        }
    };
}
