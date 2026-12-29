/**
 * list-style-defaults.ts — Shared marker-style defaults for list commands.
 */

import { PMEditorState, PMNodeType, PMTransaction } from '../../../pm/pm-guard';

/**
 * Default marker style applied to newly created `bulletList` containers.
 */
export const DEFAULT_BULLET_LIST_STYLE: string = 'disc';

/**
 * Default marker style applied to newly created `orderedList` containers.
 */
export const DEFAULT_ORDERED_LIST_STYLE: string = 'decimal';

/**
 * Build the list-level attribute bag for a newly created or converted list
 * container, including the marker-style default for the target type.
 *
 * Only marker-style tokens that match a known `listStyleType` are honored as
 * overrides. Unrecognized tokens (or non-marker strings like legacy node IDs)
 * are treated as absent and the target type's default is applied instead.
 *
 * @param {string} listType - The logical target list type ('bullet' | 'ordered').
 * @param {string=} listStyleType - Optional explicit `listStyleType` override;
 * when omitted or unrecognized, the target type's default is applied.
 * @returns {object} The complete list-level attribute bag.
 *
 * @hidden
 */
export function buildListAttributes(
    listType: 'bullet' | 'ordered',
    listStyleType?: string
): Record<string, unknown> {
    const attrs: Record<string, unknown> = {};
    const style: string = typeof listStyleType === 'string' && listStyleType.length > 0
        ? listStyleType
        : (listType === 'ordered' ? DEFAULT_ORDERED_LIST_STYLE : DEFAULT_BULLET_LIST_STYLE);
    if (listType === 'ordered') {
        attrs['order'] = 1;
    }
    attrs['listStyleType'] = style;
    return attrs;
}

/** List container names that take part in the level-based style pattern. */
const STYLED_LIST_NAMES: readonly string[] = ['bulletList', 'orderedList'];

/** Ordered-list marker style per nesting level; deeper levels keep the last entry. */
const ORDERED_LEVEL_STYLES: readonly string[] = [
    'decimal', 'lower-alpha', 'lower-roman', 'upper-alpha', 'upper-roman', 'lower-greek'
];

/** Bullet-list marker style per nesting level; deeper levels keep the last entry. */
const BULLET_LEVEL_STYLES: readonly string[] = ['disc', 'circle', 'square'];

/**
 * Resolve the marker style a list gets at a nesting level (1-based).
 *
 * @param {string} listType - The list container type name ('orderedList' or 'bulletList').
 * @param {number} level - The 1-based nesting level.
 * @returns {string} The `listStyleType` for that level; the last style of the pattern for deeper levels.
 *
 * @hidden
 */
export function getListStyleForLevel(listType: string, level: number): string {
    const styles: readonly string[] = listType === 'orderedList' ? ORDERED_LEVEL_STYLES : BULLET_LEVEL_STYLES;
    return styles[Math.min(Math.max(level, 1), styles.length) - 1];
}

/**
 * After a sink (indent) step, give the nested list that the sink just created
 * the style of its nesting level. Joined sibling lists keep their own style and
 * task lists are left untouched. The change is applied to the same transaction.
 *
 * @param {PMTransaction} tr - The transaction produced by the sink command.
 * @param {PMEditorState} pmState - The editor state before the command.
 * @param {PMNodeType} itemType - The list item type the command targets; task items are ignored.
 * @param {boolean} isSink - True for indent, false for outdent.
 * @returns {void}
 *
 * @hidden
 */
export function applyLevelListStyle(
    tr: PMTransaction,
    pmState: PMEditorState,
    itemType: PMNodeType,
    isSink: boolean
): void {
    if (itemType.name !== 'listItem') {
        return;
    }
    const range: any = pmState.selection.$from.blockRange(
        pmState.selection.$to,
        (node: any): boolean => node.childCount > 0 && node.firstChild.type === itemType
    );
    if (!range) {
        return;
    }
    const countLists: (resolved: any, depth: number) => number = (resolved: any, depth: number): number => {
        let count: number = 0;
        for (let d: number = depth; d > 0; d--) {
            if (STYLED_LIST_NAMES.indexOf(resolved.node(d).type.name) !== -1) {
                count++;
            }
        }
        return count;
    };
    const setStyle: (pos: number, node: any, style: string) => void = (pos: number, node: any, style: string): void => {
        if (node.attrs['listStyleType'] !== style) {
            const attrs: Record<string, unknown> = Object.assign({}, node.attrs);
            attrs['listStyleType'] = style;
            tr.setNodeMarkup(pos, undefined, attrs);
        }
    };

    const oldLevel: number = countLists(range.$from, range.depth);
    const start: number = tr.mapping.map(range.start, 1);
    const end: number = tr.mapping.map(range.end, -1);
    const $start: any = tr.doc.resolve(start);
    const containerLevel: number = countLists($start, $start.depth);
    const delta: number = containerLevel - oldLevel;

    const joined: boolean = range.startIndex > 0 &&
        range.parent.child(range.startIndex - 1).lastChild?.type === range.parent.type;
    if (isSink && !joined && containerLevel >= 2 && STYLED_LIST_NAMES.indexOf($start.parent.type.name) !== -1) {
        setStyle($start.before(), $start.parent, getListStyleForLevel($start.parent.type.name, containerLevel));
    }

    if (delta === 0) {
        return;
    }
    tr.doc.nodesBetween(start, end, (node: any, pos: number): boolean => {
        if (STYLED_LIST_NAMES.indexOf(node.type.name) === -1) {
            return true;
        }
        const $pos: any = tr.doc.resolve(pos);
        const level: number = countLists($pos, $pos.depth) + 1;
        if (level > containerLevel) {
            // A style that matches the pattern for the old level was assigned automatically; others are explicit.
            if (node.attrs['listStyleType'] === getListStyleForLevel(node.type.name, level - delta)) {
                setStyle(pos, node, getListStyleForLevel(node.type.name, level));
            }
        }
        return true;
    });
}
