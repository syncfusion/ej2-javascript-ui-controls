/**
 * PM-free formatting and structural context for the current selection.
 */
export interface SelectionContext {
    /**
     * Gets the formatting marks applied to the current selection.
     * The state indicates whether the mark is active across the entire selection
     * or mixed across the selected content.
     */
    marks: SelectionMark[];

    /**
     * Gets the focused structural node associated with the current selection.
     *
     * The node's `parent` chain represents its relevant structural ancestors,
     * walking outward from the focused node. Wrapper implementation nodes
     * (such as `listItem`, `taskItem`, `tableCell`, `tableRow`,
     * `collapsibleHeader`, and `collapsibleBody`) are skipped.
     *
     * `null` when the selection does not focus a structural node (for example,
     * an `AllSelection` or a destroyed editor).
     */
    node: SelectionNode | null;
}

/**
 * Represents a formatting mark in the current selection.
 */
export interface SelectionMark {
    /**
     * Gets the name of the formatting mark.
     */
    type: string;
    /**
     * Gets the attributes associated with the formatting mark.
     */
    attrs: Record<string, unknown>;
    /**
     * Gets the formatting state within the current selection.
     * `active` indicates the mark is consistently applied.
     * `mixed` indicates the mark or its attributes differ within the selection.
     */
    state: 'active' | 'mixed';
}

/**
 * Represents a relevant structural node in the current selection.
 */
export interface SelectionNode {
    /**
     * Gets the name of the structural node type.
     */
    type: string;
    /**
     * Gets the attributes associated with the structural node.
     */
    attrs: Record<string, unknown>;
    /**
     * Gets the selection state relative to the focused node.
     *
     * `active` indicates the selection is contained within the focused node
     * (a cursor, an intra-block selection, or a node selection on this node).
     * `mixed` indicates the selection begins in the focused node and ends in a
     * different structural node.
     */
    state: 'active' | 'mixed';
    /**
     * Nesting depth of this list node within other lists of the same shape.
     *
     * Present only for list-shaped node types: `bulletList`, `orderedList`,
     * and `taskList`. The value is the zero-based nesting index: `0` means
     * the list is a top-level (outermost) list; `1` means it is nested
     * directly inside another list; and so on.
     */
    listDepth?: number;
    /**
     * Reference to the nearest ancestor emission in the same context.
     *
     * The chain formed by `parent` skips filtered wrapper nodes such as
     * `listItem`, `taskItem`, `tableCell`, `tableRow`, `collapsibleHeader`,
     * and `collapsibleBody`
     */
    parent?: SelectionNode;
}
