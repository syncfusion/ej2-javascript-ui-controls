/**
 * Merge-aware structural edits for a DrawingML table (`a:tbl`): insert / remove a row or a column.
 *
 * @remarks
 * Works on the live DOM only. Merge state follows `CT_TableCell` `gridSpan` / `rowSpan` (origin cell) and
 * `hMerge` / `vMerge` (covered cells). Rules (documented in `docs/ooxml-mapping/tables-structure.md`):
 * - Insert strictly inside a merged region extends the region by one; insert at its edge leaves it unchanged.
 * - Removing a line shrinks every region crossing it; a region whose only line is removed disappears; when the
 *   removed line holds the origin of a larger region, the origin cell (text and properties) moves to the next line.
 * Citation: Transitional `dml-main.xsd` `CT_TableCell`, `CT_TableRow`, `CT_TableGrid`.
 *
 * @packageDocumentation
 */
import { DML_NS } from '../../core/shapes/constants';
import { asMutable, findChild, getAttr } from '../../core/shapes/dom-utils';
import { cloneElement } from '../../core/text/text-range-write-utils';
import { arrayAt } from '../../core/util/es5-compat';
import { OoxmlAttribute, OoxmlElement, OoxmlText } from '../../core/xml/dom';
import { buildEmptyTableCell } from './create-table-seed';
import { partNameOptions, TablesError } from './errors';

/** Axis of a structural edit. */
export type TableAxis = 'row' | 'column';

interface MergeRect {
    readonly tc: OoxmlElement;
    row: number;
    col: number;
    rowSpan: number;
    colSpan: number;
}

/**
 * @param {OoxmlElement} parent - Parent element.
 * @param {string} name - Child local name.
 * @returns {OoxmlElement[]} Direct DrawingML children with that name.
 */
function kids(parent: OoxmlElement, name: string): OoxmlElement[] {
    const out: OoxmlElement[] = [];
    for (let i: number = 0; i < parent.children.length; i += 1) {
        const child: OoxmlElement | OoxmlText = arrayAt(parent.children, i);
        if (child.kind === 'element' && child.namespaceUri === DML_NS && child.localName === name) {
            out.push(child);
        }
    }
    return out;
}

/**
 * @param {OoxmlElement} tbl - Table.
 * @returns {OoxmlElement[][]} Cells per row.
 */
function readGrid(tbl: OoxmlElement): OoxmlElement[][] {
    return kids(tbl, 'tr').map((tr: OoxmlElement): OoxmlElement[] => kids(tr, 'tc'));
}

/**
 * @param {OoxmlElement} el - Element.
 * @param {string} name - Attribute.
 * @returns {number} Span >= 1.
 */
function span(el: OoxmlElement, name: string): number {
    const raw: string | undefined = getAttr(el, '', name);
    const n: number = raw !== undefined && /^\d+$/u.test(raw) ? Number(raw) : 1;
    return n >= 1 ? n : 1;
}

/**
 * @param {OoxmlElement} el - Element.
 * @param {string[]} names - Attributes to drop.
 * @returns {void} Nothing.
 */
function dropAttrs(el: OoxmlElement, names: string[]): void {
    asMutable(el).attributes = el.attributes.filter((a: OoxmlAttribute): boolean => !(a.namespaceUri === '' && names.indexOf(a.localName) >= 0));
}

/**
 * @param {OoxmlElement} el - Element.
 * @param {string} name - Attribute.
 * @param {string} value - Value.
 * @returns {void} Nothing.
 */
function putAttr(el: OoxmlElement, name: string, value: string): void {
    const rest: OoxmlAttribute[] = el.attributes.filter((a: OoxmlAttribute): boolean => !(a.namespaceUri === '' && a.localName === name));
    rest.push({ namespaceUri: '', localName: name, value });
    asMutable(el).attributes = rest;
}

/**
 * @param {OoxmlElement[][]} grid - Cells.
 * @param {string | undefined} partName - Diagnostics.
 * @returns {MergeRect[]} Authored merge regions (spans greater than one), validated to lie inside the grid.
 */
function readRects(grid: OoxmlElement[][], partName: string | undefined): MergeRect[] {
    const rects: MergeRect[] = [];
    for (let r: number = 0; r < grid.length; r += 1) {
        const row: OoxmlElement[] = arrayAt(grid, r);
        for (let c: number = 0; c < row.length; c += 1) {
            const tc: OoxmlElement = arrayAt(row, c);
            const rs: number = span(tc, 'rowSpan');
            const cs: number = span(tc, 'gridSpan');
            if (rs > 1 || cs > 1) {
                if (r + rs > grid.length || c + cs > row.length) {
                    throw new TablesError(`Cannot edit table structure: merged cell (${String(r)}, ${String(c)}) extends outside the grid`,
                                          partNameOptions(partName));
                }
                rects.push({ tc, row: r, col: c, rowSpan: rs, colSpan: cs });
            }
        }
    }
    return rects;
}

/**
 * Clears merge attributes on every cell of the old regions, then writes the new regions on the new grid.
 *
 * @param {OoxmlElement[][]} grid - New grid.
 * @param {Set<OoxmlElement>} reset - Every cell (origin and covered) of the old regions; their merge attributes are reset.
 * @param {MergeRect[]} newRects - Regions after the edit (`row`/`col` are positions in the new grid).
 * @returns {void} Nothing.
 */
function applyRects(grid: OoxmlElement[][], reset: Set<OoxmlElement>, newRects: MergeRect[]): void {
    const names: string[] = ['gridSpan', 'rowSpan', 'hMerge', 'vMerge'];
    for (let r: number = 0; r < grid.length; r += 1) {
        const row: OoxmlElement[] = arrayAt(grid, r);
        for (let c: number = 0; c < row.length; c += 1) {
            const tc: OoxmlElement = arrayAt(row, c);
            if (reset.has(tc)) {
                dropAttrs(tc, names);
            }
        }
    }
    for (let i: number = 0; i < newRects.length; i += 1) {
        const rect: MergeRect = arrayAt(newRects, i);
        for (let dr: number = 0; dr < rect.rowSpan; dr += 1) {
            for (let dc: number = 0; dc < rect.colSpan; dc += 1) {
                const cell: OoxmlElement = arrayAt(arrayAt(grid, rect.row + dr), rect.col + dc);
                if (dr === 0 && dc === 0) {
                    if (rect.rowSpan > 1) {
                        putAttr(cell, 'rowSpan', String(rect.rowSpan));
                    }
                    if (rect.colSpan > 1) {
                        putAttr(cell, 'gridSpan', String(rect.colSpan));
                    }
                    continue;
                }
                dropAttrs(cell, ['hMerge', 'vMerge']);
                if (dc > 0) {
                    putAttr(cell, 'hMerge', '1');
                }
                if (dr > 0) {
                    putAttr(cell, 'vMerge', '1');
                }
            }
        }
    }
}

/**
 * @param {OoxmlElement} body - Seed `a:txBody` from the empty-cell builder.
 * @param {number} index - Child index.
 * @returns {OoxmlElement} The seeded child element.
 */
function seedPart(body: OoxmlElement, index: number): OoxmlElement {
    const child: OoxmlElement | OoxmlText = arrayAt(body.children, index);
    if (child.kind !== 'element') {
        throw new TablesError('Empty table cell seed is malformed');
    }
    return child;
}

/**
 * @param {OoxmlElement[][]} grid - Grid before the edit.
 * @param {MergeRect[]} rects - Regions before the edit.
 * @returns {Set<OoxmlElement>} All cells inside the regions.
 */
function footprint(grid: OoxmlElement[][], rects: MergeRect[]): Set<OoxmlElement> {
    const out: Set<OoxmlElement> = new Set<OoxmlElement>();
    for (let i: number = 0; i < rects.length; i += 1) {
        const r: MergeRect = arrayAt(rects, i);
        for (let dr: number = 0; dr < r.rowSpan; dr += 1) {
            for (let dc: number = 0; dc < r.colSpan; dc += 1) {
                out.add(arrayAt(arrayAt(grid, r.row + dr), r.col + dc));
            }
        }
    }
    return out;
}

/**
 * Builds an empty cell that carries the format (not the text) of `template`: `a:tcPr`, `a:bodyPr`, `a:lstStyle`,
 * the first paragraph's `a:pPr`, and character properties as `a:endParaRPr`.
 *
 * @internal
 * @param {OoxmlElement | undefined} template - Neighbouring `a:tc`, or undefined for a plain empty cell.
 * @returns {OoxmlElement} New `a:tc` without merge attributes.
 */
export function buildFormattedEmptyCell(template: OoxmlElement | undefined): OoxmlElement {
    const cell: OoxmlElement = buildEmptyTableCell();
    if (template === undefined) {
        return cell;
    }
    const newBody: OoxmlElement = findChild(cell, DML_NS, 'txBody');
    const srcBody: OoxmlElement | undefined = findChild(template, DML_NS, 'txBody');
    if (srcBody !== undefined && newBody !== undefined) {
        const bodyPr: OoxmlElement | undefined = findChild(srcBody, DML_NS, 'bodyPr');
        const lstStyle: OoxmlElement | undefined = findChild(srcBody, DML_NS, 'lstStyle');
        const srcP: OoxmlElement | undefined = findChild(srcBody, DML_NS, 'p');
        const pChildren: OoxmlElement[] = [];
        if (srcP !== undefined) {
            const pPr: OoxmlElement | undefined = findChild(srcP, DML_NS, 'pPr');
            if (pPr !== undefined) {
                pChildren.push(cloneElement(pPr));
            }
            let charProps: OoxmlElement | undefined = findChild(srcP, DML_NS, 'endParaRPr');
            if (charProps === undefined) {
                const run: OoxmlElement | undefined = findChild(srcP, DML_NS, 'r');
                charProps = run === undefined ? undefined : findChild(run, DML_NS, 'rPr');
            }
            if (charProps !== undefined) {
                const copy: OoxmlElement = cloneElement(charProps);
                pChildren.push({
                    ...copy,
                    localName: 'endParaRPr',
                    children: copy.children.filter((child: OoxmlElement | OoxmlText): boolean => !(child.kind === 'element' &&
                        (child.localName === 'hlinkClick' || child.localName === 'hlinkMouseOver')))
                });
            }
        }
        const children: OoxmlElement[] = [
            bodyPr === undefined ? seedPart(newBody, 0) : cloneElement(bodyPr),
            lstStyle === undefined ? seedPart(newBody, 1) : cloneElement(lstStyle),
            { ...seedPart(newBody, 2), children: pChildren }
        ];
        asMutable(newBody).children = children;
    }
    const tcPr: OoxmlElement | undefined = findChild(template, DML_NS, 'tcPr');
    if (tcPr !== undefined) {
        asMutable(cell).children = [...cell.children, cloneElement(tcPr)];
    }
    return cell;
}

/**
 * Inserts `newTr` as row `index`; merged regions crossing the boundary grow by one row.
 *
 * @internal
 * @param {OoxmlElement} tbl - Table.
 * @param {number} index - Insert position `0..rowCount`.
 * @param {OoxmlElement} newTr - Row with one merge-free cell per column.
 * @param {string | undefined} partName - Diagnostics.
 * @returns {void} Nothing.
 */
export function insertRowStructure(tbl: OoxmlElement, index: number, newTr: OoxmlElement, partName: string | undefined): void {
    const oldGrid: OoxmlElement[][] = readGrid(tbl);
    const oldRects: MergeRect[] = readRects(oldGrid, partName);
    const reset: Set<OoxmlElement> = footprint(oldGrid, oldRects);
    const trs: OoxmlElement[] = kids(tbl, 'tr');
    const mutable: { children: Array<OoxmlElement | OoxmlText> } = asMutable(tbl);
    const at: number = index >= trs.length ? -1 : mutable.children.indexOf(arrayAt(trs, index));
    if (at < 0) {
        mutable.children.push(newTr);
    }
    else {
        mutable.children.splice(at, 0, newTr);
    }
    const grid: OoxmlElement[][] = readGrid(tbl);
    const next: MergeRect[] = oldRects.map((r: MergeRect): MergeRect => {
        const grows: boolean = r.row < index && index < r.row + r.rowSpan;
        return { tc: r.tc, row: r.row >= index ? r.row + 1 : r.row, col: r.col,
            rowSpan: grows ? r.rowSpan + 1 : r.rowSpan, colSpan: r.colSpan };
    });
    applyRects(grid, reset, next);
}

/**
 * Inserts one cell per row at column `index` (`cells[r]`) plus the caller-inserted grid column; regions crossing the
 * boundary grow by one column. The `a:gridCol` must be inserted by the caller.
 *
 * @internal
 * @param {OoxmlElement} tbl - Table.
 * @param {number} index - Insert position `0..columnCount`.
 * @param {OoxmlElement[]} cells - New merge-free cells, one per row.
 * @param {string | undefined} partName - Diagnostics.
 * @returns {void} Nothing.
 */
export function insertColumnCells(tbl: OoxmlElement, index: number, cells: OoxmlElement[], partName: string | undefined): void {
    const oldGrid: OoxmlElement[][] = readGrid(tbl);
    const oldRects: MergeRect[] = readRects(oldGrid, partName);
    const reset: Set<OoxmlElement> = footprint(oldGrid, oldRects);
    const trs: OoxmlElement[] = kids(tbl, 'tr');
    for (let r: number = 0; r < trs.length; r += 1) {
        const tr: OoxmlElement = arrayAt(trs, r);
        const tcs: OoxmlElement[] = kids(tr, 'tc');
        const mutable: { children: Array<OoxmlElement | OoxmlText> } = asMutable(tr);
        const at: number = index >= tcs.length ? -1 : mutable.children.indexOf(arrayAt(tcs, index));
        if (at < 0) {
            mutable.children.push(arrayAt(cells, r));
        }
        else {
            mutable.children.splice(at, 0, arrayAt(cells, r));
        }
    }
    const grid: OoxmlElement[][] = readGrid(tbl);
    const next: MergeRect[] = oldRects.map((r: MergeRect): MergeRect => {
        const grows: boolean = r.col < index && index < r.col + r.colSpan;
        return { tc: r.tc, row: r.row, col: r.col >= index ? r.col + 1 : r.col,
            rowSpan: r.rowSpan, colSpan: grows ? r.colSpan + 1 : r.colSpan };
    });
    applyRects(grid, reset, next);
}

/**
 * Removes row `index`; see module remarks for merge handling.
 *
 * @internal
 * @param {OoxmlElement} tbl - Table.
 * @param {number} index - Row index.
 * @param {string | undefined} partName - Diagnostics.
 * @returns {void} Nothing.
 */
export function removeRowStructure(tbl: OoxmlElement, index: number, partName: string | undefined): void {
    removeLine(tbl, 'row', index, partName);
}

/**
 * Removes column `index` (cell in every row); the caller removes the `a:gridCol`.
 *
 * @internal
 * @param {OoxmlElement} tbl - Table.
 * @param {number} index - Column index.
 * @param {string | undefined} partName - Diagnostics.
 * @returns {void} Nothing.
 */
export function removeColumnCells(tbl: OoxmlElement, index: number, partName: string | undefined): void {
    removeLine(tbl, 'column', index, partName);
}

/**
 * @param {OoxmlElement} tbl - Table.
 * @param {TableAxis} axis - Row or column.
 * @param {number} k - Line index.
 * @param {string | undefined} partName - Diagnostics.
 * @returns {void} Nothing.
 */
function removeLine(tbl: OoxmlElement, axis: TableAxis, k: number, partName: string | undefined): void {
    const oldGrid: OoxmlElement[][] = readGrid(tbl);
    const oldRects: MergeRect[] = readRects(oldGrid, partName);
    const reset: Set<OoxmlElement> = footprint(oldGrid, oldRects);
    const isRow: boolean = axis === 'row';
    const next: MergeRect[] = [];
    for (let i: number = 0; i < oldRects.length; i += 1) {
        const r: MergeRect = arrayAt(oldRects, i);
        const start: number = isRow ? r.row : r.col;
        const length: number = isRow ? r.rowSpan : r.colSpan;
        if (k < start) {
            next.push({ tc: r.tc, row: isRow ? r.row - 1 : r.row, col: isRow ? r.col : r.col - 1, rowSpan: r.rowSpan, colSpan: r.colSpan });
        }
        else if (k >= start + length) {
            next.push({ tc: r.tc, row: r.row, col: r.col, rowSpan: r.rowSpan, colSpan: r.colSpan });
        }
        else if (length > 1) {
            if (k === start) {
                // Origin leaves with the line: hand the origin cell to the next line so text and properties survive.
                const row: OoxmlElement[] = arrayAt(oldGrid, isRow ? k + 1 : r.row);
                const target: OoxmlElement = arrayAt(row, isRow ? r.col : k + 1);
                const parent: { children: Array<OoxmlElement | OoxmlText> } = asMutable(isRow ? arrayAt(kids(tbl, 'tr'), k + 1) :
                    arrayAt(kids(tbl, 'tr'), r.row));
                parent.children[parent.children.indexOf(target)] = r.tc;
            }
            next.push({ tc: r.tc, row: isRow ? k : r.row, col: isRow ? r.col : k,
                rowSpan: isRow ? r.rowSpan - 1 : r.rowSpan, colSpan: isRow ? r.colSpan : r.colSpan - 1 });
        }
        // length === 1 and k === start: the whole region is removed with its line.
    }
    const trs: OoxmlElement[] = kids(tbl, 'tr');
    if (isRow) {
        const tr: OoxmlElement = arrayAt(trs, k);
        const mutable: { children: Array<OoxmlElement | OoxmlText> } = asMutable(tbl);
        mutable.children = mutable.children.filter((child: OoxmlElement | OoxmlText): boolean => child !== tr);
    }
    else {
        for (let r: number = 0; r < trs.length; r += 1) {
            const tr: OoxmlElement = arrayAt(trs, r);
            const tc: OoxmlElement = arrayAt(kids(tr, 'tc'), k);
            const mutable: { children: Array<OoxmlElement | OoxmlText> } = asMutable(tr);
            // Remove only the first occurrence: a moved origin cell may also sit one position later in this row.
            mutable.children.splice(mutable.children.indexOf(tc), 1);
        }
    }
    const grid: OoxmlElement[][] = readGrid(tbl);
    // Positions of moved origins must be located in the new grid (the origin cell may now sit one line later).
    const located: MergeRect[] = next.map((rect: MergeRect): MergeRect => {
        for (let r: number = 0; r < grid.length; r += 1) {
            const c: number = arrayAt(grid, r).indexOf(rect.tc);
            if (c >= 0) {
                return { tc: rect.tc, row: r, col: c, rowSpan: rect.rowSpan, colSpan: rect.colSpan };
            }
        }
        return rect;
    });
    applyRects(grid, reset, located);
}
