import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import type { AudioAlign } from '../types';
import { getSelectedAudio, SelectedAudio } from './audio-selection';

/**
 * Alignment setting for the `setAudioAlign` command.
 *
 * @public
 */
export interface SetAudioAlignPayload {
    /** Horizontal alignment to apply. Setting alignment clears text wrapping. */
    align: AudioAlign;
}

/**
 * Sets the alignment of the selected audio and clears text wrapping. `canExecute` is false when no audio is selected.
 *
 * @public
 */
export const setAudioAlignCommand: PMCommandInternal<SetAudioAlignPayload> = {
    name: 'setAudioAlign',
    meta: { label: 'Set Audio Align', category: 'media' },

    canExecute(ctx: PMCommandContext, _payload: SetAudioAlignPayload): boolean {
        return getSelectedAudio(ctx.pmState) !== null;
    },

    execute(ctx: PMCommandContext, payload: SetAudioAlignPayload): void {
        const selected: SelectedAudio | null = getSelectedAudio(ctx.pmState);
        if (!selected) {
            return;
        }
        let transaction: PMTransaction = ctx.pmState.tr.setNodeAttribute(selected.position, 'align', payload.align);
        transaction = transaction.setNodeAttribute(selected.position, 'wrap', 'none');
        transaction.setSelection(NodeSelection.create(transaction.doc, selected.position));
        ctx.dispatch(wrapTransaction(transaction));
    }
};
