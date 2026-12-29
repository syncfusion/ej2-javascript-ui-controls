/**
 * split-list-item.ts — Internal infrastructure command: split the current list
 * item at the cursor position, creating a new sibling item.
 *
 * Delegates to ProseMirror's splitListItem command via pm-guard.
 * PM boundary: allowed inside src/commands/builtins/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { pmSplitListItem, PMEditorState, PMNode, PMNodeType, PMTransaction, PMMark } from '../../../pm/pm-guard';

/** Node type names that are treated as list items. */
const LIST_ITEM_TYPES: readonly string[] = ['listItem', 'taskItem'];

/**
 * Resolve the list item node type at the current cursor position.
 *
 * Walks up the selection depth to find the nearest `listItem` or `taskItem`
 * ancestor and returns its node type. This allows a single command to work
 * in both regular lists and task lists without separate commands per item type.
 *
 * Falls back to the schema's `listItem` type when no item ancestor is found
 * (which lets PM's canExecute logic reject it cleanly).
 *
 * @param {PMEditorState} pmState - The current ProseMirror editor state.
 * @returns {PMNodeType|null} The list item node type at the cursor, or null.
 */
function getListItemType(pmState: PMEditorState): PMNodeType | null {
    const { $from } = pmState.selection;
    for (let d: number = $from.depth; d >= 0; d--) {
        const name: string = $from.node(d).type.name;
        if (LIST_ITEM_TYPES.indexOf(name) !== -1) {
            return $from.node(d).type;
        }
    }
    return pmState.schema.nodes['listItem'] ?? null;
}

export const splitListItemCommand: PMCommandInternal<void> = {
    name: 'splitListItem',
    meta: { label: 'Split List Item', category: 'list' },

    canExecute(ctx: PMCommandContext): boolean {
        const itemType: PMNodeType | null = getListItemType(ctx.pmState);
        if (!itemType) { return false; }
        return pmSplitListItem(itemType)(ctx.pmState);
    },

    execute(ctx: PMCommandContext): void {
        const pmState: PMEditorState = ctx.pmState;
        const itemType: PMNodeType | null = getListItemType(pmState);
        if (!itemType) { return; }

        const sourceBlock: PMNode = pmState.selection.$from.parent;
        const carriedMarks: readonly PMMark[] = pmState.storedMarks || pmState.selection.$from.marks();
        pmSplitListItem(itemType)(pmState, (tr: PMTransaction): void => {
            const { $from } = tr.selection;
            if (carriedMarks.length) {
                tr.setStoredMarks(carriedMarks);
            }
            const lineHeight: unknown = sourceBlock.attrs['lineHeight'];
            if (lineHeight && $from.parent.type === sourceBlock.type && $from.parent.attrs['lineHeight'] !== lineHeight) {
                tr.setNodeMarkup($from.before(), undefined, { ...$from.parent.attrs, lineHeight });
            }
            ctx.dispatch(wrapTransaction(tr));
        });
    }
};
