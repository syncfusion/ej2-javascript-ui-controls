import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import { isAllowedAudioSrc, stripStartFragment } from '../audio-source';
import type { AudioOptions, UpdateAudioPayload } from '../types';
import { getSelectedAudio, SelectedAudio } from './audio-selection';

/**
 * Creates a command that updates the supplied source or title of the selected audio.
 * `canExecute` is false when no audio is selected or the supplied source is rejected by `allowBase64`.
 *
 * @param {AudioOptions} [options] - Extension options (`allowBase64`).
 * @returns {PMCommandInternal<UpdateAudioPayload>} The command.
 * @public
 */
export function updateAudioCommand(options: AudioOptions = {}): PMCommandInternal<UpdateAudioPayload> {
    const allowBase64: boolean = options.allowBase64 !== false;
    return {
        name: 'updateAudio',
        meta: { label: 'Update Audio', category: 'media' },

        canExecute(ctx: PMCommandContext, payload: UpdateAudioPayload): boolean {
            if (!getSelectedAudio(ctx.pmState)) {
                return false;
            }
            return payload?.src === undefined || isAllowedAudioSrc(stripStartFragment(payload.src.trim()).src, allowBase64);
        },

        execute(ctx: PMCommandContext, payload: UpdateAudioPayload): void {
            const selected: SelectedAudio | null = getSelectedAudio(ctx.pmState);
            if (!selected || !payload) {
                return;
            }
            let transaction: PMTransaction = ctx.pmState.tr;
            if (payload.src !== undefined) {
                const { src, start } = stripStartFragment(payload.src.trim());
                if (!isAllowedAudioSrc(src, allowBase64)) {
                    return;
                }
                transaction = transaction.setNodeAttribute(selected.position, 'src', src);
                if (start !== null) {
                    transaction = transaction.setNodeAttribute(selected.position, 'start', start);
                }
            }
            if (payload.title !== undefined) {
                transaction = transaction.setNodeAttribute(selected.position, 'title', payload.title);
            }
            transaction.setSelection(NodeSelection.create(transaction.doc, selected.position));
            ctx.dispatch(wrapTransaction(transaction));
        }
    };
}
