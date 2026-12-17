import { PMEditorState, PMNode, PMResolvedPos } from '../../../pm/pm-guard';

/**
 * A selected video node and its document position.
 *
 * @hidden
 */
export interface SelectedVideo {
    node: PMNode;
    position: number;
}

/**
 * Resolves a selected Video node, including a Video caption's text selection.
 *
 * @param {PMEditorState} state - Current editor state.
 * @returns {SelectedVideo | null} The selected Video and position, when available.
 * @hidden
 */
export function getSelectedVideo(state: PMEditorState): SelectedVideo | null {
    const selection: { from: number; node?: PMNode | null } = state.selection as { from: number; node?: PMNode | null };
    const selectedNode: PMNode | null = selection.node ?? state.doc.nodeAt(selection.from);
    if (selectedNode && (selectedNode.type.name === 'video' || selectedNode.type.name === 'videoInline')) {
        return { node: selectedNode, position: selection.from };
    }

    const $from: PMResolvedPos = state.selection.$from;
    for (let depth: number = $from.depth; depth > 0; depth--) {
        const ancestor: PMNode = $from.node(depth);
        if (ancestor.type.name === 'video' || ancestor.type.name === 'videoInline') {
            return { node: ancestor, position: $from.before(depth) };
        }
    }
    return null;
}
