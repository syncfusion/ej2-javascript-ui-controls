import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { markQuietRemoval, markUndoBoundary, markUndoJoin } from '../../../pm/adapters/undo-boundary';
import { PMEditorState, PMMark, PMNode, PMNodeType, PMResolvedPos, PMTransaction, TextSelection } from '../../../pm/pm-guard';
import { MENTION_NODE, MentionAttributes, getMentionLimits, normalizeMentionAttrs } from '../mention-utils';

/**
 * InsertMentionPayload — data for `editor.commands.insertMention()`.
 */
export interface InsertMentionPayload {
    /** Stable application-defined identity (e.g. user ID). Required. */
    id: string;
    /** Display label without the trigger character. Required. */
    label: string;
    /** Mention kind. Defaults to `'user'`. */
    kind?: string;
    /**
     * Range to replace, usually the typed `@query`. `from` inclusive, `to` exclusive.
     * When omitted, the current selection is replaced.
     */
    range?: { from: number; to: number };
    /**
     * Text the range must still contain (e.g. `'@mani'`). When provided and the
     * live text differs, the command does nothing: the range is stale because
     * the document or the selection changed after the query was captured.
     */
    expectedText?: string;
}

/**
 * Marks that make a position unsuitable for a mention: a mention is never
 * placed inside inline code or inside a link.
 */
const BLOCKING_MARKS: readonly string[] = ['code', 'link'];

/**
 * Validated insertion plan.
 *
 * @hidden
 */
export interface MentionInsertionPlan {
    from: number;
    to: number;
    attrs: MentionAttributes;
    type: PMNodeType;
}

/**
 * Validates an insertion against a state without changing anything.
 *
 * Checks, in order: the schema has the mention node; the attributes are valid;
 * the range lies inside one textblock; `expectedText` still matches; the
 * parent accepts the node (excludes code blocks); and no inline-code or link
 * mark covers the range.
 *
 * @param {PMEditorState} state - State to validate against.
 * @param {InsertMentionPayload} payload - Command payload.
 * @returns {MentionInsertionPlan | null} The plan, or `null` when the insertion is not allowed.
 * @hidden
 */
export function planMentionInsertion(state: PMEditorState, payload: InsertMentionPayload): MentionInsertionPlan | null {
    const type: PMNodeType | undefined = state.schema.nodes[MENTION_NODE as string];
    if (!type || !payload) {
        return null;
    }
    const attrs: MentionAttributes | null = normalizeMentionAttrs(payload, getMentionLimits(state.schema));
    if (!attrs) {
        return null;
    }
    const docSize: number = state.doc.content.size;
    if (payload.range !== undefined && (payload.range === null || typeof payload.range !== 'object')) {
        return null;
    }
    const from: number = payload.range ? payload.range.from : state.selection.from;
    const to: number = payload.range ? payload.range.to : state.selection.to;
    // `resolve` throws on anything but an integer position inside the document.
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > docSize || from > to) {
        return null;
    }
    if (payload.expectedText !== undefined && typeof payload.expectedText !== 'string') {
        return null;
    }
    const $from: PMResolvedPos = state.doc.resolve(from);
    const $to: PMResolvedPos = state.doc.resolve(to);
    if (!$from.parent.isTextblock || !$from.sameParent($to)) {
        return null;
    }
    if (payload.expectedText !== undefined) {
        const live: string = state.doc.textBetween(from, to, '\n', '￼');
        if (live !== payload.expectedText) {
            return null;
        }
    }
    if ($from.parent.type.spec.code || !$from.parent.canReplaceWith($from.index(), $to.index(), type)) {
        return null;
    }
    if (rangeHasBlockingMark(state, from, to, $from)) {
        return null;
    }
    return { from, to, attrs, type };
}

/**
 * Whether inline code or a link covers the insertion range.
 *
 * For a collapsed range the marks active at the position are checked: a mark
 * that surrounds the caret on both sides blocks the insertion.
 *
 * @param {PMEditorState} state - Current state.
 * @param {number} from - Range start.
 * @param {number} to - Range end.
 * @param {PMResolvedPos} $from - Resolved start.
 * @returns {boolean} True when the range sits inside inline code or a link.
 */
function rangeHasBlockingMark(state: PMEditorState, from: number, to: number, $from: PMResolvedPos): boolean {
    const isBlocking: (mark: PMMark) => boolean = (mark: PMMark): boolean => BLOCKING_MARKS.indexOf(mark.type.name) !== -1;
    if (from === to) {
        const before: PMNode | null = $from.nodeBefore;
        const after: PMNode | null = $from.nodeAfter;
        if (!before || !after) {
            return false;
        }
        return before.marks.some((mark: PMMark): boolean => isBlocking(mark) && mark.isInSet(after.marks));
    }
    let blocked: boolean = false;
    state.doc.nodesBetween(from, to, (node: PMNode): boolean => {
        if (blocked) {
            return false;
        }
        if (node.isInline && node.marks.some(isBlocking)) {
            blocked = true;
        }
        return true;
    });
    return blocked;
}

/**
 * Builds the transaction that turns the range into a mention node and places
 * the caret immediately after it.
 *
 * With a typed `@query` the removal of the query is its own transaction (joined
 * to the typing's undo group, content removal flagged as quiet); the mention
 * plugin then appends the insertion of the node as a new undo group. One undo
 * therefore removes the mention only and never brings `@query` back; redo
 * restores the mention. Both transactions are applied in the same dispatch.
 *
 * @param {PMEditorState} state - Current state.
 * @param {MentionInsertionPlan} plan - Validated plan.
 * @returns {PMTransaction} The transaction.
 * @hidden
 */
export function buildMentionTransaction(state: PMEditorState, plan: MentionInsertionPlan): PMTransaction {
    if (plan.from < plan.to) {
        const removal: PMTransaction = state.tr.delete(plan.from, plan.to);
        removal.setMeta('mention', { action: 'insertPending', at: plan.from, attrs: plan.attrs });
        markQuietRemoval(markUndoJoin(removal));
        return removal;
    }
    return buildMentionInsertion(state, plan.from, plan);
}

/**
 * Builds the transaction that inserts the mention node at `at` and puts the caret after it.
 *
 * @param {PMEditorState} state - Current state.
 * @param {number} at - Insertion position.
 * @param {MentionInsertionPlan} plan - Validated plan.
 * @returns {PMTransaction} The transaction, marked as the start of a new undo group.
 * @hidden
 */
export function buildMentionInsertion(state: PMEditorState, at: number, plan: MentionInsertionPlan): PMTransaction {
    const node: PMNode = plan.type.create({ id: plan.attrs.id, label: plan.attrs.label, kind: plan.attrs.kind });
    const tr: PMTransaction = state.tr.insert(at, node);
    const caret: number = Math.min(at + node.nodeSize, tr.doc.content.size);
    tr.setSelection(TextSelection.create(tr.doc, caret));
    // A mention never inherits the formatting typed around it.
    tr.setStoredMarks([]);
    tr.setMeta('mention', { action: 'insert', id: plan.attrs.id });
    markUndoBoundary(tr);
    return tr.scrollIntoView();
}

/**
 * `insertMention` — replaces a verified range (normally the typed `@query`)
 * with one inline atomic mention node, in a single transaction.
 *
 * Returns `false` without changing the document when the attributes are
 * invalid, the range is out of bounds or spans blocks, `expectedText` no
 * longer matches, or the position is inside a code block, inline code or a link.
 */
export const insertMentionCommand: PMCommandInternal<InsertMentionPayload> = {
    name: 'insertMention',
    meta: { label: 'Insert Mention', category: 'content' },

    canExecute(ctx: PMCommandContext, payload: InsertMentionPayload): boolean {
        return planMentionInsertion(ctx.pmState, payload) !== null;
    },

    execute(ctx: PMCommandContext, payload: InsertMentionPayload): void {
        const plan: MentionInsertionPlan | null = planMentionInsertion(ctx.pmState, payload);
        if (!plan) {
            return;
        }
        ctx.dispatch(wrapTransaction(buildMentionTransaction(ctx.pmState, plan)));
    }
};
