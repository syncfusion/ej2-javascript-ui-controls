import { PMEditorState, PMNode, PMResolvedPos } from '../../../pm/pm-guard';

/**
 * A selected audio node and its document position.
 *
 * @hidden
 */
export interface SelectedAudio {
    /** Selected audio node. */
    node: PMNode;
    /** Position of the node in the document. */
    position: number;
}

/**
 * Resolves the selected audio node, including a selection inside an audio caption.
 *
 * @param {PMEditorState} state - Current editor state.
 * @returns {SelectedAudio | null} The selected audio and its position, when available.
 * @hidden
 */
export function getSelectedAudio(state: PMEditorState): SelectedAudio | null {
    const selection: { from: number; node?: PMNode | null } = state.selection as { from: number; node?: PMNode | null };
    const selectedNode: PMNode | null = selection.node ?? state.doc.nodeAt(selection.from);
    if (selectedNode && (selectedNode.type.name === 'audio' || selectedNode.type.name === 'audioInline')) {
        return { node: selectedNode, position: selection.from };
    }
    const $from: PMResolvedPos = state.selection.$from;
    for (let depth: number = $from.depth; depth > 0; depth--) {
        const ancestor: PMNode = $from.node(depth);
        if (ancestor.type.name === 'audio') {
            return { node: ancestor, position: $from.before(depth) };
        }
    }
    return null;
}
