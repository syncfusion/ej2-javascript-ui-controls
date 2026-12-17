/**
 * Toggle Video Caption command.
 */

import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMNode, PMTransaction, NodeSelection, TextSelection } from '../../../pm/pm-guard';
import { convertToBlock } from '../../image/commands/set-image-display';
import { getSelectedVideo } from './video-selection';

/** @public */
export interface CaptionPayload {
    caption?: string;
}

/**
 * Checks whether a video currently has a caption.
 *
 * @param {Object} selected - Selected video reference.
 * @param {PMNode} selected.node - Selected video node.
 * @returns {boolean} True when the caption is enabled or the node contains caption text.
 */
function hasCaption(selected: { node: PMNode }): boolean {
    return selected.node.attrs['caption'] === true || selected.node.content.size > 0;
}

/**
 * Replaces the selected video's caption text and updates its caption state.
 *
 * @param {PMCommandContext} ctx - Command execution context.
 * @param {string} caption - Caption text to set, or an empty string to remove it.
 * @param {boolean} captionState - Whether the video should be marked as having a caption.
 * @param {Object} selectedVideo - Selected video reference.
 * @param {PMNode} selectedVideo.node - Selected video node.
 * @param {number} selectedVideo.position - Video node's document position.
 * @returns {void}
 */
function updateCaption(ctx: PMCommandContext, caption: string, captionState: boolean,
                       selectedVideo: { node: PMNode; position: number }): void {
    const transaction: PMTransaction = ctx.pmState.tr;
    const contentStart: number = selectedVideo.position + 1;
    transaction.delete(contentStart, contentStart + selectedVideo.node.content.size);
    if (caption.length > 0) {
        transaction.insertText(caption, contentStart);
    }
    transaction.setNodeMarkup(selectedVideo.position, selectedVideo.node.type,
                              Object.assign({}, selectedVideo.node.attrs, { caption: captionState }));
    if (caption.length > 0) {
        transaction.setSelection(TextSelection.create(transaction.doc, contentStart + caption.length, contentStart + caption.length));
    } else {
        transaction.setSelection(NodeSelection.create(transaction.doc, selectedVideo.position));
    }
    ctx.dispatch(wrapTransaction(transaction));
}

/**
 * Toggle Video Caption command
 *
 * @public
 */
export const toggleVideoCaptionCommand: PMCommandInternal<CaptionPayload> = {
    name: 'toggleVideoCaption',
    meta: { label: 'Toggle Video Caption', category: 'media', focusAfterDispatch: true },

    /**
     * Checks whether a video is selected.
     *
     * @param {PMCommandContext} ctx - Command execution context.
     * @returns {boolean} True when a video node is selected.
     */
    canExecute(ctx: PMCommandContext): boolean {
        return !!getSelectedVideo(ctx.pmState);
    },

    /**
     * Toggles the selected video's caption, promoting inline videos to block videos when needed.
     *
     * @param {PMCommandContext} ctx - Command execution context.
     * @param {CaptionPayload} payload - Optional caption text to use when enabling the caption.
     * @returns {void}
     */
    execute(ctx: PMCommandContext, payload: CaptionPayload = {}): void {
        const selected: { node: PMNode; position: number } | null = getSelectedVideo(ctx.pmState);
        if (!selected) {
            return;
        }
        if (selected.node.type.name === 'videoInline') {
            // Captions live on block videos, so an inline video is promoted to a block first (same as images).
            const transaction: PMTransaction = ctx.pmState.tr;
            const blockPosition: number = convertToBlock(
                transaction, selected.position, selected.node, Object.assign({}, selected.node.attrs),
                transaction.doc.resolve(selected.position), 'video'
            );
            const blockNode: PMNode | null = transaction.doc.nodeAt(blockPosition);
            if (!blockNode) {
                return;
            }
            const caption: string = payload.caption?.trim() || 'Insert caption';
            const contentStart: number = blockPosition + 1;
            transaction.insertText(caption, contentStart);
            transaction.setNodeMarkup(blockPosition, blockNode.type, Object.assign({}, blockNode.attrs, { caption: true }));
            transaction.setSelection(TextSelection.create(transaction.doc, contentStart + caption.length, contentStart + caption.length));
            ctx.dispatch(wrapTransaction(transaction));
            return;
        }
        if (hasCaption(selected)) {
            updateCaption(ctx, '', false, selected);
        } else {
            updateCaption(ctx, payload.caption?.trim() || 'Insert caption', true, selected);
        }
    }
};
