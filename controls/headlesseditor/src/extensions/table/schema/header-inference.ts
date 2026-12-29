/**
 * header-inference.ts — derive Header Row / Header Column classification from
 * the header cells of a table that carries no classification metadata.
 *
 * The single place this rule lives. It works on a logical grid (one slot per
 * row/column position, spans already expanded) so HTML import and documents
 * that only have `tableHeader` cells use the same answer. PM-free.
 */

/** One logical grid slot: `true` header cell, `false` body cell, `null` no cell.
 * @hidden
 */
export type HeaderSlot = boolean | null;

/** Logical grid: one array of slots per row.
 * @hidden
 */
export type HeaderGrid = HeaderSlot[][];

/** Header classification of a table, as stored in `tableRow.isHeader` / `table.headerColumns`.
 * @hidden
 */
export interface HeaderClassification {
    /** `isHeader` per logical row. */
    rows: boolean[];
    /** Logical column indexes classified as Header Columns, ascending. */
    columns: number[];
}

/**
 * Infers the classification from a logical grid of header / body slots.
 *
 * A row is a Header Row when every cell it holds is a header cell. A column is
 * a Header Column when every cell it holds in the rows that are not Header Rows
 * is a header cell — so a header row alone never turns every column into a
 * Header Column, and a Header Row's own cells never decide a column. A merged
 * header cell counts in every row and column it covers. Columns are only
 * inferred when at least two body rows back them: in a table with a single
 * body row every cell is trivially "a whole column", which says nothing about
 * intent. Header cells that no complete row or column explains cannot be
 * represented and are not classified.
 *
 * @param {HeaderGrid} grid - Logical grid, one array per row.
 * @returns {HeaderClassification} The inferred classification.
 * @hidden
 */
export function inferHeaderClassification(grid: HeaderGrid): HeaderClassification {
    const rows: boolean[] = grid.map((row: HeaderSlot[]): boolean =>
        row.some((s: HeaderSlot): boolean => s === true) && !row.some((s: HeaderSlot): boolean => s === false));
    const width: number = grid.reduce((w: number, row: HeaderSlot[]): number => Math.max(w, row.length), 0);
    const columns: number[] = [];
    const bodyRows: number = rows.filter((isHeader: boolean): boolean => !isHeader).length;
    for (let c: number = 0; c < width && bodyRows >= 2; c++) {
        let header: boolean = false;
        let body: boolean = false;
        for (let r: number = 0; r < grid.length; r++) {
            if (rows[r as number]) { continue; }
            const slot: HeaderSlot = grid[r as number][c as number] === undefined ? null : grid[r as number][c as number];
            if (slot === true) { header = true; }
            if (slot === false) { body = true; }
        }
        if (header && !body) { columns.push(c); }
    }
    return { rows, columns };
}
