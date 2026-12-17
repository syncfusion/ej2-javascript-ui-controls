/**
 * Result types of `HeadlessEditor.compareDocuments()`.
 *
 * PM-free: positions are editor document offsets, content is plain text and HTML.
 */

/**
 * What a change does.
 *
 * - `insert` - content only in the newer document.
 * - `delete` - content only in the older document.
 * - `replace` - content removed and other content added at the same place.
 * - `format` - same text, different marks (for example bold added).
 * - `block` - same text, different block (type or attributes), or an empty block added or removed.
 *
 * @public
 */
export type DocumentChangeKind = 'insert' | 'delete' | 'replace' | 'format' | 'block';

/**
 * One difference between two documents.
 *
 * @public
 */
export interface DocumentChange {
    /** Id unique within one comparison, in document order (`c1`, `c2`, ...). Matches `data-vh-change` in `html`. */
    readonly id: string;
    /** What the change does. */
    readonly kind: DocumentChangeKind;
    /** Start of the changed range in the newer document. Equals `to` for a pure deletion. */
    readonly from: number;
    /** End of the changed range in the newer document. */
    readonly to: number;
    /** Start of the changed range in the older document. Equals `toBefore` for a pure insertion. */
    readonly fromBefore: number;
    /** End of the changed range in the older document. */
    readonly toBefore: number;
    /** Text added or changed in the newer document. Empty for a pure deletion. */
    readonly text: string;
    /** Text removed from the older document. Empty for a pure insertion. */
    readonly removedText: string;
}

/**
 * Result of comparing two documents.
 *
 * @public
 */
export interface DocumentComparison {
    /** True when the documents have no difference the comparison tracks. */
    readonly identical: boolean;
    /** Changes in document order. */
    readonly changes: readonly DocumentChange[];
    /**
     * HTML of the newer document with every change wrapped in
     * `<span class="e-vh-change e-vh-{kind}" data-vh-change="{id}" data-vh-kind="{kind}">`.
     * Removed content is rendered inline, before the content that replaced it, with kind `delete`.
     * Content inside nodes that allow no marks (such as a code block) is listed in `changes`
     * but not wrapped.
     */
    readonly html: string;
}

/**
 * Options for `HeadlessEditor.compareDocuments()`.
 *
 * @public
 */
export interface CompareDocumentsOptions {
    /**
     * Mark names that do not count as a formatting change, for example `commentThread`.
     * The marks are still rendered in `html`.
     */
    readonly ignoreMarks?: readonly string[];
    /**
     * Node attribute names that do not count as a block change. `id` is always ignored.
     */
    readonly ignoreAttributes?: readonly string[];
}
