/**
 * clear-formatting.ts — removes formatting from the current selection.
 *
 * Clears marks and resets eligible nodes to their default formatting.
 *
 * PM boundary: allowed inside src/commands/builtins/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMMark, PMMarkType, PMTransaction, PMNode, PMNodeType, PMNodeRange, PMResolvedPos, liftTarget} from '../../../pm/pm-guard';

/** Mark types that are never stripped by the default clear-formatting flow. */
const NON_CLEARABLE_MARKS: ReadonlySet<string> = new Set<string>(['link']);

/**
 * Node types excluded from clear formatting.
 *
 * Root, text, atomic, and structural nodes are not modified to
 * prevent invalid document structure or content loss.
 */
const NODE_NAMES_NOT_TO_CLEAR: ReadonlySet<string> = new Set<string>(['document', 'text', 'hard_break', 'horizontalRule', 'image', 'imageInline', 'table']);

/**
 * Returns the default attributes for a node type.
 *
 * @param {PMNodeType} type - Node type.
 * @returns {Object} Default attributes for the node type.
 */
function defaultAttrsForType(type: PMNodeType): { readonly [name: string]: unknown } {
    // Create a node using schema defaults and return its attributes.
    const node: PMNode = type.createAndFill();
    return node ? node.attrs : {};
}

/**
 * Determines the default node type for the current position.
 *
 * @param {PMResolvedPos} $pos - Current resolved position.
 * @returns {PMNodeType | null} Default node type, if available.
 */
function resolveDefaultType($pos: PMResolvedPos): PMNodeType | null {
    // Get the content rules at the current position.
    const contentMatch: {
        defaultType?: PMNodeType | null;
        matchType?: (type: PMNodeType) => object | null;
    } =
    $pos.parent.contentMatchAt($pos.index()) as { defaultType?: PMNodeType | null };
    // Get the paragraph node type from the schema.
    const paragraphType: PMNodeType | undefined = $pos.parent.type.schema.nodes['paragraph'];
    // Return paragraph if it is allowed here.
    if (paragraphType && contentMatch.matchType && contentMatch.matchType(paragraphType)) {
        return paragraphType;
    }
    // Otherwise return the schema-defined default type.
    return (contentMatch && contentMatch.defaultType) || null;
}

/**
 * Checks whether two attribute objects contain the same values.
 *
 * @param {Object} a - First attribute object.
 * @param {Object} b - Second attribute object.
 * @returns {boolean} True if all attributes match.
 */
function sameAttrs(a: { readonly [name: string]: unknown }, b: { readonly [name: string]: unknown }): boolean {
    const aBag: { readonly [name: string]: unknown } = a;
    const bBag: { readonly [name: string]: unknown } = b;
    // Compare each attribute value.
    for (const key of Object.keys(bBag)) {
        if (aBag[key as string] !== bBag[key as string]) {
            return false;
        }
    }
    // All attributes match.
    return true;
}

/** Optional payload accepted by the `clearFormatting` command. */
export interface ClearFormattingPayload {
    /** Remove inline marks. Defaults to `true`. */
    clearMarks?: boolean;
    /** Normalize eligible block nodes. Defaults to `false`. */
    clearNodes?: boolean;
    /** Whether to remove links that are normally preserved by clear formatting. Defaults to false. */
    ignoreClearable?: boolean;
}

/** Represents a selection range used during clear formatting. */
type ClearFormattingRange = {
    /** Start position of the range. */
    $from: PMResolvedPos;
    /** End position of the range. */
    $to: PMResolvedPos;
};

/**
 * Returns the current selection ranges.
 *
 * @param {PMEditorState} pmState - Editor state.
 * @returns {ReadonlyArray<ClearFormattingRange>} Selection ranges.
 */
function selectionRanges(pmState: PMEditorState): ReadonlyArray<ClearFormattingRange> {
    return (pmState.selection as { ranges?: ReadonlyArray<ClearFormattingRange> }).ranges
        || [{ $from: pmState.selection.$from, $to: pmState.selection.$to }];
}

/**
 * Finds the complete range of the specified mark at the current cursor position.
 *
 * Process:
 * 1. Check whether the mark is active at the cursor.
 * 2. Find the text node containing the cursor.
 * 3. Expand left while adjacent nodes have the same mark.
 * 4. Expand right while adjacent nodes have the same mark.
 * 5. Return the full marked range.
 *
 * @param {PMEditorState} pmState - The editor state being cleared.
 * @param {PMResolvedPos} cursor - The collapsed selection position.
 * @param {PMMarkType} markType - The mark type to locate.
 * @returns {Object|null} The marked range, if present.
 */
function markRangeAtCursor(pmState: PMEditorState, cursor: PMResolvedPos, markType: PMMarkType): { from: number; to: number } | null {
    // Get the parent node containing the cursor.
    const parent: PMNode = cursor.parent;
    // Marks exist only in inline content.
    if (!parent.inlineContent) {
        return null;
    }
    // Get active marks at the cursor. Prefer stored marks if available.
    const cursorMarks: ReadonlyArray<PMMark> = pmState.storedMarks || cursor.marks();
    // Find the requested mark type from the active marks.
    const activeMark: PMMark | undefined = cursorMarks.find((mark: PMMark) => mark.type === markType);
    // Return null if the mark is not active at the cursor.
    if (!activeMark) {
        return null;
    }
    let childOffset: number = 0; // Tracks the current child's start position.
    let startIndex: number = -1; // Index where the marked range starts.
    let endIndex: number = -1; // Index where the marked range ends.
    let startOffset: number = 0; // Start offset of the marked range.
    let endOffset: number = 0; // End offset of the marked range.

    // Find the child node containing the cursor.
    for (let index: number = 0; index < parent.childCount; index++) {
        // Current child node.
        const child: PMNode = parent.child(index);
        // End position of this child.
        const childEnd: number = childOffset + child.nodeSize;
        // Check whether this child has the requested mark.
        const childMark: PMMark | undefined = markType.isInSet(child.marks);
        // Check if the cursor is inside this marked child.
        if (childMark && childMark.eq(activeMark) && childOffset <= cursor.parentOffset && cursor.parentOffset <= childEnd) {
            startIndex = index; // Initial start of the range.
            endIndex = index; // Initial end of the range.
            startOffset = childOffset; // Save start position.
            endOffset = childEnd; // Save end position.
            break;
        }
        // Move to the next child.
        childOffset = childEnd;
    }
    // No matching marked node found at the cursor.
    if (startIndex < 0) {
        return null;
    }
    // Expand the range to the left while adjacent nodes have the same mark.
    for (let index: number = startIndex - 1; index >= 0; index--) {
        // Previous child node.
        const child: PMNode = parent.child(index);
        const childMark: PMMark | undefined = markType.isInSet(child.marks);
        // Stop when the mark does not match.
        if (!childMark || !childMark.eq(activeMark)) {
            break;
        }
        // Include this node in the range.
        startOffset -= child.nodeSize;
    }

    // Expand the range to the right while adjacent nodes have the same mark.
    for (let index: number = endIndex + 1; index < parent.childCount; index++) {
        // Next child node.
        const child: PMNode = parent.child(index);
        const childMark: PMMark | undefined = markType.isInSet(child.marks);
        // Stop when the mark does not match.
        if (!childMark || !childMark.eq(activeMark)) {
            break;
        }
        // Include this node in the range.
        endOffset += child.nodeSize;
    }
    // Convert parent-relative offsets to document positions.
    const contentStart: number = cursor.start();
    // Return the complete marked range.
    return { from: contentStart + startOffset, to: contentStart + endOffset };
}

/**
 * Returns ranges to be used for node clearing.
 *
 * When the selection is a cursor inside a textblock, the range is expanded to cover the entire textblock.
 * Otherwise, the original selection range is preserved.
 *
 * @param {PMEditorState} pmState - The editor state being cleared.
 * @param {ReadonlyArray<ClearFormattingRange>} ranges - Selection ranges.
 * @returns {ReadonlyArray<ClearFormattingRange>} Ranges suitable for node clearing.
 */
function nodeRangesForSelection(pmState: PMEditorState, ranges: ReadonlyArray<ClearFormattingRange>): ReadonlyArray<ClearFormattingRange> {
    // Keep the original range for non-collapsed selections or when the cursor is not inside a textblock.
    return ranges.map((range: ClearFormattingRange) => {
        if (range.$from.pos !== range.$to.pos || !range.$from.parent.isTextblock) {
            return range;
        }
        // Expand a cursor selection to the entire textblock.
        return {
            $from: pmState.doc.resolve(range.$from.start()),
            $to: pmState.doc.resolve(range.$from.end())
        };
    });
}

/**
 * Clears marks from the current selection.
 *
 * For a normal selection, marks are removed from the selected range.
 * For a cursor selection, marks are removed from the entire marked text at the cursor position.
 *
 * @param {PMEditorState} pmState - The editor state being cleared.
 * @param {PMTransaction} transaction - Transaction to update.
 * @param {ReadonlyArray<ClearFormattingRange>} ranges - Selected ranges.
 * @param {ClearFormattingPayload=} payload - Mark-clearing options.
 * @returns {PMTransaction} Updated transaction.
 */
function clearMarksInRanges(pmState: PMEditorState, transaction: PMTransaction, ranges: ReadonlyArray<ClearFormattingRange>,
                            payload?: ClearFormattingPayload): PMTransaction {
    // Whether normally preserved marks (for example, links) should also be cleared.
    const ignoreClearable: boolean = !!(payload && payload.ignoreClearable);
    // Transaction being updated.
    let tr: PMTransaction = transaction;
    // Process each mark type in the schema.
    for (const markName of Object.keys(pmState.schema.marks)) {
        const markType: PMMarkType | undefined = pmState.schema.marks[markName as string];
        // Skip invalid mark types and preserved marks
        if (!markType || (!ignoreClearable && NON_CLEARABLE_MARKS.has(markType.name))) {
            continue;
        }
        // Process each selection range.
        for (const range of ranges) {
            if (range.$from.pos !== range.$to.pos) {
                tr = tr.removeMark(range.$from.pos, range.$to.pos, markType);
                continue;
            }
            // Find the full marked range at the cursor.
            const markRange: { from: number; to: number } | null = markRangeAtCursor(pmState, range.$from, markType);
            // Remove the mark if a range was found.
            if (markRange) {
                tr = tr.removeMark(markRange.from, markRange.to, markType);
            }
            // Clear any stored mark for future typing.
            tr = tr.removeStoredMark(markType);
        }
    }
    // Return the updated transaction.
    return tr;
}

/**
 * Clears node formatting from the selection.
 *
 * - Resets eligible text blocks to their default type.
 * - Removes wrapper nodes when the document schema allows it
 * - Preserves protected nodes such as tables, images, and text nodes.
 *
 * @param {PMEditorState} pmState - The editor state being cleared.
 * @param {PMTransaction} transaction - Transaction to update.
 * @param {ReadonlyArray<ClearFormattingRange>} ranges - Selected ranges.
 * @returns {PMTransaction} Updated transaction.
 */
function clearNodesInRanges(pmState: PMEditorState, transaction: PMTransaction, ranges: ReadonlyArray<ClearFormattingRange>
): PMTransaction {
    // Transaction being updated.
    let tr: PMTransaction = transaction;
    // Process each selection range.
    for (const range of ranges) {
        // Visit all nodes within the range.
        pmState.doc.nodesBetween(range.$from.pos, range.$to.pos, (node: PMNode, pos: number) => {
            // Skip nodes that should not be cleared.
            if (NODE_NAMES_NOT_TO_CLEAR.has(node.type.name) || node.isText) {
                // Continue traversing child nodes
                return true;
            }
            const { doc, mapping } = tr;
            // Map the original position to the current transaction.
            const mappedStart: number = mapping.map(pos, -1);
            const mappedEnd: number = mapping.map(pos + node.nodeSize, 1);
            // Process only valid mapped ranges.
            if (mappedStart >= 0 && mappedEnd > mappedStart) {
                const $mappedFrom: PMResolvedPos = doc.resolve(mappedStart);
                const $mappedTo: PMResolvedPos = doc.resolve(mappedEnd);
                // Get the block range covered by this node.
                const nodeRange: PMNodeRange | null = $mappedFrom.blockRange($mappedTo);
                if (nodeRange) {
                    // Determine whether the node can be lifted.
                    const targetLiftDepth: number | null = liftTarget(nodeRange);
                    // Reset eligible text blocks to their default type.
                    if (node.type.isTextblock) {
                        // Determine the default node type for this position.
                        const defaultType: PMNodeType | null = resolveDefaultType($mappedFrom);
                        // Get the default attributes for that node type.
                        const defaultAttrs: { readonly [name: string]: unknown } | null =
                            defaultType ? defaultAttrsForType(defaultType) : null;
                        // Update the node only when its type or attributes differ.
                        if (defaultType && defaultAttrs &&
                            (defaultType !== node.type || !sameAttrs(node.attrs, defaultAttrs))) {
                            tr = tr.setNodeMarkup(nodeRange.start, defaultType, defaultAttrs);
                        }
                    }
                    // Remove wrapper nodes when lifting is allowed.
                    if (typeof targetLiftDepth === 'number') {
                        tr = tr.lift(nodeRange, targetLiftDepth);
                    }
                }
            }
            // Continue traversing remaining nodes.
            return true;
        });
    }
    // Return the updated transaction.
    return tr;
}

/**
 * Clears formatting from the current selection.
 *
 * Features:
 * - Clears marks by default.
 * - Optionally clears eligible block-level nodes.
 * - Preserves links unless `ignoreClearable` is enabled.
 * - Supports both cursor and range selections.
 * - Converts eligible text blocks (for example, headings and code blocks)
 *   to the default node type allowed by their parent, typically a paragraph.
 * - Lifts eligible wrapper nodes when allowed by the schema.
 * - Does not modify protected nodes such as tables, images, and other atomic nodes.
 * - Resets node attributes when converting to the default node type.
 *
 * Usage:
 * ```ts
 * this.editor.commands.clearFormatting();
 * this.editor.commands.clearFormatting({ clearNodes: true });
 * this.editor.commands.clearFormatting({ clearMarks: false, clearNodes: true });
 * this.editor.commands.clearFormatting({ clearMarks: true, clearNodes: false, ignoreClearable: true });
 * ```
 */
export const clearFormattingCommand: PMCommandInternal<ClearFormattingPayload | void> = {
    name: 'clearFormatting',
    meta: { label: 'Clear Formatting', category: 'formatting' },

    canExecute(ctx: PMCommandContext): boolean {
        // Enable the command when text is selected or the cursor is inside a textblock.
        return !ctx.pmState.selection.empty || ctx.pmState.selection.$from.parent.isTextblock;
    },

    execute(ctx: PMCommandContext, payload?: ClearFormattingPayload): void {
        const pmState: PMEditorState = ctx.pmState;
        const { from, to } = pmState.selection;
        // Nothing to clear when the cursor is outside a textblock.
        if (from === to && !pmState.selection.$from.parent.isTextblock) {
            return;
        }
        // Use default options when no payload is provided.
        const { clearMarks = true, clearNodes = false } = payload ?? {};
        // Exit if neither marks nor nodes should be cleared.
        if (!clearMarks && !clearNodes) {
            return;
        }
        // Get the current selection ranges.
        const ranges: ReadonlyArray<ClearFormattingRange> = selectionRanges(pmState);
        let transaction: PMTransaction = pmState.tr;
        // Clear marks if enabled.
        if (clearMarks) {
            transaction = clearMarksInRanges(pmState, transaction, ranges, payload);
        }
        // Clear nodes if enabled.
        if (clearNodes) {
            transaction = clearNodesInRanges(pmState, transaction, nodeRangesForSelection(pmState, ranges));
        }
        // Apply the changes.
        ctx.dispatch(wrapTransaction(transaction));
    }
};
