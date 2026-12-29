/**
 * PM-free anchor model.
 *
 * The anchor of a comment thread is the place in the document that the
 * thread refers to. Inline anchors cover a text range; block anchors
 * cover a whole block node. The `commentThread` mark carries the thread id
 * for inline anchors; the `commentThreads` block attribute holds the id
 * list for block anchors.
 *
 * The model is intentionally PM-free: positions are plain numbers and the
 * block anchor carries `nodeType` instead of a live PM node reference.
 * The adapter layer in `adapters/` is the only place that derives this
 * model from a PM document.
 */

/**
 * A single segment of a thread's anchor.
 *
 * - `inline` covers a character range (PM `from` / `to`).
 * - `block` points at a block node (PM `pos` of the block, plus its type
 *   name so the adapter does not need a PM node to identify it).
 *
 * @hidden
 */
export type AnchorSegment =
    | { readonly kind: 'inline'; readonly from: number; readonly to: number }
    | { readonly kind: 'block'; readonly pos: number; readonly nodeType: string };

/**
 * State of an anchor relative to the thread data that owns it.
 *
 * - `attached` — the anchor is present in the document and the thread
 *   data exists.
 * - `orphaned` — the anchor was removed by an edit; the thread data is
 *   kept (the `orphanPolicy` decides what to do with it).
 * - `undone` — the anchor was removed by undoing the thread's own
 *   creation; the thread is hidden and restored on redo.
 * - `dangling` — the anchor is present in the document but no thread
 *   data or tombstone exists for the id.
 * - `pending` — the anchor is present but the thread data has not
 *   finished loading from the provider.
 *
 * @public
 */
export type AnchorState = 'attached' | 'orphaned' | 'undone' | 'dangling' | 'pending';

/**
 * Whether the thread is anchored to a content range or to the whole
 * document.
 *
 * @hidden
 */
export type AnchorKind = 'content' | 'document';

/**
 * A thread's anchor in PM-free form.
 *
 * `segments` are kept in document order; `segments[0]` is the primary
 * segment used for selection and scroll-into-view.
 *
 * @public
 */
export interface ThreadAnchor {
    /**
     * Id of the thread the anchor belongs to.
     *
     * @hidden
     */
    readonly threadId: string;
    /**
     * Whether the anchor covers a content range or the whole document.
     *
     * @hidden
     */
    readonly kind: AnchorKind;
    /**
     * The anchored ranges or blocks, in document order.
     *
     * @hidden
     */
    readonly segments: readonly AnchorSegment[];
    /**
     * Text the anchor covered when it was created.
     *
     * @hidden
     */
    readonly quote?: string;
    /** Whether the anchor is attached, orphaned or otherwise out of sync with the document. */
    readonly state: AnchorState;
}
