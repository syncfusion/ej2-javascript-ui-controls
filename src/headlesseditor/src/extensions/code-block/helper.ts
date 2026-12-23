
import { PMEditorState, PMNodeType, PMResolvedPos } from '../../pm/pm-guard';

/**
 * Returns the depth of the nearest `codeBlock` ancestor of `$pos`,
 * or `-1` when not inside one.
 *
 * @param {PMResolvedPos} $pos - Resolved document position to inspect.
 * @returns {number} Depth of the nearest `codeBlock` ancestor, or `-1`.
 *
 * @hidden
 */
export function findCodeBlockDepth($pos: PMResolvedPos): number {
    for (let d: number = $pos.depth; d >= 0; d--) {
        if ($pos.node(d).type.name === 'codeBlock') { return d; }
    }
    return -1;
}

/**
 * Gets the text content of the code block at the current selection.
 *
 * Returns the text only when the current selection is inside a `codeBlock`;
 * otherwise returns an empty string.
 *
 * @param {PMEditorState} pmState - The current ProseMirror editor state.
 * @returns {string} The text content of the code block, or `''` when the
 *   selection is not inside one.
 *
 * @hidden
 */
export function getCodeBlockContent(pmState: PMEditorState): string {
    const codeBlockType: PMNodeType | undefined = pmState.schema.nodes['codeBlock'];
    if (!codeBlockType) { return ''; }

    const depth: number = findCodeBlockDepth(pmState.selection.$from);
    if (depth === -1) { return ''; }

    const node: { textContent?: string } | null = pmState.selection.$from.node(depth);
    return node && typeof node.textContent === 'string' ? node.textContent : '';
}
