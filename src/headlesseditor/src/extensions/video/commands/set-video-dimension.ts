/**
 * Set Video Dimension command.
 */

import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNode, NodeSelection } from '../../../pm/pm-guard';

/** @public */
export interface SetVideoDimensionPayload {
    width?: number | null;
    height?: number | null;
}

/**
 * Set Video Dimension command
 * @public
 */
export const setVideoDimensionCommand: PMCommandInternal<SetVideoDimensionPayload> = {
    name: 'setVideoDimension',
    meta: { label: 'Set Video Dimension', category: 'media' },

    canExecute(ctx: PMCommandContext, _payload: SetVideoDimensionPayload): boolean {
        const pmState: PMEditorState = ctx.pmState;
        const selection: { from: number; node?: PMNode | null } = pmState.selection as { from: number; node?: PMNode | null };
        const selectedNode: PMNode | null = selection.node ?? pmState.doc.nodeAt(selection.from);
        return !!selectedNode && (selectedNode.type.name === 'video' || selectedNode.type.name === 'videoInline');
    },

    execute(ctx: PMCommandContext, payload: SetVideoDimensionPayload): void {
        const pmState: PMEditorState = ctx.pmState;
        const selection: { from: number } = pmState.selection as { from: number };
        const targetPosition: number = selection.from;
        let transaction: PMTransaction = pmState.tr;
        if (payload.width !== undefined) {
            transaction = transaction.setNodeAttribute(targetPosition, 'width', payload.width);
        }
        if (payload.height !== undefined) {
            transaction = transaction.setNodeAttribute(targetPosition, 'height', payload.height);
        }
        transaction.setSelection(NodeSelection.create(transaction.doc, targetPosition));
        ctx.dispatch(wrapTransaction(transaction));
    }
};
