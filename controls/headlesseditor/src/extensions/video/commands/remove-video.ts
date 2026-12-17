/**
 * Remove Video command.
 */

import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMNode, PMTransaction, NodeSelection } from '../../../pm/pm-guard';

const VIDEO_NODE_NAMES: readonly string[] = ['video', 'videoInline'];

/**
 * Remove Video command
 * @public
 */
export const removeVideoCommand: PMCommandInternal<void> = {
    name: 'removeVideo',
    meta: { label: 'Remove Video', category: 'media', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext): boolean {
        const pmState: PMEditorState = ctx.pmState;
        const selection: { from: number; to: number; node?: PMNode | null } =
            pmState.selection as { from: number; to: number; node?: PMNode | null };
        const selectedNode: PMNode | null = selection.node ?? pmState.doc.nodeAt(selection.from);
        return !!selectedNode && VIDEO_NODE_NAMES.indexOf(selectedNode.type.name) !== -1;
    },

    execute(ctx: PMCommandContext): void {
        const pmState: PMEditorState = ctx.pmState;
        const selection: { from: number; to: number; node?: PMNode | null } =
            pmState.selection as { from: number; to: number; node?: PMNode | null };
        const selectedNode: PMNode | null = selection.node ?? pmState.doc.nodeAt(selection.from);
        if (!selectedNode || VIDEO_NODE_NAMES.indexOf(selectedNode.type.name) === -1) {
            return;
        }
        const transaction: PMTransaction = pmState.tr.setSelection(
            NodeSelection.create(pmState.doc, selection.from)
        );
        transaction.deleteSelection();
        ctx.dispatch(wrapTransaction(transaction));
    }
};
