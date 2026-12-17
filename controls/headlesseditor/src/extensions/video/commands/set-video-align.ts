/**
 * Set Video Align command.
 */

import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import { getSelectedVideo, SelectedVideo } from './video-selection';

/** @public */
export interface SetVideoAlignPayload {
    align: 'left' | 'center' | 'right' | 'none';
}

/**
 * Set Video Align command
 * @public
 */
export const setVideoAlignCommand: PMCommandInternal<SetVideoAlignPayload> = {
    name: 'setVideoAlign',
    meta: { label: 'Set Video Align', category: 'media' },

    canExecute(ctx: PMCommandContext, _payload: SetVideoAlignPayload): boolean {
        return getSelectedVideo(ctx.pmState) !== null;
    },

    execute(ctx: PMCommandContext, payload: SetVideoAlignPayload): void {
        const pmState: PMEditorState = ctx.pmState;
        const selected: SelectedVideo | null = getSelectedVideo(pmState);
        if (!selected) {
            return;
        }
        const targetPosition: number = selected.position;
        let transaction: PMTransaction = pmState.tr;
        transaction = transaction.setNodeAttribute(targetPosition, 'align', payload.align);
        transaction = transaction.setNodeAttribute(targetPosition, 'wrap', 'none');
        transaction.setSelection(NodeSelection.create(transaction.doc, targetPosition));
        ctx.dispatch(wrapTransaction(transaction));
    }
};
