import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, ResolvedPos } from '../../../pm/pm-guard';
import { convertToBlock, convertToInline } from '../../image/commands/set-image-display';
import type { AudioDisplayMode } from '../types';
import { getSelectedAudio, SelectedAudio } from './audio-selection';

/**
 * Display mode for the `setAudioDisplay` command.
 *
 * @public
 */
export interface SetAudioDisplayPayload {
    /** `block` places the audio on its own line; `inline` places it within text. */
    display: AudioDisplayMode;
}

/**
 * Converts the selected audio between the block (`audio`) and inline (`audioInline`) node types using the same
 * conversion as images: an inline audio joins a neighbouring text paragraph, and a block audio splits its paragraph.
 * `canExecute` is false when no audio is selected.
 *
 * @public
 */
export const setAudioDisplayCommand: PMCommandInternal<SetAudioDisplayPayload> = {
    name: 'setAudioDisplay',
    meta: { label: 'Set Audio Display', category: 'media' },

    canExecute(ctx: PMCommandContext, _payload: SetAudioDisplayPayload): boolean {
        return getSelectedAudio(ctx.pmState) !== null;
    },

    execute(ctx: PMCommandContext, payload: SetAudioDisplayPayload): void {
        const selected: SelectedAudio | null = getSelectedAudio(ctx.pmState);
        if (!selected) {
            return;
        }
        const isBlock: boolean = selected.node.type.name === 'audio';
        if ((payload.display === 'block') === isBlock) {
            return;
        }
        const transaction: PMTransaction = ctx.pmState.tr;
        const attrs: Record<string, unknown> = Object.assign({}, selected.node.attrs);
        const resolved: ResolvedPos = transaction.doc.resolve(selected.position);
        if (payload.display === 'block') {
            convertToBlock(transaction, selected.position, selected.node, attrs, resolved, 'audio');
        } else {
            convertToInline(transaction, selected.position, selected.node, attrs, resolved, ctx.pmState.schema,
                            'audioInline', 'audio');
        }
        ctx.dispatch(wrapTransaction(transaction));
    }
};
