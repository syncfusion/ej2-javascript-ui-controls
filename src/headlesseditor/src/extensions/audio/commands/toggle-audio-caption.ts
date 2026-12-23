import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMNode, PMTransaction, NodeSelection, TextSelection } from '../../../pm/pm-guard';
import { convertToBlock } from '../../image/commands/set-image-display';
import { getSelectedAudio, SelectedAudio } from './audio-selection';

/**
 * Optional text used to enable a caption on the selected audio.
 *
 * @public
 */
export interface AudioCaptionPayload {
    /** Caption text. Blank or omitted text uses the `Insert caption` placeholder; ignored when removing a caption. */
    caption?: string;
}

/**
 * Adds the caption of the selected audio, or removes it when there is one. An inline audio is promoted to
 * a block first, because only block audio has a caption.
 *
 * @public
 */
export const toggleAudioCaptionCommand: PMCommandInternal<AudioCaptionPayload> = {
    name: 'toggleAudioCaption',
    meta: { label: 'Toggle Audio Caption', category: 'media', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext): boolean {
        return getSelectedAudio(ctx.pmState) !== null;
    },

    execute(ctx: PMCommandContext, payload: AudioCaptionPayload = {}): void {
        const selected: SelectedAudio | null = getSelectedAudio(ctx.pmState);
        if (!selected) {
            return;
        }
        const transaction: PMTransaction = ctx.pmState.tr;
        let position: number = selected.position;
        let node: PMNode = selected.node;
        if (node.type.name === 'audioInline') {
            position = convertToBlock(transaction, position, node, Object.assign({}, node.attrs),
                                      transaction.doc.resolve(position), 'audio');
            node = transaction.doc.nodeAt(position) as PMNode;
        }
        const contentStart: number = position + 1;
        const hasCaption: boolean = node.attrs['caption'] === true || node.content.size > 0;
        const text: string = hasCaption ? '' : (payload.caption?.trim() || 'Insert caption');
        transaction.delete(contentStart, contentStart + node.content.size);
        if (text) {
            transaction.insertText(text, contentStart);
        }
        transaction.setNodeMarkup(position, node.type, Object.assign({}, node.attrs, { caption: !hasCaption }));
        transaction.setSelection(text
            ? TextSelection.create(transaction.doc, contentStart + text.length)
            : NodeSelection.create(transaction.doc, position));
        ctx.dispatch(wrapTransaction(transaction));
    }
};
