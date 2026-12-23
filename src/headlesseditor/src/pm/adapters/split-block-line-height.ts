/**
 * split-block-line-height.ts — Enter-key block split that keeps line height.
 *
 * ProseMirror creates the block after the cursor with default attributes when
 * the cursor sits at the end of a block. This command passes the lineHeight of
 * a same-type default block through, so the new block keeps its line height.
 * Other attributes and headings-to-paragraph splits are left as ProseMirror
 * creates them.
 */
import {
    PMCommand,
    PMEditorState,
    PMMark,
    PMNode,
    PMNodeType,
    PMResolvedPos,
    PMTransaction,
    pmSplitBlockAs
} from '../pm-guard';

/**
 * Splits the block at the selection, keeping stored marks like `splitBlockKeepMarks`.
 *
 * @param {PMEditorState} state - The editor state to split.
 * @param {Function} dispatch - Receives the split transaction. Omitted for a dry run.
 * @returns {boolean} `true` when the split is possible.
 * @hidden
 */
export const pmSplitBlockKeepLineHeight: PMCommand = (
    state: PMEditorState,
    dispatch?: (tr: PMTransaction) => void
): boolean => {
    const splitNode: (
        node: PMNode,
        atEnd: boolean,
        $from: PMResolvedPos
    ) => { type: PMNodeType; attrs: Record<string, unknown> } | null = (
        node: PMNode,
        atEnd: boolean,
        $from: PMResolvedPos
    ): { type: PMNodeType; attrs: Record<string, unknown> } | null => {
        const defaultType: PMNodeType | null = $from.node(-1).contentMatchAt($from.indexAfter(-1)).defaultType;
        if (!atEnd || !defaultType || node.type !== defaultType) {
            return null;
        }
        return { type: defaultType, attrs: { lineHeight: node.attrs['lineHeight'] } };
    };

    return pmSplitBlockAs(splitNode)(state, dispatch && ((tr: PMTransaction): void => {
        const marks: readonly PMMark[] | null = state.storedMarks
            || (state.selection.$to.parentOffset ? state.selection.$from.marks() : null);
        if (marks) {
            tr.ensureMarks(marks);
        }
        dispatch(tr);
    }));
};
