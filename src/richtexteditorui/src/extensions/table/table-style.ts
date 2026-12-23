/**
 * Table-level styles (Dashed Borders, Alternate Rows).
 *
 * The selection only identifies the table. Every style is then written to the cells of the whole table
 * through the headless `setCellAttributes` command, one cell at a time inside a single chain, so the
 * change is one undo step. Nothing here touches the DOM.
 */

/**
 * Cell attribute patches written by the Styles dropdown. The alternate row colour is a Theme Studio variable.
 *
 * @hidden
 */
export const TABLE_STYLE_PATCHES: { dashedBorders: { [key: string]: string }; alternateRows: { [key: string]: string } } = {
    dashedBorders: { borderStyle: 'dashed' },
    alternateRows: { backgroundColor: 'var(--content-table-cell-background-color)' }
};

/**
 * Built-in table style names.
 *
 * @hidden
 */
export type TableStyleName = 'dashedBorders' | 'alternateRows';

/**
 * Whether each built-in style is applied to the whole table.
 *
 * @hidden
 */
export interface TableStyleState {
    dashedBorders: boolean;
    alternateRows: boolean;
}

interface StyleNode {
    type: { name: string };
    attrs: { [key: string]: unknown };
    childCount: number;
    nodeSize: number;
    child(index: number): StyleNode;
}

interface StyleChain {
    setSelection(payload: { from: number; to: number }): StyleChain;
    setCellAttributes(attributes: { [key: string]: unknown }): StyleChain;
    run(): unknown;
}

/**
 * The slice of the headless editor the table styles use.
 *
 * @hidden
 */
export interface TableStyleEditor {
    integration: { getState(): { doc: StyleNode; selection: { from: number; to: number } } };
    chain(): StyleChain;
}

interface TableCell {
    pos: number;
    row: number;
    attrs: { [key: string]: unknown };
}

/**
 * A table of the document with its cells.
 *
 * @hidden
 */
export interface StyledTable {
    pos: number;
    size: number;
    cells: TableCell[];
}

/**
 * Collects every table of the document with its cells, in document order.
 *
 * @param {TableStyleEditor} editor - The headless editor.
 * @returns {StyledTable[]} The tables.
 */
function readTables(editor: TableStyleEditor): StyledTable[] {
    const tables: StyledTable[] = [];
    const visit: (node: StyleNode, pos: number, isRoot: boolean) => void = (node: StyleNode, pos: number, isRoot: boolean): void => {
        if (node.type.name === 'table') {
            const cells: TableCell[] = [];
            let rowPos: number = pos + 1;
            for (let r: number = 0; r < node.childCount; r++) {
                const row: StyleNode = node.child(r);
                let cellPos: number = rowPos + 1;
                for (let c: number = 0; c < row.childCount; c++) {
                    const cell: StyleNode = row.child(c);
                    cells.push({ pos: cellPos, row: r, attrs: cell.attrs });
                    cellPos += cell.nodeSize;
                }
                rowPos += row.nodeSize;
            }
            tables.push({ pos, size: node.nodeSize, cells });
            return;
        }
        let childPos: number = isRoot ? 0 : pos + 1;
        for (let i: number = 0; i < node.childCount; i++) {
            visit(node.child(i), childPos, false);
            childPos += node.child(i).nodeSize;
        }
    };
    visit(editor.integration.getState().doc, 0, true);
    return tables;
}

/**
 * Reads the cells of the table that holds the selection.
 *
 * @param {TableStyleEditor} editor - The headless editor.
 * @returns {TableCell[]} Cells in document order, empty outside a table.
 */
function readTableCells(editor: TableStyleEditor): TableCell[] {
    const target: number = editor.integration.getState().selection.from;
    const table: StyledTable | undefined = readTables(editor).filter(
        (t: StyledTable): boolean => target >= t.pos && target < t.pos + t.size)[0];
    return table ? table.cells : [];
}

/**
 * Alternate rows are the even rows when counted from one (rows 2, 4, ...).
 *
 * @param {TableCell} cell - The cell.
 * @returns {boolean} `true` for a cell of an alternate row.
 */
function isAlternate(cell: TableCell): boolean {
    return cell.row % 2 === 1;
}

/**
 * Reads whether each style is applied to the whole table that holds the selection.
 *
 * @param {TableStyleEditor} editor - The headless editor.
 * @returns {TableStyleState} The state; partially styled tables are not active.
 * @hidden
 */
export function readTableStyleState(editor: TableStyleEditor): TableStyleState {
    return styleStateOf(readTableCells(editor));
}

/**
 * Reads the style state of one table's cells.
 *
 * @param {TableCell[]} cells - The cells of the table.
 * @returns {TableStyleState} The state.
 * @hidden
 */
export function styleStateOf(cells: TableCell[]): TableStyleState {
    const dashed: string = TABLE_STYLE_PATCHES.dashedBorders.borderStyle;
    const alternate: string = TABLE_STYLE_PATCHES.alternateRows.backgroundColor;
    const alternateCells: TableCell[] = cells.filter(isAlternate);
    return {
        dashedBorders: cells.length > 0 && cells.every((cell: TableCell): boolean => cell.attrs.borderStyle === dashed),
        alternateRows: alternateCells.length > 0 && cells.every((cell: TableCell): boolean =>
            (cell.attrs.backgroundColor === alternate) === isAlternate(cell))
    };
}

/**
 * Writes the desired attribute value of every cell of the table in one chain, then restores the selection.
 *
 * @param {TableStyleEditor} editor - The headless editor.
 * @param {TableCell[]} cells - The table cells.
 * @param {Function} valueOf - Returns the attribute patch for a cell, or `null` to leave it untouched.
 * @returns {void}
 */
function writeCells(
    editor: TableStyleEditor,
    cells: TableCell[],
    valueOf: (cell: TableCell) => { [key: string]: unknown } | null
): void {
    const selection: { from: number; to: number } = editor.integration.getState().selection;
    let chain: StyleChain = editor.chain();
    let changed: boolean = false;
    for (let i: number = 0; i < cells.length; i++) {
        const patch: { [key: string]: unknown } | null = valueOf(cells[i as number]);
        if (patch) {
            // pos + 2 is the start of the cell's first paragraph.
            chain = chain.setSelection({ from: cells[i as number].pos + 2, to: cells[i as number].pos + 2 }).setCellAttributes(patch);
            changed = true;
        }
    }
    if (changed) {
        chain.setSelection({ from: selection.from, to: selection.to }).run();
    }
}

/**
 * Applies a style to the whole table, or removes it when the whole table already has it.
 *
 * @param {TableStyleEditor} editor - The headless editor.
 * @param {TableStyleName} style - The style to toggle.
 * @returns {void}
 * @hidden
 */
export function toggleTableStyle(editor: TableStyleEditor, style: TableStyleName): void {
    const remove: boolean = readTableStyleState(editor)[style as 'dashedBorders'];
    applyTableStyle(editor, style, remove);
}

/**
 * Writes or clears a style on the whole table.
 *
 * @param {TableStyleEditor} editor - The headless editor.
 * @param {TableStyleName} style - The style.
 * @param {boolean} remove - Clears the style when `true`.
 * @param {TableCell[]} [tableCells] - The cells to write; defaults to the table that holds the selection.
 * @returns {void}
 * @hidden
 */
export function applyTableStyle(editor: TableStyleEditor, style: TableStyleName, remove: boolean, tableCells?: TableCell[]): void {
    const cells: TableCell[] = tableCells || readTableCells(editor);
    if (style === 'dashedBorders') {
        const value: string | null = remove ? null : TABLE_STYLE_PATCHES.dashedBorders.borderStyle;
        writeCells(editor, cells, (cell: TableCell): { [key: string]: unknown } | null =>
            cell.attrs.borderStyle === value ? null : { borderStyle: value });
        return;
    }
    const color: string = TABLE_STYLE_PATCHES.alternateRows.backgroundColor;
    writeCells(editor, cells, (cell: TableCell): { [key: string]: unknown } | null => {
        // Only the table style colour is cleared; a colour the user picked is kept.
        const current: unknown = cell.attrs.backgroundColor;
        if (remove || !isAlternate(cell)) {
            return current === color ? { backgroundColor: null } : null;
        }
        return current === color ? null : { backgroundColor: color };
    });
}

/**
 * Remembers which styles each table had, so a table that gains cells keeps its styles however the cells were added
 * (quick toolbar action or the inline `+` controls).
 *
 * @hidden
 */
export class TableStyleKeeper {
    private known: { state: TableStyleState; cellCount: number }[] = [];
    private busy: boolean = false;

    private editor: TableStyleEditor;

    constructor(editor: TableStyleEditor) {
        this.editor = editor;
        this.known = this.snapshot();
    }

    private snapshot(): { state: TableStyleState; cellCount: number }[] {
        return readTables(this.editor).map((t: StyledTable): { state: TableStyleState; cellCount: number } =>
            ({ state: styleStateOf(t.cells), cellCount: t.cells.length }));
    }

    /**
     * Re-applies the styles of every table that gained cells while it was fully styled, then remembers the new state.
     *
     * @returns {void}
     * @hidden
     */
    public onDocumentChanged(): void {
        if (this.busy) {
            return;
        }
        const tables: StyledTable[] = readTables(this.editor);
        const sameTables: boolean = tables.length === this.known.length;
        this.busy = true;
        try {
            // Last table first so earlier positions stay valid.
            for (let i: number = tables.length - 1; sameTables && i >= 0; i--) {
                const before: { state: TableStyleState; cellCount: number } = this.known[i as number];
                const table: StyledTable = readTables(this.editor)[i as number];
                if (table.cells.length <= before.cellCount) {
                    continue;
                }
                if (before.state.dashedBorders) {
                    applyTableStyle(this.editor, 'dashedBorders', false, table.cells);
                }
                if (before.state.alternateRows) {
                    applyTableStyle(this.editor, 'alternateRows', false, readTables(this.editor)[i as number].cells);
                }
            }
        } finally {
            this.busy = false;
        }
        this.known = this.snapshot();
    }
}
