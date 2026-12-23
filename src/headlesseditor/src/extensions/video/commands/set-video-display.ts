/**
 * Set Video Display command.
 */

import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, PMNodeType } from '../../../pm/pm-guard';
import { convertToBlock, convertToInline } from '../../image/commands/set-image-display';
import { VideoDisplayMode } from '../types';
import { getSelectedVideo } from './video-selection';
import type { SelectedVideo } from './video-selection';

/**
 * Payload that selects the block or inline representation of the current video.
 *
 * @public
 */
export interface SetVideoDisplayPayload {
    display: VideoDisplayMode;
}

/**
 * Converts the selected video between the block (`video`, rendered as a figure) and inline
 * (`videoInline`) node types. This swaps the node type, so the document structure changes,
 * not just the `display` attribute. All other attributes are carried over.
 *
 * @public
 */
export const setVideoDisplayCommand: PMCommandInternal<SetVideoDisplayPayload> = {
    name: 'setVideoDisplay',
    meta: { label: 'Set Video Display', category: 'media' },

    canExecute(ctx: PMCommandContext, _payload: SetVideoDisplayPayload): boolean {
        return !!getSelectedVideo(ctx.pmState);
    },

    execute(ctx: PMCommandContext, payload: SetVideoDisplayPayload): void {
        const selected: SelectedVideo | null = getSelectedVideo(ctx.pmState);
        if (!selected) {
            return;
        }
        const blockType: PMNodeType | undefined = ctx.pmState.schema.nodes['video'];
        const inlineType: PMNodeType | undefined = ctx.pmState.schema.nodes['videoInline'];
        if (!blockType || !inlineType) {
            return;
        }
        const alreadyApplied: boolean = payload.display === 'block'
            ? selected.node.type === blockType : selected.node.type === inlineType;
        if (alreadyApplied) {
            return;
        }
        const transaction: PMTransaction = ctx.pmState.tr;
        const attrs: Record<string, unknown> = Object.assign({}, selected.node.attrs);
        if (payload.display === 'block') {
            // The block node declares `indent`; an inline video has none, so a converted block starts at zero.
            attrs['indent'] = 0;
            convertToBlock(transaction, selected.position, selected.node, attrs, transaction.doc.resolve(selected.position), 'video');
        } else {
            // An inline video cannot hold a caption or float, so those reset like they do for images.
            convertToInline(transaction, selected.position, selected.node, attrs,
                            transaction.doc.resolve(selected.position), ctx.pmState.schema, 'videoInline', 'video');
        }
        ctx.dispatch(wrapTransaction(transaction));
    }
};
