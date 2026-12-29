/**
 * Table header state helper.
 *
 * The Table Quick Toolbar exposes a `Header Row` switch inside the `Row`
 * dropdown and a `Header Column` switch inside the `Column` dropdown. Both
 * switches operate on the current table selection: every logical row or
 * column covered by the selected cell range is affected, and a caret in a
 * single cell targets that cell's row or column.
 *
 * The state is read from the headless ProseMirror document, and the toggle is
 * delegated to the headless `toggleHeaderRow` / `toggleHeaderColumn` commands,
 * which apply the change in one transaction and keep it undoable.
 *
 * All ProseMirror types stay behind the local structural interfaces below, so
 * this module never imports ProseMirror directly.
 */

import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';

/**
 * Minimal ProseMirror node shape used by the header helper.
 * @hidden
 */
interface HeaderNode {
    /** The node type. Only `name` is read. */
    type: { name: string };
    /** The node attributes. */
    attrs: Record<string, unknown>;
    /** Number of child nodes. */
    childCount: number;
    /**
     * Returns the child node at the given index.
     *
     * @param {number} index - Zero-based index of the child node.
     * @returns {HeaderNode} The child node.
     */
    child(index: number): HeaderNode;
    /** Size of the node in the document. */
    readonly nodeSize: number;
}

/**
 * Minimal ProseMirror document shape used by the header helper.
 * @hidden
 */
interface HeaderDoc {
    /** Number of child nodes. */
    childCount: number;
    /**
     * Returns the child node at the given index.
     *
     * @param {number} index - Zero-based index of the child node.
     * @returns {HeaderNode} The child node.
     */
    child(index: number): HeaderNode;
}

/**
 * Minimal ProseMirror state shape used by the header helper.
 * @hidden
 */
interface HeaderState {
    doc: HeaderDoc;
    selection: { from: number; to: number };
}

/**
 * Minimal ProseMirror integration shape used by the header helper.
 * @hidden
 */
interface HeaderIntegration {
    getState(): HeaderState;
}

/**
 * A table node together with its position in the document.
 * @hidden
 */
interface LocatedTable {
    /** The table node. */
    table: HeaderNode;
    /** The position of the table node (the position *before* it). */
    pos: number;
}

/**
 * A table cell placed on the logical grid.
 * @hidden
 */
interface GridCell {
    /** The cell node. */
    cell: HeaderNode;
    /** The position of the cell (the position *before* it). */
    pos: number;
    /** The position just after the cell. */
    end: number;
    /** First logical row covered by the cell. */
    top: number;
    /** Last logical row covered by the cell. */
    bottom: number;
    /** First logical column covered by the cell. */
    left: number;
    /** Last logical column covered by the cell. */
    right: number;
}

/**
 * The axis a header switch operates on.
 * @hidden
 */
export type TableHeaderAxis = 'row' | 'column';

/**
 * Node name of a table header cell.
 * @hidden
 */
const HEADER_NODE: string = 'tableHeader';

/**
 * Node name of a table.
 * @hidden
 */
const TABLE_NODE: string = 'table';

/**
 * Resolves the headless editor's ProseMirror integration from the RTE.
 *
 * @param {RichTextEditorUI} parent - The editor instance.
 * @returns {HeaderIntegration} The integration manager.
 * @hidden
 */
function resolveIntegration(parent: RichTextEditorUI): HeaderIntegration {
    const core: { editor: { integration: HeaderIntegration } } =
        parent.baseEditorCore as unknown as { editor: { integration: HeaderIntegration } };
    return core.editor.integration;
}

/**
 * Walks the document and returns the table node that contains `pos`.
 *
 * Positions follow the ProseMirror convention: a node's position is the
 * position *before* the node, and a node's children start one position after
 * it. The document root is the one exception — its children start at `0`.
 *
 * @param {HeaderDoc} doc - The ProseMirror document.
 * @param {number} pos - The absolute position to locate.
 * @returns {LocatedTable | null} The table and its position, or `null`.
 * @hidden
 */
function findTable(doc: HeaderDoc, pos: number): LocatedTable | null {
    let result: LocatedTable | null = null;
    const visit: (node: HeaderNode, nodePos: number, isRoot: boolean) => boolean =
        (node: HeaderNode, nodePos: number, isRoot: boolean): boolean => {
            if (node.type.name === TABLE_NODE && pos >= nodePos && pos < nodePos + node.nodeSize) {
                result = { table: node, pos: nodePos };
                return false;
            }
            // The root's children start at 0; every other node's children
            // start one position after the node itself.
            let childPos: number = isRoot ? 0 : nodePos + 1;
            for (let i: number = 0; i < node.childCount; i++) {
                const child: HeaderNode = node.child(i);
                if (!visit(child, childPos, false)) {
                    return false;
                }
                childPos += child.nodeSize;
            }
            return true;
        };
    visit(doc as HeaderNode, 0, true);
    return result;
}

/**
 * Places every cell of the table on the logical grid. Rowspans and colspans
 * occupy every logical row and column they cover, so a covered line is never
 * counted twice.
 *
 * @param {LocatedTable} located - The table and its document position.
 * @returns {GridCell[]} The cells with their logical bounds.
 * @hidden
 */
function buildGrid(located: LocatedTable): GridCell[] {
    const grid: GridCell[] = [];
    // Maps a logical column to the first logical row it is free again.
    const occupied: Map<number, number> = new Map<number, number>();
    let rowPos: number = located.pos + 1;
    for (let r: number = 0; r < located.table.childCount; r++) {
        const row: HeaderNode = located.table.child(r);
        let cellPos: number = rowPos + 1;
        let column: number = 0;
        for (let c: number = 0; c < row.childCount; c++) {
            const cell: HeaderNode = row.child(c);
            while ((occupied.get(column) || 0) > r) {
                column++;
            }
            const colspan: number = cell.attrs.colspan as number;
            const rowspan: number = cell.attrs.rowspan as number;
            grid.push({
                cell: cell,
                pos: cellPos,
                end: cellPos + cell.nodeSize,
                top: r,
                bottom: r + rowspan - 1,
                left: column,
                right: column + colspan - 1
            });
            for (let offset: number = 0; offset < colspan; offset++) {
                occupied.set(column + offset, r + rowspan);
            }
            column += colspan;
            cellPos += cell.nodeSize;
        }
        rowPos += row.nodeSize;
    }
    return grid;
}

/**
 * Returns the grid cell that contains `pos`.
 *
 * @param {GridCell[]} grid - The table cells on the logical grid.
 * @param {number} pos - The document position.
 * @returns {GridCell | undefined} The containing cell, if any.
 * @hidden
 */
function findGridCell(grid: GridCell[], pos: number): GridCell | undefined {
    return grid.find((entry: GridCell): boolean => pos >= entry.pos && pos < entry.end);
}

/**
 * Resolves the logical lines of the given axis covered by the selection.
 * The selection's two ends define a rectangle on the grid; a caret inside one
 * cell yields that cell's rectangle.
 *
 * @param {GridCell[]} grid - The table cells on the logical grid.
 * @param {object} selection - The document selection.
 * @param {TableHeaderAxis} axis - The axis to resolve.
 * @returns {number[]} The covered logical line indexes, or an empty list when the selection is not in a cell.
 * @hidden
 */
function getCoveredLines(grid: GridCell[], selection: { from: number; to: number }, axis: TableHeaderAxis): number[] {
    const start: GridCell | undefined = findGridCell(grid, selection.from);
    if (!start) {
        return [];
    }
    const end: GridCell = findGridCell(grid, selection.to) || start;
    const first: number = axis === 'row' ? Math.min(start.top, end.top) : Math.min(start.left, end.left);
    const last: number = axis === 'row' ? Math.max(start.bottom, end.bottom) : Math.max(start.right, end.right);
    const lines: number[] = [];
    for (let index: number = first; index <= last; index++) {
        lines.push(index);
    }
    return lines;
}

/**
 * Reports whether every cell that crosses the given logical line is a header cell.
 *
 * @param {GridCell[]} grid - The table cells on the logical grid.
 * @param {TableHeaderAxis} axis - The axis of the line.
 * @param {number} index - The logical row or column index.
 * @returns {boolean} `true` when the line is a header line.
 * @hidden
 */
function isHeaderLine(grid: GridCell[], axis: TableHeaderAxis, index: number): boolean {
    let crossed: boolean = false;
    for (let i: number = 0; i < grid.length; i++) {
        // why: `i` is a loop counter over a local array, not user input
        // eslint-disable-next-line security/detect-object-injection
        const entry: GridCell = grid[i];
        const crosses: boolean = axis === 'row'
            ? entry.top <= index && index <= entry.bottom
            : entry.left <= index && index <= entry.right;
        if (crosses) {
            crossed = true;
            if (entry.cell.type.name !== HEADER_NODE) {
                return false;
            }
        }
    }
    return crossed;
}

/**
 * Resolves the table node that holds the current selection.
 *
 * @param {RichTextEditorUI} parent - The editor instance.
 * @returns {LocatedTable | null} The located table, or `null` when the selection is not in a table.
 * @hidden
 */
export function resolveCurrentTable(parent: RichTextEditorUI): LocatedTable | null {
    const state: HeaderState = resolveIntegration(parent).getState();
    return findTable(state.doc, state.selection.from);
}

/**
 * Reads whether every logical row or column covered by the selection is a
 * header. Returns `null` when the selection is not inside a table.
 *
 * @param {RichTextEditorUI} parent - The editor instance.
 * @param {TableHeaderAxis} axis - The axis to read.
 * @returns {boolean | null} Header state of the selected lines, or `null` outside a table.
 * @hidden
 */
export function getTableHeaderState(parent: RichTextEditorUI, axis: TableHeaderAxis): boolean | null {
    const state: HeaderState = resolveIntegration(parent).getState();
    const located: LocatedTable | null = findTable(state.doc, state.selection.from);
    if (!located) {
        return null;
    }
    const grid: GridCell[] = buildGrid(located);
    const lines: number[] = getCoveredLines(grid, state.selection, axis);
    if (lines.length === 0) {
        return null;
    }
    for (let i: number = 0; i < lines.length; i++) {
        // why: `i` is a loop counter over a local array, not user input
        // eslint-disable-next-line security/detect-object-injection
        if (!isHeaderLine(grid, axis, lines[i])) {
            return false;
        }
    }
    return true;
}

/**
 * Toggles the header state of the rows or columns covered by the selection
 * through the headless `toggleHeaderRow` / `toggleHeaderColumn` command.
 *
 * @param {RichTextEditorUI} parent - The editor instance.
 * @param {TableHeaderAxis} axis - The axis the switch operates on.
 * @returns {void}
 * @hidden
 */
export function toggleSelectedHeaders(parent: RichTextEditorUI, axis: TableHeaderAxis): void {
    parent.editorController.process(parent, axis === 'row' ? 'toggleHeaderRow' : 'toggleHeaderColumn', undefined, undefined,
                                    { source: 'quickToolbar' });
}

/**
 * Reads whether row numbers are shown for the table that holds the selection.
 * Returns `null` when the selection is not inside a table.
 *
 * @param {RichTextEditorUI} parent - The editor instance.
 * @returns {boolean | null} Row-number visibility of the selected table, or `null` outside a table.
 * @hidden
 */
export function getRowNumbersState(parent: RichTextEditorUI): boolean | null {
    const located: LocatedTable | null = resolveCurrentTable(parent);
    return located ? located.table.attrs['showRowNumbers'] === true : null;
}

/**
 * Toggles row numbers for the table that holds the selection through the
 * headless `toggleRowNumbers` command.
 *
 * @param {RichTextEditorUI} parent - The editor instance.
 * @returns {void}
 * @hidden
 */
export function toggleSelectedRowNumbers(parent: RichTextEditorUI): void {
    parent.editorController.process(parent, 'toggleRowNumbers', undefined, undefined, { source: 'quickToolbar' });
}
