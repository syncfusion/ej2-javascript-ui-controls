/**
 * outdent-list-item.ts — Decrease nesting depth of the current list item
 * (outdent).
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { pmLiftListItem, PMEditorState, PMNodeType, PMTransaction } from '../../../pm/pm-guard';

import { applyLevelListStyle } from './list-style-defaults';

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

export const outdentListItemCommand: PMCommandInternal<void> = {
    name: 'outdentListItem',
    meta: { label: 'Outdent List Item', category: 'list' },

    canExecute(ctx: PMCommandContext): boolean {
        const pmState: PMEditorState = ctx.pmState;
        const itemType: PMNodeType | null = getListItemType(pmState);
        if (!itemType) { return false; }
        return pmLiftListItem(itemType)(pmState);
    },

    execute(ctx: PMCommandContext): void {
        const pmState: PMEditorState = ctx.pmState;
        const itemType: PMNodeType | null = getListItemType(pmState);
        if (!itemType) { return; }

        pmLiftListItem(itemType)(pmState, (tr: PMTransaction) => {
            applyLevelListStyle(tr, pmState, itemType, false);
            ctx.dispatch(wrapTransaction(tr));
        });
    }
};
