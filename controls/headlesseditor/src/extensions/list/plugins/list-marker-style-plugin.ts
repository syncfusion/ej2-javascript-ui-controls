import { PMDecoration, PMDecorationSet, PMMark, PMNode, PMPlugin, PMEditorState } from '../../../pm/pm-guard';

interface TextStyleAttrs {
    color?: unknown;
    fontSize?: unknown;
}

interface MarkerStyleProperty {
    read: (attrs: TextStyleAttrs) => unknown;
    cssProperty: string;
}

const MARKER_STYLE_PROPERTIES: readonly MarkerStyleProperty[] = [
    { read: (attrs: TextStyleAttrs): unknown => attrs.color, cssProperty: 'color' },
    { read: (attrs: TextStyleAttrs): unknown => attrs.fontSize, cssProperty: 'font-size' }
];

/**
 * Returns the textStyle value shared by every text node in the block, or null when
 * the block has no text, any text lacks the value, or the values differ.
 *
 * @param {PMNode} block - The first block of a list item.
 * @param {MarkerStyleProperty} property - The textStyle property to read.
 * @param {PMMark[] | null} emptyBlockMarks - Pending marks used when the block has no content yet.
 * @returns {string | null} The uniform value, if any.
 */
// Reads one marker-relevant textStyle property and returns it only when the block is uniform.
function getUniformTextStyle(block: PMNode, property: MarkerStyleProperty, emptyBlockMarks: readonly PMMark[] | null): string | null {
    // Use pending textStyle marks for empty blocks.
    if (block.childCount === 0) {
        const pending: PMMark | undefined = emptyBlockMarks?.find((m: PMMark): boolean => m.type.name === 'textStyle');
        const pendingValue: unknown = pending ? property.read(pending.attrs) : null;
        return typeof pendingValue === 'string' && pendingValue !== '' ? pendingValue : null;
    }
    let value: string | null = null;
    let uniform: boolean = block.childCount > 0;
    // Ensure all text children share the same style value.
    block.forEach((child: PMNode): void => {
        if (!uniform) {
            return;
        }
        const mark: PMMark | undefined = child.isText
            ? child.marks.find((m: PMMark): boolean => m.type.name === 'textStyle')
            : undefined;
        const current: unknown = mark ? property.read(mark.attrs) : null;
        if (typeof current !== 'string' || current === '' || (value !== null && value !== current)) {
            uniform = false;
            return;
        }
        value = current;
    });
    return uniform ? value : null;
}

/**
 * Builds node decorations carrying the marker-relevant text style of each list item.
 *
 * @param {PMEditorState} state - The current editor state.
 * @returns {PMDecorationSet} Decorations for list items whose text is uniformly styled.
 */
// Builds the complete set of list-item node decorations for the supplied editor state.
function buildMarkerDecorations(state: PMEditorState): PMDecorationSet {
    const decorations: PMDecoration[] = [];
    state.doc.descendants((node: PMNode, pos: number): boolean => {
        if (node.type.name !== 'listItem') {
            return true;
        }
        const first: PMNode | null = node.firstChild;
        if (first) {
            const declarations: string[] = [];
            // Use stored marks only when the cursor is in the first block.
            const emptyBlockMarks: readonly PMMark[] | null = state.selection.$from.parent === first ? state.storedMarks : null;
            for (const property of MARKER_STYLE_PROPERTIES) {
                const value: string | null = getUniformTextStyle(first, property, emptyBlockMarks);
                if (value) {
                    declarations.push(`${property.cssProperty}: ${value}`);
                }
            }
            // Apply uniform text styles to the list item marker.
            if (declarations.length) {
                decorations.push(PMDecoration.node(pos, pos + node.nodeSize, { style: declarations.join('; ') }));
            }
        }
        return true;
    });
    return PMDecorationSet.create(state.doc, decorations);
}

/**
 * Creates a plugin that mirrors the font color and font size of a list item's text
 * onto the `<li>` so the bullet or number marker renders with the same formatting.
 *
 * @returns {PMPlugin} The list marker style plugin.
 */
export function createListMarkerStylePlugin(): PMPlugin {
    return new PMPlugin({
        props: {
            decorations(state: PMEditorState): PMDecorationSet {
                return buildMarkerDecorations(state);
            }
        }
    });
}
