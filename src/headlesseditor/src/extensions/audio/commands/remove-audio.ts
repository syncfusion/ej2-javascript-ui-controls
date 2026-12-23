import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction } from '../../../pm/pm-guard';
import { getSelectedAudio, SelectedAudio } from './audio-selection';

/**
 * Deletes the selected audio. `canExecute` is false when no audio node is selected.
 *
 * @public
 */
export const removeAudioCommand: PMCommandInternal<void> = {
    name: 'removeAudio',
    meta: { label: 'Remove Audio', category: 'media', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext): boolean {
        return getSelectedAudio(ctx.pmState) !== null;
    },

    execute(ctx: PMCommandContext): void {
        const selected: SelectedAudio | null = getSelectedAudio(ctx.pmState);
        if (!selected) {
            return;
        }
        const transaction: PMTransaction = ctx.pmState.tr.delete(selected.position, selected.position + selected.node.nodeSize);
        ctx.dispatch(wrapTransaction(transaction));
    }
};
