/**
 * Insert Video command.
 */

import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { InsertVideoPayload, VideoDisplayMode } from '../types';
import { resolveVideoSource, ResolvedVideoSource } from './resolve-video-source';
import { PMEditorState, PMNode, PMNodeType, PMSchema, PMTransaction, NodeSelection } from '../../../pm/pm-guard';

type PayloadInput = InsertVideoPayload | readonly InsertVideoPayload[];

/**
 * Checks whether the payload is a list of videos.
 *
 * @param {PayloadInput} payload - Video or list of videos to insert.
 * @returns {boolean} True when the payload is an array.
 */
function isArrayPayload(payload: PayloadInput): payload is readonly InsertVideoPayload[] {
    return Array.isArray(payload);
}

/**
 * Builds the schema attributes for a video node from its payload and resolved source.
 *
 * @param {InsertVideoPayload} payload - Video options supplied to the command.
 * @param {ResolvedVideoSource} source - Validated and normalized video source.
 * @returns {Object} Attributes to apply to the video node.
 */
function buildVideoAttrs(payload: InsertVideoPayload, source: ResolvedVideoSource): Record<string, unknown> {
    return {
        src: source.src,
        sourceType: source.sourceType,
        start: source.start,
        title: payload.title ?? '',
        width: typeof payload.width === 'number' ? payload.width : null,
        height: typeof payload.height === 'number' ? payload.height : null,
        display: payload.display ?? 'block',
        align: payload.align ?? 'none',
        wrap: payload.wrap ?? 'none',
        controls: source.controls,
        autoplay: source.autoplay,
        loop: source.loop,
        muted: source.muted,
        attributes: source.attributes
    };
}

/**
 * Selects the video node type that corresponds to the requested display mode.
 *
 * @param {PMSchema} schema - Schema containing the available video node types.
 * @param {VideoDisplayMode} mode - Requested block or inline display mode.
 * @returns {PMNodeType | null} The matching node type, or null if it is unavailable.
 */
function resolveVideoType(schema: PMSchema, mode: VideoDisplayMode): PMNodeType | null {
    return mode === 'inline' ? (schema.nodes['videoInline'] ?? null) : (schema.nodes['video'] ?? null);
}

/**
 * Finds the document position of the first inserted node.
 *
 * @param {PMNode} doc - Document to search.
 * @param {PMNode[]} insertedNodes - Nodes whose position should be found.
 * @returns {number} The first inserted node's position, or zero when none is found.
 */
function resolveInsertedNodeSelection(doc: PMNode, insertedNodes: readonly PMNode[]): number {
    let insertedPos: number = -1;
    doc.descendants((node: PMNode, position: number): boolean => {
        if (insertedPos === -1 && insertedNodes.indexOf(node) !== -1) {
            insertedPos = position;
        }
        return insertedPos === -1;
    });
    return Math.max(0, insertedPos);
}

/**
 * Appends an empty paragraph when the inserted nodes occupy the end of the document.
 *
 * @param {PMTransaction} transaction - Transaction containing the inserted nodes.
 * @param {PMSchema} schema - Schema used to create the paragraph.
 * @param {PMNode[]} insertedNodes - Nodes inserted by the command.
 * @returns {void}
 */
function ensureTrailingTextblock(transaction: PMTransaction, schema: PMSchema, insertedNodes: readonly PMNode[]): void {
    if (insertedNodes.length === 0 || transaction.doc.childCount < insertedNodes.length) {
        return;
    }
    const firstInsertedIndex: number = transaction.doc.childCount - insertedNodes.length;
    let insertedNodesAreAtDocumentEnd: boolean = true;
    insertedNodes.forEach((insertedNode: PMNode, index: number): void => {
        if (transaction.doc.child(firstInsertedIndex + index) !== insertedNode) {
            insertedNodesAreAtDocumentEnd = false;
        }
    });
    if (!insertedNodesAreAtDocumentEnd) {
        return;
    }
    const paragraphType: PMNodeType | undefined = schema.nodes['paragraph'];
    const trailingTextblock: PMNode | null = paragraphType?.createAndFill() ?? null;
    if (trailingTextblock) {
        transaction.insert(transaction.doc.content.size, trailingTextblock);
    }
}

/**
 * Insert Video command.
 *
 * `canExecute` is false when any source is rejected (unsupported scheme, a host that is not an allowed
 * source type, or an unknown player option), so nothing is inserted.
 *
 * @public
 */
export const insertVideoCommand: PMCommandInternal<PayloadInput> = {
    name: 'insertVideo',
    meta: { label: 'Insert Video', category: 'media' },

    /**
     * Determines whether the non-empty payload contains only videos with valid sources and options.
     *
     * @param {PMCommandContext} ctx - Command execution context.
     * @param {PayloadInput} payload - Video or list of videos to validate.
     * @returns {boolean} True when the payload is non-empty and all sources are valid.
     */
    canExecute(ctx: PMCommandContext, payload: PayloadInput): boolean {
        const videos: readonly InsertVideoPayload[] = isArrayPayload(payload) ? payload : [payload];
        if (videos.length === 0) {
            return false;
        }
        return videos.every((video: InsertVideoPayload): boolean => resolveVideoSource(video) !== null);
    },

    /**
     * Inserts one or more videos at the current selection.
     *
     * Block videos use block-aware replacement at eligible text cursors; otherwise,
     * the selected content is replaced. The first inserted video is selected.
     *
     * @param {PMCommandContext} ctx - Command execution context and dispatch interface.
     * @param {PayloadInput} payload - Video or list of videos to insert.
     * @returns {void}
     */
    execute(ctx: PMCommandContext, payload: PayloadInput): void {
        const pmState: PMEditorState = ctx.pmState;
        const schema: PMSchema = pmState.schema;
        const transaction: PMTransaction = pmState.tr;
        const videos: readonly InsertVideoPayload[] = isArrayPayload(payload) ? payload : [payload];
        const nodesToInsert: PMNode[] = [];

        for (const video of videos) {
            const displayMode: VideoDisplayMode = video.display ?? 'block';
            const videoNodeType: PMNodeType | null = resolveVideoType(schema, displayMode);
            if (!videoNodeType) {
                return;
            }
            const source: ResolvedVideoSource | null = resolveVideoSource(video);
            if (!source) {
                return;
            }
            const videoAttributes: Record<string, unknown> = buildVideoAttrs(video, source);
            // A caption lives in the block node only; an inline video never has one.
            const caption: string = videoNodeType === schema.nodes['video'] && typeof video.caption === 'string'
                ? video.caption.trim() : '';
            if (videoNodeType === schema.nodes['video'] && caption.length > 0) {
                videoAttributes['caption'] = true;
            }
            nodesToInsert.push(videoNodeType.create(
                videoAttributes,
                caption ? schema.text(caption) : undefined
            ));
        }

        const { from, to, $from } = pmState.selection;
        const isBlockVideo: boolean = videos[0]?.display !== 'inline';
        const isOnlyBlockContent: boolean = nodesToInsert.every((node: PMNode): boolean => node.isBlock);

        if (isBlockVideo && from === to && isOnlyBlockContent && $from.parent.isTextblock && !$from.parent.type.spec.code) {
            let posStart: number = from;
            let posEnd: number = to;
            if ($from.parent.childCount === 0) {
                posStart = $from.before();
                posEnd = $from.after();
            } else if ($from.parentOffset === 0) {
                posStart = Math.max(0, from - 1);
            }
            transaction.replaceWith(posStart, posEnd, nodesToInsert);
            ensureTrailingTextblock(transaction, schema, nodesToInsert);
            const selectionPosition: number = resolveInsertedNodeSelection(transaction.doc, nodesToInsert);
            transaction.setSelection(NodeSelection.create(transaction.doc, selectionPosition));
            ctx.dispatch(wrapTransaction(transaction));
            return;
        }

        let insertionPosition: number = from;
        if (from !== to) {
            transaction.delete(from, to);
            insertionPosition = transaction.mapping.map(from);
        }
        transaction.insert(insertionPosition, nodesToInsert);
        if (isBlockVideo && isOnlyBlockContent) {
            ensureTrailingTextblock(transaction, schema, nodesToInsert);
        }
        const selectionPosition: number = resolveInsertedNodeSelection(transaction.doc, nodesToInsert);
        transaction.setSelection(NodeSelection.create(transaction.doc, selectionPosition));
        ctx.dispatch(wrapTransaction(transaction));
    }
};
