/**
 * line-height.ts — Public facade: set line height on the selected text block.
 *
 * Stores line height as a node attribute (`lineHeight`) on block-level nodes
 * via `tr.setNodeMarkup`. Only positive unitless numeric multipliers are
 * written; CSS lengths and keywords are rejected.
 *
 * The set of block types that participate is supplied by the caller. The
 * command has no opinion on which types are eligible.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNode } from '../../../pm/pm-guard';
import { normalizeLineHeight } from '../../common/line-height-attributes';

/**
 * Payload for `setLineHeight`.
 */
export interface SetLineHeightPayload {
    /**
     * Positive unitless line-height multiplier, such as `1.5`, `3`, or `4`.
     */
    lineHeight: string;
}

/**
 * Build the `setLineHeight` command scoped to the given block types.
 *
 * @param {string[]} eligibleTypes Block type names that may receive line height.
 * @returns {Object} Command bound to that list.
 */
export function setLineHeightCommand(
    eligibleTypes: readonly string[]
): PMCommandInternal<SetLineHeightPayload> {
    const eligible: Set<string> = new Set(eligibleTypes);

    return {
        name: 'setLineHeight',
        meta: { label: 'Line Height', category: 'structure' },

        canExecute(ctx: PMCommandContext, payload?: SetLineHeightPayload): boolean {
            if (!payload || normalizeLineHeight(payload.lineHeight) === null) {
                return false;
            }
            const pmState: PMEditorState = ctx.pmState;
            const { from, to } = pmState.selection;
            let found: boolean = false;
            pmState.doc.nodesBetween(from, to, (node: PMNode): boolean | void => {
                if (eligible.has(node.type.name)) {
                    found = true;
                    return false;
                }
                return undefined;
            });
            return found;
        },

        execute(ctx: PMCommandContext, payload?: SetLineHeightPayload): void {
            if (!payload) {
                return;
            }
            const lineHeight: string | null = normalizeLineHeight(payload.lineHeight);
            if (lineHeight === null) {
                return;
            }
            const pmState: PMEditorState = ctx.pmState;
            const { from, to } = pmState.selection;
            let tr: PMTransaction = pmState.tr;
            let changed: boolean = false;

            const apply: (target: PMNode, targetPos: number) => void = (target: PMNode, targetPos: number): void => {
                const nextAttrs: Record<string, unknown> = Object.assign({}, target.attrs);
                nextAttrs['lineHeight'] = lineHeight;
                tr = tr.setNodeMarkup(targetPos, undefined, nextAttrs);
                changed = true;
            };

            pmState.doc.nodesBetween(from, to, (node: PMNode, pos: number): void => {
                if (!eligible.has(node.type.name) || node.attrs['lineHeight'] === lineHeight) {
                    return;
                }
                apply(node, pos);
            });

            if (changed) {
                ctx.dispatch(wrapTransaction(tr));
            }
        }
    };
}

/**
 * Build the `unsetLineHeight` command scoped to the given block types.
 *
 * @param {string[]} eligibleTypes Block type names eligible for clearing line height.
 * @returns {Object} Command bound to that list.
 */
export function unsetLineHeightCommand(
    eligibleTypes: readonly string[]
): PMCommandInternal<void> {
    const eligible: Set<string> = new Set(eligibleTypes);

    return {
        name: 'unsetLineHeight',
        meta: { label: 'Unset Line Height', category: 'structure' },

        canExecute(ctx: PMCommandContext): boolean {
            const pmState: PMEditorState = ctx.pmState;
            const { from, to } = pmState.selection;
            let found: boolean = false;
            pmState.doc.nodesBetween(from, to, (node: PMNode): boolean | void => {
                if (eligible.has(node.type.name) && node.attrs['lineHeight'] != null) {
                    found = true;
                    return false;
                }
                return undefined;
            });
            return found;
        },

        execute(ctx: PMCommandContext): void {
            const pmState: PMEditorState = ctx.pmState;
            const { from, to } = pmState.selection;
            let tr: PMTransaction = pmState.tr;
            let changed: boolean = false;

            const clear: (target: PMNode, targetPos: number) => void = (target: PMNode, targetPos: number): void => {
                if (target.attrs['lineHeight'] == null) {
                    return;
                }
                const nextAttrs: Record<string, unknown> = Object.assign({}, target.attrs);
                delete nextAttrs['lineHeight'];
                tr = tr.setNodeMarkup(targetPos, undefined, nextAttrs);
                changed = true;
            };

            pmState.doc.nodesBetween(from, to, (node: PMNode, pos: number): void => {
                if (eligible.has(node.type.name)) {
                    clear(node, pos);
                }
            });

            if (changed) {
                ctx.dispatch(wrapTransaction(tr));
            }
        }
    };
}
