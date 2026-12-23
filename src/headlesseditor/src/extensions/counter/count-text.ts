/**
 * Plain-text walking used by the counter extension.
 *
 * The walk uses the public document model so counting stays outside
 * `src/pm/`. A block that contains text ends with a newline. An empty
 * block adds nothing. A hard break becomes a newline. Text is
 * concatenated inside a block.
 */

import { EditorNode, TextNode } from '../../core/model/editor-node';

const HARD_BREAK: string = 'hard_break';

/**
 * Builds the plain text of a document or subtree for counting.
 *
 * @param {EditorNode} node - Document or subtree to walk.
 * @returns {string} Text with block and hard-break separators.
 * @hidden
 */
export function documentPlainText(node: EditorNode): string {
    return walk(node, true);
}

/**
 * @param {EditorNode} node - Current node.
 * @param {boolean} isRoot - True for the node the caller asked to measure.
 * @returns {string} Text contributed by this node.
 */
function walk(node: EditorNode, isRoot: boolean): string {
    if (isTextNode(node)) {
        return node.text;
    }
    if (node.type === HARD_BREAK) {
        return '\n';
    }
    const children: EditorNode[] = node.children ?? [];
    if (children.length === 0) {
        return '';
    }
    const parts: string[] = children.map((child: EditorNode): string => walk(child, false));
    if (isRoot) {
        return joinBlocks(parts);
    }
    if (isInline(node)) {
        return parts.join('');
    }
    const joined: string = joinBlocks(parts);
    return joined.length > 0 ? joined + '\n' : '';
}

/**
 * Joins block contributions with a newline between non-empty parts.
 *
 * @param {string[]} parts - Text already produced by each child.
 * @returns {string} Joined text.
 */
function joinBlocks(parts: string[]): string {
    const filled: string[] = [];
    for (const part of parts) {
        const trimmed: string = part.replace(/\n$/, '');
        if (trimmed.length > 0) {
            filled.push(trimmed);
        }
    }
    return filled.join('\n');
}

/**
 * @param {EditorNode} node - Node to test.
 * @returns {boolean} True when the node carries a text string.
 */
function isTextNode(node: EditorNode): node is TextNode {
    return typeof (node as TextNode).text === 'string';
}

/**
 * Inline containers must not insert a block separator.
 *
 * @param {EditorNode} node - Node to classify.
 * @returns {boolean} True when the node does not end a block.
 */
function isInline(node: EditorNode): boolean {
    const children: EditorNode[] = node.children ?? [];
    if (children.length === 0) {
        return false;
    }
    return children.every((child: EditorNode): boolean => {
        return isTextNode(child) || child.type === HARD_BREAK;
    });
}
