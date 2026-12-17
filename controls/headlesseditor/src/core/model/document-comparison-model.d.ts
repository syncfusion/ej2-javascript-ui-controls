
/**
* One difference between two documents.
*
* @public
*/

export interface DocumentChangeModel {
    /** Id unique within one comparison, in document order (`c1`, `c2`, ...). Matches `data-vh-change` in `html`. */
    id: string;
    /** What the change does. */
    kind: DocumentChangeKind;
    /** Start of the changed range in the newer document. Equals `to` for a pure deletion. */
    from: number;
    /** End of the changed range in the newer document. */
    to: number;
    /** Start of the changed range in the older document. Equals `toBefore` for a pure insertion. */
    fromBefore: number;
    /** End of the changed range in the older document. */
    toBefore: number;
    /** Text added or changed in the newer document. Empty for a pure deletion. */
    text: string;
    /** Text removed from the older document. Empty for a pure insertion. */
    removedText: string;
}

/**
* Result of comparing two documents.
*
* @public
*/

export interface DocumentComparisonModel {
    /** True when the documents have no difference the comparison tracks. */
    identical: boolean;
    /** Changes in document order. */
    changes: readonly DocumentChange[];
    /**
    * HTML of the newer document with every change wrapped in
    * `<span class="e-vh-change e-vh-{kind}" data-vh-change="{id}" data-vh-kind="{kind}">`.
    * Removed content is rendered inline, before the content that replaced it, with kind `delete`.
    * Content inside nodes that allow no marks (such as a code block) is listed in `changes`
    * but not wrapped.
    */
    html: string;
}

/**
* Options for `HeadlessEditor.compareDocuments()`.
*
* @public
*/

export interface CompareDocumentsOptionsModel {
    /**
    * Mark names that do not count as a formatting change, for example `commentThread`.
    * The marks are still rendered in `html`.
    */
    ignoreMarks?: readonly string[];
    /**
    * Node attribute names that do not count as a block change. `id` is always ignored.
    */
    ignoreAttributes?: readonly string[];
}

