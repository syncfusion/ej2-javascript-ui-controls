/**
 * Set Video Wrap command.
 */

import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNode, NodeSelection } from '../../../pm/pm-guard';

/** @public */
export interface SetVideoWrapPayload {
    wrap: 'left' | 'right' | 'none';
}

/**
 * Set Video Wrap command
 *
 * @public
 */
export const setVideoWrapCommand: PMCommandInternal<SetVideoWrapPayload> = {
    name: 'setVideoWrap',
    meta: { label: 'Set Video Wrap', category: 'media' },

    canExecute(ctx: PMCommandContext, _payload: SetVideoWrapPayload): boolean {
        const pmState: PMEditorState = ctx.pmState;
        const selection: { from: number; node?: PMNode | null } = pmState.selection as { from: number; node?: PMNode | null };
        const selectedNode: PMNode | null = selection.node ?? pmState.doc.nodeAt(selection.from);
        return !!selectedNode && (selectedNode.type.name === 'video' || selectedNode.type.name === 'videoInline');
    },

    execute(ctx: PMCommandContext, payload: SetVideoWrapPayload): void {
        const pmState: PMEditorState = ctx.pmState;
        const selection: { from: number } = pmState.selection as { from: number };
        const targetPosition: number = selection.from;
        let transaction: PMTransaction = pmState.tr;
        transaction = transaction.setNodeAttribute(targetPosition, 'wrap', payload.wrap);
        if (payload.wrap !== 'none') {
            transaction = transaction.setNodeAttribute(targetPosition, 'align', 'none');
        }
        transaction.setSelection(NodeSelection.create(transaction.doc, targetPosition));
        ctx.dispatch(wrapTransaction(transaction));
    }
};
