/**
 * table-header-helper.ts — Header Row / Header Column classification.
 *
 * Two independent classifications are the source of truth:
 *   - `tableRow.isHeader`    marks Header Rows;
 *   - `table.headerColumns`  lists Header Columns (logical indexes, `null` when none).
 *
 * A physical cell is a `tableHeader` when any logical row or column it covers
 * is classified as Header, otherwise a `tableCell`. Every helper here writes
 * to the caller's transaction, so metadata and cell types always change in
 * the same transaction.
 */
import { inferHeaderClassification, HeaderSlot } from '../schema/header-inference';
import { PMEditorState, PMTransaction, PMNode, PMNodeType, PMTableMap } from '../../../pm/pm-guard';

/** Which row or column a header toggle applies to.
 *
 * @hidden
 */
export type HeaderTarget = 'first' | 'current';

/** Half-open logical rectangle (same shape as a TableMap rectangle).
 *
 * @hidden
 */
export interface HeaderRegion {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

/** Table geometry a header toggle starts from.
 *
 * @hidden
 */
export interface HeaderToggleBase {
    table: PMNode;
    tableStart: number;
    map: PMTableMap;
    rect: HeaderRegion;
}

/**
 * Reads the Header Columns of a table as a set.
 *
 * @param {PMNode} table - The table node.
 * @returns {Set<number>} The classified column indexes.
 */
function headerColumnSet(table: PMNode): Set<number> {
    const columns: number[] | null = table.attrs.headerColumns as number[] | null;
    return new Set<number>(columns || []);
}

/** Header rows (per logical row) and Header Columns of a table. */
interface HeaderLines {
    rows: boolean[];
    columns: Set<number>;
}

/**
 * The classification a table is judged by: its metadata, or — for a table that
 * has none, such as a document written before the metadata existed — the
 * classification inferred from its header cells, so those cells are not lost.
 *
 * @param {PMNode} table - The table node.
 * @param {PMTableMap} map - The table's map.
 * @returns {HeaderLines} Header rows and columns.
 * @hidden
 */
export function readClassification(table: PMNode, map: PMTableMap): HeaderLines {
    if (hasHeaderMetadata(table)) {
        const rows: boolean[] = [];
        for (let r: number = 0; r < table.childCount; r++) { rows.push(table.child(r).attrs.isHeader === true); }
        return { rows, columns: headerColumnSet(table) };
    }
    const grid: HeaderSlot[][] = [];
    for (let r: number = 0; r < map.height; r++) {
        const row: HeaderSlot[] = [];
        for (let c: number = 0; c < map.width; c++) {
            const cell: PMNode | null = table.nodeAt(map.map[r * map.width + c]);
            row.push(cell ? cell.type.name === 'tableHeader' : null);
        }
        grid.push(row);
    }
    const inferred: ReturnType<typeof inferHeaderClassification> = inferHeaderClassification(grid);
    return { rows: inferred.rows, columns: new Set<number>(inferred.columns) };
}

/**
 * Whether a table carries any Header classification.
 *
 * @param {PMNode} table - The table node.
 * @returns {boolean} `true` when a row or a column is classified as Header.
 * @hidden
 */
export function hasHeaderMetadata(table: PMNode): boolean {
    if (headerColumnSet(table).size > 0) { return true; }
    for (let r: number = 0; r < table.childCount; r++) {
        if (table.child(r).attrs.isHeader === true) { return true; }
    }
    return false;
}

/**
 * Converts a column set to the stored form: sorted indexes, `null` when empty.
 *
 * @param {Set<number>} columns - The classified columns.
 * @returns {number[] | null} The attribute value.
 */
function toColumnAttr(columns: Set<number>): number[] | null {
    return columns.size === 0 ? null : Array.from(columns).sort((a: number, b: number): number => a - b);
}

/**
 * Rewrites a table's `headerColumns` through `update`. A `null` attribute
 * stays `null` and an emptied list becomes `null`.
 *
 * @param {PMTransaction} tr - Transaction holding the structural change.
 * @param {number} tablePos - Position of the table before the change.
 * @param {Function} update - Maps the current column indexes to the new ones.
 * @returns {void}
 * @hidden
 */
export function updateHeaderColumns(tr: PMTransaction, tablePos: number, update: (columns: number[]) => number[]): void {
    const pos: number = tr.mapping.map(tablePos, 1);
    const table: PMNode | null = tr.doc.nodeAt(pos);
    const current: number[] | null = table ? table.attrs.headerColumns as number[] | null : null;
    if (!table || !current) { return; }
    const next: number[] | null = toColumnAttr(new Set<number>(update(current)));
    if (JSON.stringify(next) !== JSON.stringify(current)) {
        tr.setNodeMarkup(pos, null, { ...table.attrs, headerColumns: next });
    }
}

/**
 * Makes every cell the type its logical rows and columns call for. Cell
 * attributes and content are untouched. The whole table is visited because a
 * merged cell can be affected by a row or column that it only partly covers.
 *
 * @param {PMTransaction} tr - Transaction to write to.
 * @param {number} tablePos - Position of the table in the transaction's current document.
 * @returns {void}
 * @hidden
 */
export function syncHeaderCellTypes(tr: PMTransaction, tablePos: number): void {
    const table: PMNode | null = tr.doc.nodeAt(tablePos);
    const headerType: PMNodeType | undefined = tr.doc.type.schema.nodes['tableHeader'];
    const cellType: PMNodeType | undefined = tr.doc.type.schema.nodes['tableCell'];
    if (!table || table.type.name !== 'table' || !headerType || !cellType) { return; }
    const map: PMTableMap = PMTableMap.get(table);
    const columns: Set<number> = headerColumnSet(table);
    const rows: boolean[] = [];
    for (let r: number = 0; r < table.childCount; r++) { rows.push(table.child(r).attrs.isHeader === true); }

    const positions: number[] = map.cellsInRect({ left: 0, right: map.width, top: 0, bottom: map.height });
    for (let i: number = 0; i < positions.length; i++) {
        const cell: PMNode | null = table.nodeAt(positions[i as number]);
        if (!cell) { continue; }
        const span: HeaderRegion = map.findCell(positions[i as number]);
        let header: boolean = false;
        for (let r: number = span.top; r < span.bottom && !header; r++) { header = rows[r as number]; }
        for (let c: number = span.left; c < span.right && !header; c++) { header = columns.has(c); }
        const wanted: PMNodeType = header ? headerType : cellType;
        if (cell.type !== wanted) {
            tr.setNodeMarkup(tablePos + 1 + positions[i as number], wanted, cell.attrs);
        }
    }
}

/**
 * Re-types the cells of a table after a structural change so physical cell
 * types follow the metadata. A table that never carried Header metadata is
 * left exactly as the structural operation produced it.
 *
 * @param {PMTransaction} tr - Transaction that already holds the structural change.
 * @param {number} tablePos - Position before the table (unchanged by edits inside it).
 * @param {PMNode} before - The table node before the change.
 * @returns {void}
 * @hidden
 */
export function finalizeHeaders(tr: PMTransaction, tablePos: number, before: PMNode): void {
    const pos: number = tr.mapping.map(tablePos, -1);
    const after: PMNode | null = tr.doc.nodeAt(pos);
    if (after && (hasHeaderMetadata(before) || hasHeaderMetadata(after))) {
        syncHeaderCellTypes(tr, pos);
    }
}

/**
 * Toggles the Header classification of one logical row or column (or, for
 * the current target, of every row or column the selection covers) and
 * re-types the affected cells, in a single transaction. The opposite axis is
 * never modified.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {Function} [dispatch] - Optional dispatch function.
 * @param {HeaderToggleBase} base - Table geometry and selection rectangle.
 * @param {'row' | 'column'} axis - The axis being toggled.
 * @param {HeaderTarget} target - The first logical line or the selection's lines.
 * @returns {boolean} `true` when the toggle applies.
 * @hidden
 */
export function toggleHeaderAxis(
    state: PMEditorState,
    dispatch: ((tr: PMTransaction) => void) | undefined,
    base: HeaderToggleBase,
    axis: 'row' | 'column',
    target: HeaderTarget
): boolean {
    if (!dispatch) { return true; }
    const { table, tableStart, rect } = base;
    const isRow: boolean = axis === 'row';
    const from: number = target === 'first' ? 0 : (isRow ? rect.top : rect.left);
    const to: number = target === 'first' ? 1 : (isRow ? rect.bottom : rect.right);
    const tr: PMTransaction = state.tr;
    const current: HeaderLines = readClassification(table, base.map);
    const rows: boolean[] = current.rows;
    const columns: Set<number> = current.columns;

    // Only the target axis changes; the other axis is written back as it was
    // (inferred from the header cells when the table carried no metadata).
    let all: boolean = true;
    for (let i: number = from; i < to; i++) { all = all && (isRow ? rows[i as number] : columns.has(i)); }
    for (let i: number = from; i < to; i++) {
        if (isRow) { rows[i as number] = !all; } else if (all) { columns.delete(i); } else { columns.add(i); }
    }

    let pos: number = tableStart;
    for (let r: number = 0; r < table.childCount; r++) {
        const row: PMNode = table.child(r);
        if (row.attrs.isHeader !== rows[r as number]) { tr.setNodeMarkup(pos, null, { ...row.attrs, isHeader: rows[r as number] }); }
        pos += row.nodeSize;
    }
    const columnAttr: number[] | null = toColumnAttr(columns);
    if (JSON.stringify(columnAttr) !== JSON.stringify(table.attrs.headerColumns || null)) {
        tr.setNodeMarkup(tableStart - 1, null, { ...table.attrs, headerColumns: columnAttr });
    }

    syncHeaderCellTypes(tr, tableStart - 1);
    dispatch(tr);
    return true;
}
