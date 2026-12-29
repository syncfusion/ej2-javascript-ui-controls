/**
 * Update Video command.
 */

import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { UpdateVideoPayload } from '../types';
import { PMEditorState, PMNode, PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import { stringifyCustomAttributes } from '../video-source';
import { resolveVideoSource, ResolvedVideoSource } from './resolve-video-source';

const VIDEO_NODE_NAMES: readonly string[] = ['video', 'videoInline'];

/**
 * Merges an update into the stored attributes. Changing `src` re-derives the source type from the
 * new URL. Size, layout, caption and playback flags are kept; `start` is kept only while the source
 * type stays the same.
 *
 * @param {Record<string, unknown>} existing - Current node attributes.
 * @param {UpdateVideoPayload} payload - Requested changes.
 * @param {ResolvedVideoSource | null} source - The validated new source, when `src` changed.
 * @returns {Record<string, unknown>} The attributes to store.
 */
function mergeVideoAttrs(
    existing: Record<string, unknown>, payload: UpdateVideoPayload, source: ResolvedVideoSource | null
): Record<string, unknown> {
    const merged: Record<string, unknown> = Object.assign({}, existing);
    if (source) {
        const sameSourceType: boolean = source.sourceType === existing['sourceType'];
        merged['src'] = source.src;
        merged['sourceType'] = source.sourceType;
        // A URL that carries its own start time (`?t=30`) replaces the old one; otherwise the same source type keeps it.
        merged['start'] = source.start > 0 || !sameSourceType ? source.start : existing['start'];
    }
    if (payload.title !== undefined) {
        merged['title'] = payload.title;
    }
    if (payload.attributes !== undefined) {
        merged['attributes'] = stringifyCustomAttributes(payload.attributes);
    }
    return merged;
}

/**
 * Update Video command (replace the video, edit the title and custom attributes).
 * A rejected `src` makes `canExecute` false, so the existing video is never replaced by an unsafe one.
 *
 * @public
 */
export const updateVideoCommand: PMCommandInternal<UpdateVideoPayload> = {
    name: 'updateVideo',
    meta: { label: 'Update Video', category: 'media' },

    canExecute(ctx: PMCommandContext, payload: UpdateVideoPayload): boolean {
        const pmState: PMEditorState = ctx.pmState;
        const selection: { from: number; to: number; node?: PMNode | null } =
                pmState.selection as { from: number; to: number; node?: PMNode | null };
        const selectedNode: PMNode | null = selection.node ?? pmState.doc.nodeAt(selection.from);
        if (!selectedNode || VIDEO_NODE_NAMES.indexOf(selectedNode.type.name) === -1) {
            return false;
        }
        return payload.src === undefined || resolveVideoSource({ src: payload.src }) !== null;
    },

    execute(ctx: PMCommandContext, payload: UpdateVideoPayload): void {
        const pmState: PMEditorState = ctx.pmState;
        const selection: { from: number; to: number; node?: PMNode | null } =
                pmState.selection as { from: number; to: number; node?: PMNode | null };
        const targetPosition: number = selection.from;
        const selectedNode: PMNode | null = selection.node ?? pmState.doc.nodeAt(targetPosition);
        if (!selectedNode || VIDEO_NODE_NAMES.indexOf(selectedNode.type.name) === -1) {
            return;
        }
        const source: ResolvedVideoSource | null = payload.src === undefined ? null : resolveVideoSource({ src: payload.src });
        if (payload.src !== undefined && !source) {
            return;
        }
        const mergedAttributes: Record<string, unknown> = mergeVideoAttrs(selectedNode.attrs, payload, source);
        const transaction: PMTransaction = pmState.tr.setNodeMarkup(
            targetPosition, selectedNode.type, mergedAttributes as Parameters<PMTransaction['setNodeMarkup']>[2]
        );
        transaction.setSelection(NodeSelection.create(transaction.doc, targetPosition));
        ctx.dispatch(wrapTransaction(transaction));
    }
};
