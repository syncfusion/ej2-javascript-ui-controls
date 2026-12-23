import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import type { AudioWrap } from '../types';
import { getSelectedAudio, SelectedAudio } from './audio-selection';

/**
 * Text-wrapping setting for the `setAudioWrap` command.
 *
 * @public
 */
export interface SetAudioWrapPayload {
    /** Text wrapping to apply. Setting `left` or `right` clears alignment. */
    wrap: AudioWrap;
}

/**
 * Sets text wrapping of the selected audio. `left` and `right` wrapping clear alignment;
 * `none` leaves alignment unchanged. `canExecute` is false when no audio is selected.
 *
 * @public
 */
export const setAudioWrapCommand: PMCommandInternal<SetAudioWrapPayload> = {
    name: 'setAudioWrap',
    meta: { label: 'Set Audio Wrap', category: 'media' },

    canExecute(ctx: PMCommandContext, _payload: SetAudioWrapPayload): boolean {
        return getSelectedAudio(ctx.pmState) !== null;
    },

    execute(ctx: PMCommandContext, payload: SetAudioWrapPayload): void {
        const selected: SelectedAudio | null = getSelectedAudio(ctx.pmState);
        if (!selected) {
            return;
        }
        let transaction: PMTransaction = ctx.pmState.tr.setNodeAttribute(selected.position, 'wrap', payload.wrap);
        if (payload.wrap !== 'none') {
            transaction = transaction.setNodeAttribute(selected.position, 'align', 'none');
        }
        transaction.setSelection(NodeSelection.create(transaction.doc, selected.position));
        ctx.dispatch(wrapTransaction(transaction));
    }
};
