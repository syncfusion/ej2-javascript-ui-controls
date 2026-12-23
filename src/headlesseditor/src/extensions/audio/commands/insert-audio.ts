import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMNode, PMNodeType, PMSchema, PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import type { AudioOptions, InsertAudioPayload } from '../types';
import { resolveAudioSource, ResolvedAudioSource } from './resolve-audio-source';

type PayloadInput = InsertAudioPayload | readonly InsertAudioPayload[];

/**
 * Creates a command that inserts one audio payload or a non-empty array of payloads at the current selection.
 *
 * Omitted values use the extension options or audio defaults. `canExecute` is false when the payload list is
 * empty or any source or playback option is invalid, so nothing is inserted.
 *
 * @param {AudioOptions} [options] - Extension options (`allowBase64`, defaults for new audio).
 * @returns {PMCommandInternal<PayloadInput>} The command.
 * @public
 */
export function insertAudioCommand(options: AudioOptions = {}): PMCommandInternal<PayloadInput> {
    const allowBase64: boolean = options.allowBase64 !== false;
    const toList: (payload: PayloadInput) => readonly InsertAudioPayload[] =
        (payload: PayloadInput): readonly InsertAudioPayload[] => Array.isArray(payload) ? payload : [payload as InsertAudioPayload];

    return {
        name: 'insertAudio',
        meta: { label: 'Insert Audio', category: 'media' },

        canExecute(_ctx: PMCommandContext, payload: PayloadInput): boolean {
            const items: readonly InsertAudioPayload[] = toList(payload);
            return items.length > 0 && items.every(
                (item: InsertAudioPayload): boolean => resolveAudioSource(item, allowBase64, options.preload) !== null);
        },

        execute(ctx: PMCommandContext, payload: PayloadInput): void {
            const state: PMEditorState = ctx.pmState;
            const schema: PMSchema = state.schema;
            const nodes: PMNode[] = [];
            for (const item of toList(payload)) {
                const source: ResolvedAudioSource | null = resolveAudioSource(item, allowBase64, options.preload);
                const display: string = item.display ?? options.display ?? 'block';
                const type: PMNodeType | undefined = schema.nodes[display === 'inline' ? 'audioInline' : 'audio'];
                if (!source || !type) {
                    return;
                }
                const caption: string = type.name === 'audio' && typeof item.caption === 'string' ? item.caption.trim() : '';
                nodes.push(type.create(Object.assign({}, source, {
                    title: item.title ?? '',
                    display: type.name === 'audio' ? 'block' : 'inline',
                    align: item.align ?? options.align ?? 'none',
                    wrap: item.wrap ?? options.wrap ?? 'none',
                    caption: caption.length > 0
                }), caption ? schema.text(caption) : undefined));
            }
            const transaction: PMTransaction = state.tr;
            const { from, to, $from } = state.selection;
            const blocksOnly: boolean = nodes.every((node: PMNode): boolean => node.isBlock);
            if (blocksOnly && from === to && $from.parent.isTextblock && $from.parent.childCount === 0) {
                transaction.replaceWith($from.before(), $from.after(), nodes);
            } else {
                transaction.replaceWith(from, to, nodes);
            }
            if (blocksOnly && transaction.doc.lastChild && transaction.doc.lastChild.type.name === 'audio') {
                const paragraph: PMNode | null = schema.nodes['paragraph']?.createAndFill() ?? null;
                if (paragraph) {
                    transaction.insert(transaction.doc.content.size, paragraph);
                }
            }
            let firstPosition: number = -1;
            transaction.doc.descendants((node: PMNode, position: number): boolean => {
                if (firstPosition === -1 && nodes.indexOf(node) !== -1) {
                    firstPosition = position;
                }
                return firstPosition === -1;
            });
            transaction.setSelection(NodeSelection.create(transaction.doc, Math.max(0, firstPosition)));
            ctx.dispatch(wrapTransaction(transaction));
        }
    };
}
