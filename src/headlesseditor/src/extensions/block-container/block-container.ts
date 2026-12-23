import { defineExtension } from '../../core/extensions/define-extension';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import { NodeContent } from '../../core/schema/types/content-expression';
import { DOMOutputDescriptor, ExtensionDefinition, ExtensionDOMSpecs, ExtensionScope } from '../../core/extensions/types';
import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { canJoin, liftTarget, PMEditorState, PMNode, PMNodeRange, PMResolvedPos, PMTransaction } from '../../pm/pm-guard';

/**
 * Lifts the current block out of its `blockContainer` when the cursor sits at
 * the start of the container's first child. An emptied container is removed.
 *
 * @param {Object} editor - The editor instance.
 * @returns {boolean} True when the block was lifted.
 */
function liftAtContainerStart(editor: ExtensionScope<object>['editor']): boolean {
    const state: PMEditorState = editor.integration.getState();
    const $from: PMResolvedPos = state.selection.$from;
    if (!state.selection.empty || $from.parentOffset !== 0 || $from.depth < 2) {
        return false;
    }
    if ($from.node(-1).type.name !== 'blockContainer' || $from.index(-1) !== 0) {
        return false;
    }
    const range: PMNodeRange | null = $from.blockRange();
    if (!range) {
        return false;
    }
    const target: number | null = liftTarget(range);
    if (typeof target !== 'number') {
        return false;
    }
    editor.integration.dispatch(state.tr.lift(range, target).scrollIntoView() as never);
    return true;
}

/**
 * Generic structural container for preserved HTML block wrappers.
 *
 * A `div`, `section`, `article`, `header`, `footer`, `main`, `nav`, `aside` or
 * custom wrapper that holds block content is parsed into a `blockContainer`
 * and rendered back as a `div`. A wrapper with only inline content becomes a
 * paragraph instead (see `normalizeBlockContainerHtml`).
 *
 * **Keyboard:** Backspace at the start of the container's first block joins it
 * with the previous container (when the previous sibling is a container) or
 * otherwise lifts that block out; Delete at the end of the last block joins the
 * next container. Enter in an empty last block leaves the container (base
 * keymap behaviour).
 */
/**
 * Returns the depth of the `blockContainer` whose first textblock holds `$pos` at its
 * start (or end, for `atEnd`), or `-1`.
 *
 * @param {PMResolvedPos} $pos - Cursor position.
 * @param {boolean} atEnd - Test the end of the container's last textblock instead.
 * @returns {number} Container depth, or -1.
 */
function containerEdgeDepth($pos: PMResolvedPos, atEnd: boolean): number {
    if (!$pos.parent || !$pos.parent.isTextblock || $pos.depth < 2) {
        return -1;
    }
    if (atEnd ? $pos.parentOffset !== $pos.parent.content.size : $pos.parentOffset !== 0) {
        return -1;
    }
    const depth: number = $pos.depth - 1;
    const container: PMNode = $pos.node(depth);
    if (container.type.name !== 'blockContainer') {
        return -1;
    }
    const index: number = $pos.index(depth);
    return (atEnd ? index === container.childCount - 1 : index === 0) ? depth : -1;
}

/**
 * Joins two adjacent containers and then the textblocks that meet at the join, so
 * Backspace / Delete between two container lines behaves like joining two lines.
 *
 * @param {Object} editor The editor instance.
 * @param {boolean} forward - `true` for Delete at the end of a container, `false` for Backspace at its start.
 * @returns {boolean} True when the containers were joined.
 */
function joinAdjacentContainers(editor: ExtensionScope<object>['editor'], forward: boolean): boolean {
    const state: PMEditorState = editor.integration.getState();
    if (!state.selection.empty) {
        return false;
    }
    const $pos: PMResolvedPos = forward ? state.selection.$to : state.selection.$from;
    const depth: number = containerEdgeDepth($pos, forward);
    if (depth === -1) {
        return false;
    }
    // Boundary between this container and its sibling.
    const boundary: number = forward ? $pos.after(depth) : $pos.before(depth);
    const $boundary: PMResolvedPos = state.doc.resolve(boundary);
    const sibling: PMNode | null = forward ? $boundary.nodeAfter : $boundary.nodeBefore;
    if (!sibling || sibling.type.name !== 'blockContainer' || !canJoin(state.doc, boundary)) {
        return false;
    }
    const tr: PMTransaction = state.tr.join(boundary);
    // The two textblocks now meet one position before the old boundary.
    const inner: number = boundary - 1;
    if (canJoin(tr.doc, inner)) {
        tr.join(inner);
    }
    editor.integration.dispatch(tr.scrollIntoView() as never);
    return true;
}

export const blockContainerExtension: ExtensionDefinition = defineExtension({
    name: 'blockContainer',

    priority: 10,

    nodes(): NodeDefinition[] {
        return [{
            name: 'blockContainer',
            group: 'block',
            content: NodeContent.block().oneOrMore(),
            // Text direction and language of the original wrapper (`dir`, `lang`).
            attrs: [
                { name: 'dir', type: 'string', default: null, omitWhenNull: true } as AttributeDefinition,
                { name: 'lang', type: 'string', default: null, omitWhenNull: true } as AttributeDefinition
            ]
        }];
    },

    domSpecs(): ExtensionDOMSpecs {
        return {
            nodes: {
                blockContainer: {
                    toDOM: (attrs: Record<string, unknown>): DOMOutputDescriptor => {
                        const domAttrs: Record<string, string> = {};
                        if (typeof attrs['dir'] === 'string' && attrs['dir']) {
                            domAttrs['dir'] = attrs['dir'] as string;
                        }
                        if (typeof attrs['lang'] === 'string' && attrs['lang']) {
                            domAttrs['lang'] = attrs['lang'] as string;
                        }
                        return Object.keys(domAttrs).length ? ['div', domAttrs, 0] : ['div', 0];
                    },
                    parseDOM: [{
                        tag: 'div[data-block-container="true"]',
                        getAttrs: (dom: Node): Record<string, unknown> => ({
                            dir: (dom as HTMLElement).getAttribute('dir') || null,
                            lang: (dom as HTMLElement).getAttribute('lang') || null
                        })
                    }]
                }
            }
        };
    },

    /**
     * Registers Backspace handling at the start of a container.
     *
     * @param {ExtensionScope<object>} this - Extension scope carrying the editor.
     * @returns {Object} Keyboard shortcut entries for Backspace.
     */
    keyboardShortcuts(this: ExtensionScope<object>): Record<string, () => boolean> {
        return {
            // Join with the previous container line first; otherwise lift out of the container.
            'Backspace': (): boolean => joinAdjacentContainers(this.editor, false) || liftAtContainerStart(this.editor),
            'Delete': (): boolean => joinAdjacentContainers(this.editor, true)
        };
    }
});

export default blockContainerExtension;
