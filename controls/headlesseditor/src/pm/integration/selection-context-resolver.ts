import {
    PMCellSelection,
    PMEditorState,
    PMMark,
    PMNode,
    PMResolvedPos,
    NodeSelection,
    TextSelection,
    PMSelection
} from '../pm-guard';
import { SelectionContext, SelectionMark, SelectionNode } from '../../core/model/selection-context';

/**
 * Node types that are structural implementation details.
 */
const SKIPPED_CONTEXT_NODES: Set<string> = new Set<string>([
    'listItem',
    'taskItem',
    'tableCell',
    'tableRow',
    'collapsibleHeader',
    'collapsibleBody'
]);

/**
 * Node types whose `SelectionNode` emission carries a `listDepth` value.
 */
const LIST_NODE_TYPES: Set<string> = new Set<string>([
    'bulletList',
    'orderedList',
    'taskList'
]);

interface RangeMarkState {
    markedInlineNodeCount: number;
    allAttributesMatch: boolean;
}

/**
 * Converts the current PM selection into the PM-free context exposed by the editor.
 */
export class SelectionContextResolver {
    /**
     * Resolves marks and the focused structural node for the current selection.
     *
     * @param {PMEditorState} pmState - The current ProseMirror editor state.
     * @returns {SelectionContext} PM-free marks and focused structural node.
     */
    public resolve(pmState: PMEditorState): SelectionContext {
        const selection: PMSelection = pmState.selection;

        if (selection instanceof PMCellSelection) {
            return {
                marks: [],
                node: this.resolveCellNode(selection.$from)
            };
        }

        if (selection instanceof NodeSelection) {
            return {
                marks: [],
                node: this.resolveNodeSelection(selection, pmState.doc)
            };
        }

        if (!(selection instanceof TextSelection)) {
            return this.emptyContext();
        }

        return {
            marks: this.resolveMarks(pmState),
            node: this.resolveTextNode(selection, pmState.doc)
        };
    }

    /**
     * Resolves marks that begin at the selection start and determines their range state.
     *
     * @param {PMEditorState} pmState - The current ProseMirror editor state.
     * @returns {SelectionMark[]} Selection-start marks with active or mixed state.
     */
    private resolveMarks(pmState: PMEditorState): SelectionMark[] {
        const selection: PMSelection = pmState.selection;

        const startMarksByType: Map<string, PMMark> = new Map<string, PMMark>();
        if (selection.from === selection.to) {
            selection.$from.marks().forEach((mark: PMMark): void => {
                startMarksByType.set(mark.type.name, mark);
            });

            // Include stored marks because they represent the formatting that will be applied
            // when typing at a cursor position.
            if (pmState.storedMarks) {
                pmState.storedMarks.forEach((mark: PMMark): void => {
                    startMarksByType.set(mark.type.name, mark);
                });
            }
        } else {
            // Resolve range-start marks from the first selected text node rather than
            // $from.marks(), whose result depends on mark inclusivity at boundaries.
            let foundSelectionStartNode: boolean = false;
            pmState.doc.nodesBetween(selection.from, selection.to, (node: PMNode): boolean => {
                if (!node.isInline || (node.isLeaf && !node.isText)) { return true; }
                if (!foundSelectionStartNode) {
                    node.marks.forEach((mark: PMMark): void => {
                        startMarksByType.set(mark.type.name, mark);
                    });
                    foundSelectionStartNode = true;
                }
                return false;
            });
        }
        const startMarks: PMMark[] = Array.from(startMarksByType.values());

        if (startMarks.length === 0) {
            return [];
        }

        // A cursor selection has no range to compare, so all marks at the cursor are active.
        if (selection.from === selection.to) {
            return startMarks.map((mark: PMMark): SelectionMark => this.toSelectionMark(mark, 'active'));
        }

        const rangeMarkStates: Map<string, RangeMarkState> = new Map<string, RangeMarkState>();
        startMarks.forEach((mark: PMMark): void => {
            rangeMarkStates.set(mark.type.name, {
                markedInlineNodeCount: 0,
                allAttributesMatch: true
            });
        });

        let inlineNodeCount: number = 0;

        // Inspect the selected inline content once to determine whether each start mark
        // is applied consistently across the complete selection.
        pmState.doc.nodesBetween(selection.from, selection.to, (node: PMNode): void => {
            // Ignore block nodes and inline atom nodes because they do not represent
            // editable inline text formatting.
            if (!node.isInline || (node.isLeaf && !node.isText)) {
                return;
            }

            inlineNodeCount++;
            // Count how many inline nodes contain each mark and verify their attributes.
            node.marks.forEach((mark: PMMark): void => {
                const state: RangeMarkState | undefined = rangeMarkStates.get(mark.type.name);
                const startMark: PMMark | undefined = startMarksByType.get(mark.type.name);
                if (state && startMark) {
                    state.markedInlineNodeCount++;
                    if (!this.attributesEqual(startMark.attrs, mark.attrs)) {
                        state.allAttributesMatch = false;
                    }
                }
            });
        });

        return startMarks.map((startMark: PMMark): SelectionMark => {
            const state: RangeMarkState = rangeMarkStates.get(startMark.type.name);
            // A mark is mixed when it is missing from part of the selection or when
            // the same mark has different attributes within the selection.
            const isMixed: boolean = inlineNodeCount === 0
                || state.markedInlineNodeCount < inlineNodeCount
                || !state.allAttributesMatch;
            return this.toSelectionMark(startMark, isMixed ? 'mixed' : 'active');
        });
    }

    /**
     * Resolves the focused node and its relevant structural ancestors for a text selection.
     *
     * The chain returned in `node.parent` always reflects the structural ancestors of
     * the position where the selection starts, even when the selection ends in a
     * different structural node. The `state` flag on every node in the chain is set to
     * `'mixed'` when the selection spans multiple structural nodes.
     *
     * @param {TextSelection} selection - The current text selection.
     * @param {PMNode} doc - The current ProseMirror document.
     * @returns {SelectionNode | null} The focused node with its ancestor chain, or `null`.
     */
    private resolveTextNode(selection: TextSelection, doc: PMNode): SelectionNode | null {
        const start: PMResolvedPos = doc.resolve(selection.from);
        const end: PMResolvedPos = doc.resolve(selection.to);

        // A selection is mixed only when it spans multiple structural nodes. Cursor
        // selections and intra-block selections are always active because the entire
        // selection is contained within the deepest block at the start position.
        const isMixed: boolean = selection.from !== selection.to
            && start.node(start.depth) !== end.node(end.depth);

        const nodes: SelectionNode[] = [];
        this.appendContentAndAncestors(nodes, start, start.depth);

        if (nodes.length === 0) {
            return null;
        }

        const state: 'active' | 'mixed' = isMixed ? 'mixed' : 'active';
        for (const node of nodes) {
            node.state = state;
        }

        return nodes[0];
    }

    /**
     * Appends the deepest content node followed by its relevant structural
     * ancestors. Used for text selections where the consumer expects to see
     * the block as the first entry, with each subsequent entry being the next
     * ancestor in the structural chain.
     *
     * @param {SelectionNode[]} nodes - The output node list (mutated in place).
     * @param {PMResolvedPos} resolved - The resolved selection position.
     * @param {number} fromDepth - The deepest ancestor depth to inspect (typically `start.depth`).
     * @returns {void}
     */
    private appendContentAndAncestors(
        nodes: SelectionNode[],
        resolved: PMResolvedPos,
        fromDepth: number
    ): void {
        for (let depth: number = fromDepth; depth > 0; depth--) {
            const node: PMNode = resolved.node(depth);
            if (this.isRelevantAncestor(node)) {
                nodes.push(this.toSelectionNode(node, resolved, depth));
            }
        }
        this.linkParents(nodes);
    }

    /**
     * Resolves the selected atom and its relevant structural ancestors.
     *
     * @param {NodeSelection} selection - The current node selection.
     * @param {PMNode} doc - The current ProseMirror document.
     * @returns {SelectionNode | null} The selected node followed by relevant ancestors, or `null`.
     */
    private resolveNodeSelection(selection: NodeSelection, doc: PMNode): SelectionNode | null {
        // Get the actual node selected by the node selection position.
        const selectedNode: PMNode | null = doc.nodeAt(selection.from);
        if (!selectedNode) {
            return null;
        }

        const resolved: PMResolvedPos = doc.resolve(selection.from);
        // For a NodeSelection, $from.depth is the depth of the parent context, so the
        // selected node itself lives one level deeper at `resolved.depth + 1`.
        const head: SelectionNode = this.toSelectionNode(selectedNode, resolved, resolved.depth + 1);
        head.state = 'active';

        // Include relevant structural ancestors so the context contains both the
        // selected node and its surrounding block structure.
        const nodes: SelectionNode[] = [head];
        this.appendRelevantAncestors(nodes, resolved, resolved.depth);
        for (let i: number = 1; i < nodes.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            nodes[i].state = 'active';
        }
        return head;
    }

    /**
     * Resolves the containing table for a cell selection.
     *
     * @param {PMResolvedPos} resolved - The resolved anchor position.
     * @returns {SelectionNode | null} The containing table, or `null` when no table is found.
     */
    private resolveCellNode(resolved: PMResolvedPos): SelectionNode | null {
        // Walk upward from the selected cell to find its containing table.
        for (let depth: number = resolved.depth; depth > 0; depth--) {
            const node: PMNode = resolved.node(depth);
            if (node.type.name === 'table') {
                const tableNode: SelectionNode = this.toSelectionNode(node, resolved, depth);
                tableNode.state = 'active';
                return tableNode;
            }
        }
        return null;
    }

    /**
     * Appends relevant block-group ancestors to an already resolved node list.
     *
     * The list is built bottom-up: the first emission in `nodes` is the
     * deepest ancestor, the last is the outermost (closest to the document
     * root). Filtered wrapper nodes (`listItem`, `taskItem`, `tableCell`,
     * `tableRow`, `collapsibleHeader`, `collapsibleBody`) are skipped so
     * the consumer sees the structural context, not the implementation
     * details.
     *
     * @param {SelectionNode[]} nodes - The output node list.
     * @param {PMResolvedPos} resolved - The resolved selection position.
     * @param {number} fromDepth - The first ancestor depth to inspect.
     * @returns {void}
     */
    private appendRelevantAncestors(
        nodes: SelectionNode[],
        resolved: PMResolvedPos,
        fromDepth: number
    ): void {
        // Walk from the current position toward the document root and collect only
        // ancestors that represent meaningful block-level editor context.
        for (let depth: number = fromDepth; depth > 0; depth--) {
            const node: PMNode = resolved.node(depth);
            if (this.isRelevantAncestor(node)) {
                nodes.push(this.toSelectionNode(node, resolved, depth));
            }
        }
        this.linkParents(nodes);
    }

    /**
     * Wires up the `parent` back-references in a `nodes` array built
     * bottom-up by {@link appendContentAndAncestors} or
     * {@link appendRelevantAncestors}. The array order is deepest-first
     * (closest to the cursor at index 0, outermost at the end), so
     * `nodes[i].parent` is set to `nodes[i + 1]` (the structurally nearer
     * ancestor), and the last entry's `parent` is `undefined`.
     *
     * @param {SelectionNode[]} nodes - The output node list (mutated in place).
     * @returns {void}
     */
    private linkParents(nodes: SelectionNode[]): void {
        for (let i: number = 0; i < nodes.length - 1; i++) {
            // eslint-disable-next-line security/detect-object-injection
            nodes[i].parent = nodes[i + 1];
        }
    }

    /**
     * Determines whether a node represents a meaningful structural context.
     *
     * @param {PMNode} node - The candidate ancestor node.
     * @returns {boolean} `true` when the node belongs to the block group.
     */
    private isRelevantAncestor(node: PMNode): boolean {
        // Skip internal wrapper nodes because they are implementation details and
        if (SKIPPED_CONTEXT_NODES.has(node.type.name)) {
            return false;
        }
        // Only expose nodes that belong to the block group as structural contexts.
        const group: string = (node.type.spec as { group?: string }).group ?? '';
        return group.split(' ').indexOf('block') !== -1;
    }

    /**
     * Converts a ProseMirror mark into the public mark context shape.
     *
     * @param {PMMark} mark - The ProseMirror mark.
     * @param {'active' | 'mixed'} state - The resolved toolbar state.
     * @returns {SelectionMark} A PM-free mark context.
     */
    private toSelectionMark(mark: PMMark, state: 'active' | 'mixed'): SelectionMark {
        return {
            type: mark.type.name,
            attrs: { ...mark.attrs },
            state
        };
    }

    /**
     * Converts a ProseMirror node into the public node context shape.
     *
     * For list-shaped nodes (`bulletList`, `orderedList`, `taskList`),
     * `listDepth` is computed by counting list-type ancestors strictly above
     * the node in the resolved-position chain. For all other node types,
     * `listDepth` is absent from the emitted object so consumers can rely
     * on the property's mere presence to recognise a list-shaped emission.
     *
     * The `parent` back-reference is wired in a separate pass by
     * {@link linkParents} after the whole array is built, so this method
     * does not need to know about the surrounding context.
     *
     * @param {PMNode} node - The ProseMirror node.
     * @param {PMResolvedPos} resolved - The resolved position used to compute `listDepth`.
     * @param {number} depth - The depth of `node` inside the resolved-position chain.
     * @returns {SelectionNode} A PM-free node context.
     */
    private toSelectionNode(node: PMNode, resolved: PMResolvedPos, depth: number): SelectionNode {
        const selectionNode: SelectionNode = {
            type: node.type.name,
            attrs: { ...node.attrs },
            state: 'active'
        };
        if (LIST_NODE_TYPES.has(node.type.name)) {
            selectionNode.listDepth = this.computeListDepth(resolved, depth);
        }
        return selectionNode;
    }

    /**
     * Computes the structural nesting depth of a list node within the
     * resolved-position chain. Walks the ancestors above the node and counts
     * the list-type entries.
     *
     * The result is the zero-based nesting index: `0` for the outermost list,
     * `1` for the first nested list, and so on. The walk is bounded by the
     * depth of the resolved position — not a full document traversal.
     *
     * @param {PMResolvedPos} resolved - The resolved position.
     * @param {number} depth - The depth of the list node inside the resolved-position chain.
     * @returns {number} The zero-based structural nesting index.
     */
    private computeListDepth(resolved: PMResolvedPos, depth: number): number {
        let listDepth: number = 0;
        for (let d: number = depth - 1; d > 0; d--) {
            if (LIST_NODE_TYPES.has(resolved.node(d).type.name)) {
                listDepth++;
            }
        }
        return listDepth;
    }

    /**
     * Compares mark attributes using shallow normalized attribute values.
     *
     * @param {Record<string, unknown>} first - The first attribute object.
     * @param {Record<string, unknown>} second - The second attribute object.
     * @returns {boolean} `true` when both attribute objects are equivalent.
     */
    private attributesEqual(first: Record<string, unknown>, second: Record<string, unknown>): boolean {
        const firstKeys: string[] = Object.keys(first);
        const secondKeys: string[] = Object.keys(second);
        if (firstKeys.length !== secondKeys.length) {
            return false;
        }
        return firstKeys.every((key: string): boolean => first[`${key}`] === second[`${key}`]);
    }

    /**
     * Creates the standard empty result for unsupported or invalid selections.
     *
     * @returns {SelectionContext} An empty selection context.
     */
    private emptyContext(): SelectionContext {
        return { marks: [], node: null };
    }
}
