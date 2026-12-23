/**
 * insert-content.ts — `insertContent` and `insertContentAt`.
 *
 * `insertContent` inserts at the current selection (an expanded selection is
 * replaced). `insertContentAt` inserts at an explicit document position or
 * replaces an explicit `{ from, to }` range, independent of the selection.
 *
 * Both share `createContentSlice` for HTML / Markdown / plain-text / JSON
 * parsing and dispatch exactly one transaction. Invalid input, out-of-bounds
 * positions, and content that cannot fit the target are rejected without
 * dispatching.
 *
 * PM boundary: allowed inside src/commands/builtins/.
 */
import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMNode, PMResolvedPos, PMSlice, PMTransaction, PMEditorState, TextSelection } from '../../../../pm/pm-guard';
import { InsertableContent, createContentSlice } from './content-slice';

/**
 * Optional controls shared by both insertion commands.
 *
 * `updateSelection` defaults to `true`: the cursor is placed at the end of
 * the inserted content. Set it to `false` to leave the selection mapped
 * through the replacement instead of moving it to the end.
 */
export interface InsertContentOptions {
    updateSelection?: boolean;
}

/**
 * Payload for `insertContent`.
 *
 * `content` is an HTML string (trimmed value starts with `<`), a plain-text
 * string, an `EditorNode`, an array of nodes, or a `DocumentRoot`.
 */
export interface InsertContentPayload {
    content: InsertableContent;
    options?: InsertContentOptions;
}

/**
 * A document position, or a range in the same coordinates as `getSelection()`.
 * `from === to` inserts at that position.
 */
export type InsertContentPosition = number | { from: number; to: number };

/**
 * Payload for `insertContentAt`. The position — not the current selection —
 * decides where the content goes.
 */
export interface InsertContentAtPayload extends InsertContentPayload {
    at: InsertContentPosition;
}

/**
 * Resolved, in-bounds insertion range.
 */
interface ResolvedRange {
    from: number;
    to: number;
}

/**
 * Resolves an `insertContentAt` position against the current document.
 *
 * @param {InsertContentPosition} at - A position or a `{ from, to }` range.
 * @param {number} docSize - `doc.content.size`.
 * @returns {ResolvedRange | null} The range, or `null` when it is invalid.
 * @hidden
 */
function resolveInsertPosition(at: InsertContentPosition, docSize: number): ResolvedRange | null {
    if (typeof at === 'number') {
        if (!Number.isInteger(at) || at < 0 || at > docSize) {
            return null;
        }
        return { from: at, to: at };
    }
    if (at === null || typeof at !== 'object') {
        return null;
    }
    const from: unknown = (at as { from?: unknown }).from;
    const to: unknown = (at as { to?: unknown }).to;
    if (!Number.isInteger(from) || !Number.isInteger(to)) {
        return null;
    }
    const start: number = from as number;
    const end: number = to as number;
    if (start < 0 || end > docSize || start > end) {
        return null;
    }
    return { from: start, to: end };
}

/**
 * Builds the slice for a payload, or `null` when the content is unusable.
 *
 * Empty content is rejected so a no-op is distinguishable from a successful
 * insertion (`false`, no dispatch, no content-change event).
 *
 * @param {InsertContentPayload} payload - Command payload.
 * @param {PMEditorState} pmState - Current state snapshot.
 * @returns {PMSlice | null} The slice, or `null` to reject.
 * @hidden
 */
function sliceFromPayload(payload: InsertContentPayload, pmState: PMEditorState): PMSlice | null {
    if (!payload || payload.content === undefined || payload.content === null) {
        return null;
    }
    try {
        const slice: PMSlice = createContentSlice(payload.content, pmState.schema);
        if (!slice || slice.content.size === 0 || !hasInsertableContent(slice)) {
            return null;
        }
        return slice;
    } catch {
        return null;
    }
}

/**
 * True when the slice carries text or a non-text node such as a rule or image.
 *
 * Whitespace-only HTML parses as an empty paragraph. That is not an insertion:
 * it would add a block the caller did not ask to see.
 *
 * @param {PMSlice} slice - The slice built from the caller's content.
 * @returns {boolean} `true` when there is something to insert.
 * @hidden
 */
function hasInsertableContent(slice: PMSlice): boolean {
    let text: string = '';
    let atom: boolean = false;
    slice.content.descendants((node: PMNode): boolean => {
        if (node.isText) {
            text += node.text as string;
        } else if (node.isLeaf) {
            atom = true;
            return false;
        }
        return true;
    });
    return atom || text.trim().length > 0;
}

/**
 * True when `slice` contains a closed block the caller asked to insert.
 *
 * An open edge is context, not content. A closed block must land as that
 * block rather than merging into the surrounding text.
 *
 * @param {PMSlice} slice - The slice built from the caller's content.
 * @returns {boolean} `true` when a closed block is part of the slice.
 * @hidden
 */
function hasClosedBlock(slice: PMSlice): boolean {
    let found: boolean = false;
    slice.content.forEach((node: PMNode, offset: number): void => {
        const atStart: boolean = offset === 0;
        const atEnd: boolean = offset + node.nodeSize === slice.content.size;
        const unwrapped: boolean = (atStart && slice.openStart > 0) || (atEnd && slice.openEnd > 0);
        if (!node.isText && !node.isInline && !unwrapped) {
            found = true;
        }
    });
    return found;
}

/**
 * True when placing a closed block did not split the parent to force a fit.
 *
 * A paragraph accepts a block by becoming its sibling, so the parent text on
 * either side of the insertion survives in one piece. A code block does not:
 * `replaceRange` breaks it in two and puts the paragraph between the halves.
 * That rewrite is a rejection. Replacing the parent outright is not a split.
 *
 * @param {PMEditorState} pmState - State before the replacement.
 * @param {PMTransaction} tr - The dry replacement.
 * @param {number} from - Range start.
 * @param {number} to - Range end.
 * @param {PMSlice} slice - Content to place.
 * @returns {boolean} `true` when the parent was not split around the block.
 * @hidden
 */
function blockDoesNotSplitParent(
    pmState: PMEditorState,
    tr: PMTransaction,
    from: number,
    to: number,
    slice: PMSlice
): boolean {
    const $from: PMResolvedPos = pmState.doc.resolve(from);
    if ($from.depth === 0) {
        return true;
    }
    let inserted: PMNode | null = null;
    slice.content.forEach((node: PMNode): void => {
        if (!inserted && !node.isText && !node.isInline) {
            inserted = node;
        }
    });
    if (!inserted) {
        return true;
    }
    const insertedNode: PMNode = inserted as PMNode;
    const insertedType: PMNode['type'] = insertedNode.type;
    // An ancestor that cannot contain the inserted block must not be split to
    // make room. replaceRange does that for a paragraph inside a code block:
    // one code block becomes two, with the paragraph between them. A paragraph
    // splits into siblings to make room for a heading; that split is the fit.
    for (let depth: number = $from.depth; depth > 0; depth -= 1) {
        const ancestor: PMNode = $from.node(depth);
        const canHold: boolean = ancestor.type === insertedType || ancestor.canReplaceWith(0, 0, insertedType);
        if (canHold || ancestor.type.spec.content === 'inline*') {
            continue;
        }
        const ancestorFrom: number = $from.before(depth);
        const ancestorTo: number = $from.after(depth);
        if (from <= ancestorFrom && to >= ancestorTo) {
            continue;
        }
        if (countNodeType(tr.doc, ancestor.type) > countNodeType(pmState.doc, ancestor.type)) {
            return false;
        }
    }
    return true;
}

/**
 * Counts nodes of `type` in a document.
 *
 * @param {PMNode} doc - Document to walk.
 * @param {object} type - Node type to count.
 * @returns {number} How many nodes of that type exist.
 * @hidden
 */
function countNodeType(doc: PMNode, type: PMNode['type']): number {
    let count: number = 0;
    doc.descendants((node: PMNode): void => {
        if (node.type === type) {
            count += 1;
        }
    });
    return count;
}

/**
 * True when `slice` can be placed at `[from, to]` without corrupting structure.
 *
 * @param {PMEditorState} pmState - Current state snapshot.
 * @param {number} from - Range start.
 * @param {number} to - Range end.
 * @param {PMSlice} slice - Content to place.
 * @returns {boolean} `true` when the replacement fits.
 * @hidden
 */
function canPlace(pmState: PMEditorState, from: number, to: number, slice: PMSlice): boolean {
    try {
        const tr: PMTransaction = pmState.tr.replaceRange(from, to, slice);
        if (tr.steps.length === 0) {
            return false;
        }
        if (hasClosedBlock(slice) && !blockDoesNotSplitParent(pmState, tr, from, to, slice)) {
            return false;
        }
        return true;
    } catch {
        return false;
    }
}

/**
 * Applies one replacement and optionally parks the cursor at the inserted end.
 *
 * Does not dispatch. Callers dispatch exactly once.
 *
 * @param {PMTransaction} tr - Transaction forked from the current state.
 * @param {number} from - Range start.
 * @param {number} to - Range end.
 * @param {PMSlice} slice - Content to place.
 * @param {boolean} updateSelection - Place the cursor after the insertion.
 * @returns {void}
 * @hidden
 */
function applyInsertion(
    tr: PMTransaction,
    from: number,
    to: number,
    slice: PMSlice,
    updateSelection: boolean
): void {
    const inserted: number = slice.size - slice.openStart - slice.openEnd;
    tr.replaceRange(from, to, slice);
    if (!updateSelection) {
        // replaceRange already mapped the selection with the insertion. The
        // caller asked not to force the cursor to the end, so leave that
        // mapped selection in place.
        return;
    }
    // Bias left so a mapped start stays at the insertion point, then step
    // forward by the closed size of what was actually inserted.
    const start: number = tr.mapping.map(from, -1);
    const end: number = Math.max(0, Math.min(start + Math.max(0, inserted), tr.doc.content.size));
    tr.setSelection(TextSelection.near(tr.doc.resolve(end)));
}

export const insertContentCommand: PMCommandInternal<InsertContentPayload> = {
    name: 'insertContent',
    meta: {
        label: 'Insert Content',
        description: 'Insert HTML, plain text, or schema JSON at the current selection.',
        category: 'content'
    },

    canExecute(ctx: PMCommandContext, payload: InsertContentPayload): boolean {
        const slice: PMSlice | null = sliceFromPayload(payload, ctx.pmState);
        if (!slice) { return false; }
        return canPlace(ctx.pmState, ctx.pmState.selection.from, ctx.pmState.selection.to, slice);
    },

    execute(ctx: PMCommandContext, payload: InsertContentPayload): void {
        const pmState: PMEditorState = ctx.pmState;
        const slice: PMSlice | null = sliceFromPayload(payload, pmState);
        if (!slice) { return; }
        const from: number = pmState.selection.from;
        const to: number = pmState.selection.to;
        if (!canPlace(pmState, from, to, slice)) { return; }

        const tr: PMTransaction = pmState.tr;
        applyInsertion(tr, from, to, slice, payload.options?.updateSelection !== false);
        ctx.dispatch(wrapTransaction(tr));
    }
};

export const insertContentAtCommand: PMCommandInternal<InsertContentAtPayload> = {
    name: 'insertContentAt',
    meta: {
        label: 'Insert Content At',
        description: 'Insert HTML, Markdown, plain text, or schema JSON at a position or range.',
        category: 'content'
    },

    canExecute(ctx: PMCommandContext, payload: InsertContentAtPayload): boolean {
        if (!payload) { return false; }
        const range: ResolvedRange | null = resolveInsertPosition(payload.at, ctx.pmState.doc.content.size);
        if (!range) { return false; }
        const slice: PMSlice | null = sliceFromPayload(payload, ctx.pmState);
        if (!slice) { return false; }
        return canPlace(ctx.pmState, range.from, range.to, slice);
    },

    execute(ctx: PMCommandContext, payload: InsertContentAtPayload): void {
        const pmState: PMEditorState = ctx.pmState;
        if (!payload) { return; }
        const range: ResolvedRange | null = resolveInsertPosition(payload.at, pmState.doc.content.size);
        if (!range) { return; }
        const slice: PMSlice | null = sliceFromPayload(payload, pmState);
        if (!slice) { return; }
        if (!canPlace(pmState, range.from, range.to, slice)) { return; }

        const tr: PMTransaction = pmState.tr;
        applyInsertion(tr, range.from, range.to, slice, payload.options?.updateSelection !== false);
        ctx.dispatch(wrapTransaction(tr));
    }
};
