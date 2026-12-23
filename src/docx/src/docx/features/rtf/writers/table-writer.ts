/* eslint-disable security/detect-object-injection -- integer indexes into arrays this module builds and fixed edge names */
import { Table, TableRow, TableCell } from '../../tables/index';
import {
    TableAlignment, TableBorder, TableBorders, TableCellBorders, TableRowHeightRule, TableShading, TableWidth, writeTableBorders
} from '../../tables/tbl-pr';
import { writeCellBorders, writeCellShading, TableCellTextDirection, TableCellVerticalAlignment } from '../../tables/tc-pr';
import { writeRowShading } from '../../tables/tr-pr';
import { CellMerge, TableHorizontalOrigin, TableVerticalOrigin } from '../../tables/format';
import { wmlAttr, wmlElement } from '../../document/wml';
import { OpenXmlElement } from '../../../core/xml/index';
import {
    _paddingValue, _RtfBorderSet, _RtfCellDef, _RtfMerge, _RtfPadding, _RtfPaddings, _RtfRowDef, _RtfTableBorder, _RtfTableShading
} from '../state/table-state';

/** The default left and right cell padding Word gives a table, in points. */
const DEFAULT_PADDING: number = 5.4;
/** The width of a column of a table no cell width is known for, in twips. */
const DEFAULT_COLUMN: number = 1440;

/**
 * A row that has been read: the DOM row, its definition and the cell definitions in cell order.
 *
 * @private
 */
export interface _RtfRowRecord {
    readonly row: TableRow;
    readonly def: _RtfRowDef;
    readonly defs: _RtfCellDef[];
}

/**
 * A table being built and the rows that have ended. The table is added to the document when it closes.
 *
 * @private
 */
export class _RtfTableModel {
    readonly table: Table;
    readonly records: _RtfRowRecord[] = [];
    /** The row cells are being added to, between `\row` words; undefined when the next one opens a new row. */
    row: TableRow | undefined = undefined;
    /** The cell paragraphs are being added to. */
    cell: TableCell | undefined = undefined;
    /** True once the first row of the new table (which it starts with) has been taken. */
    usedFirst: boolean = false;
    /** The positioning of the last row that ended, to start a new table when it changes. */
    lastPositioning: string | undefined = undefined;

    constructor(table: Table) {
        this.table = table;
    }
}

/**
 * Implementation helper.
 *
 * @param {_RtfTableShading} shading - The shading.
 * @returns {TableShading | undefined} The DOM shading, or undefined when no word set one.
 */
function shadingBag(shading: _RtfTableShading): TableShading | undefined {
    const pattern: string = shading.pattern === undefined ? 'clear' : shading.pattern;
    if (shading.back === undefined && (shading.pattern === undefined || pattern === 'clear')) {
        return undefined;
    }
    return {
        fill: shading.back === undefined ? 'auto' : shading.back,
        color: shading.fore === undefined ? 'auto' : shading.fore,
        pattern: pattern
    };
}

/**
 * Implementation helper.
 *
 * @param {_RtfTableBorder} border - The border.
 * @returns {TableBorder} The DOM border.
 */
function borderBag(border: _RtfTableBorder): TableBorder {
    return {
        ...(border.style !== undefined ? { style: border.style } : {}),
        ...(border.color !== undefined ? { color: border.color } : {}),
        ...(border.width !== undefined ? { size: Math.round(Math.max(0, Math.min(12, border.width)) * 8) } : {}),
        ...(border.shadow === true ? { shadow: true } : {})
    };
}

/**
 * Implementation helper.
 *
 * @param {_RtfBorderSet} set - The borders.
 * @param {string} edge - The edge name.
 * @returns {TableBorder | undefined} The DOM border, or undefined when the edge was not selected.
 */
function edgeOf(set: _RtfBorderSet, edge: string): TableBorder | undefined {
    const border: _RtfTableBorder | undefined = set.read(edge);
    return border === undefined ? undefined : borderBag(border);
}

/**
 * The preferred width a `\...ftsWidth` and `\...wWidth` pair stands for.
 *
 * @param {number | undefined} type - 0 none, 1 auto, 2 percent in 50ths, 3 twips.
 * @param {number | undefined} value - The value in the unit of the type.
 * @returns {TableWidth | undefined} The width, or undefined when none is set.
 */
function widthOf(type: number | undefined, value: number | undefined): TableWidth | undefined {
    if (type === undefined || type === 0) {
        return undefined;
    }
    if (type === 1) {
        return { type: 'auto', value: 0 };
    }
    if (value === undefined) {
        return undefined;
    }
    return type === 2 ? { type: 'pct', value: value / 20 } : { type: 'dxa', value: value / 20 };
}

/**
 * The padding that applies to a side: the explicit one (unless its unit flag is 0), then the gap.
 *
 * @param {_RtfPadding} padding - The side.
 * @param {number | undefined} gap - `\trgaph` in points, or undefined.
 * @returns {number | undefined} The points, or undefined when there is none.
 */
function sidePadding(padding: _RtfPadding, gap: number | undefined): number | undefined {
    const explicit: number | undefined = _paddingValue(padding);
    return explicit !== undefined ? explicit : (padding.flag === 0 ? undefined : gap);
}

/**
 * Writes the row's own properties.
 *
 * @param {TableRow} row - The row.
 * @param {_RtfRowDef} def - The definition.
 * @returns {void}
 * @private
 */
export function _applyRowDef(row: TableRow, def: _RtfRowDef): void {
    if (def.height !== undefined) {
        row.heightType = def.height < 0 ? TableRowHeightRule.Exact : TableRowHeightRule.AtLeast;
        row.height = Math.abs(def.height) / 20;
    }
    if (def.header) {
        row.isHeader = true;
    }
    if (def.cantSplit) {
        row.rowFormat.isBreakAcrossPages = false;
    }
    const shading: TableShading | undefined = shadingBag(def.shading);
    if (shading !== undefined) {
        row.writeTrPr(writeRowShading(row.readTrPr(), shading));
    }
}

/**
 * Writes the cell's properties. The width and the span are set when the table closes.
 *
 * @param {TableCell} cell - The cell.
 * @param {_RtfCellDef} def - The definition.
 * @returns {void}
 * @private
 */
export function _applyCellDef(cell: TableCell, def: _RtfCellDef): void {
    const format: TableCell['cellFormat'] = cell.cellFormat;
    if (def.verticalAlignment !== undefined) {
        format.verticalAlignment = def.verticalAlignment as TableCellVerticalAlignment;
    }
    if (def.textDirection !== undefined) {
        format.textDirection = def.textDirection as TableCellTextDirection;
    }
    if (def.noWrap) {
        format.wrapText = false;
    }
    if (def.fitText) {
        format.fitText = true;
    }
    const paddings: _RtfPaddings = def.paddings;
    const sides: Array<['left' | 'top' | 'right' | 'bottom', number | undefined]> = [
        ['left', _paddingValue(paddings.left)], ['top', _paddingValue(paddings.top)],
        ['right', _paddingValue(paddings.right)], ['bottom', _paddingValue(paddings.bottom)]
    ];
    for (let i: number = 0; i < sides.length; i++) {
        if (sides[i][1] !== undefined) {
            format.paddings[sides[i][0]] = Math.max(0, sides[i][1] as number);
        }
    }
    if (def.verticalMerge !== _RtfMerge.None) {
        format.verticalMerge = def.verticalMerge === _RtfMerge.Start ? CellMerge.Start : CellMerge.Continue;
    }
    const borders: TableCellBorders = {
        ...(edgeOf(def.borders, 'top') !== undefined ? { top: edgeOf(def.borders, 'top') } : {}),
        ...(edgeOf(def.borders, 'left') !== undefined ? { left: edgeOf(def.borders, 'left') } : {}),
        ...(edgeOf(def.borders, 'bottom') !== undefined ? { bottom: edgeOf(def.borders, 'bottom') } : {}),
        ...(edgeOf(def.borders, 'right') !== undefined ? { right: edgeOf(def.borders, 'right') } : {}),
        ...(edgeOf(def.borders, 'diagDown') !== undefined ? { tl2br: edgeOf(def.borders, 'diagDown') } : {}),
        ...(edgeOf(def.borders, 'diagUp') !== undefined ? { tr2bl: edgeOf(def.borders, 'diagUp') } : {})
    };
    if (Object.keys(borders).length > 0) {
        cell.writeTcPr(writeCellBorders(cell.readTcPr(), borders));
    }
    const shading: TableShading | undefined = shadingBag(def.shading);
    if (shading !== undefined) {
        cell.writeTcPr(writeCellShading(cell.readTcPr(), shading));
    }
}

/** A cell during the layout of a closing table. */
interface Laid {
    readonly cell: TableCell;
    readonly def: _RtfCellDef | undefined;
    /** Twips; undefined for a cell no `\cellx` defined. */
    width: number | undefined;
    preferred: TableWidth | undefined;
    /** True while every merged part had a percent width. */
    percent: boolean;
}

/**
 * The text of a row's positioning, to tell whether two rows float the same way.
 *
 * @param {_RtfRowDef} def - The row.
 * @returns {string} The key; empty for a row that does not float.
 * @private
 */
export function _positioningKey(def: _RtfRowDef): string {
    const p: _RtfRowDef['positioning'] = def.positioning;
    return !p.present ? '' : [p.horizontalOrigin, p.verticalOrigin, p.horizontal, p.vertical, p.top, p.bottom, p.left, p.right].join('|');
}

/**
 * Collapses the horizontally merged cells of a row: a start cell takes the width of the continue cells after it, which are
 * removed. A start cell with no continue cell after it, and a continue cell with no start cell, stay as they are.
 *
 * @param {TableRow} row - The row.
 * @param {Laid[]} laid - The cells of the row, in order.
 * @returns {void}
 */
function collapseMerges(row: TableRow, laid: Laid[]): void {
    for (let i: number = 0; i < laid.length; i++) {
        const start: Laid = laid[i];
        if (start.def === undefined || start.def.horizontalMerge !== _RtfMerge.Start) {
            continue;
        }
        let j: number = i + 1;
        let total: number = start.width === undefined ? 0 : start.width;
        let pctTotal: number = start.preferred !== undefined && start.preferred.type === 'pct' ? start.preferred.value : 0;
        let percent: boolean = start.percent;
        while (j < laid.length && laid[j].def !== undefined && (laid[j].def as _RtfCellDef).horizontalMerge === _RtfMerge.Continue) {
            const part: Laid = laid[j];
            total += part.width === undefined ? 0 : part.width;
            if (part.preferred !== undefined && part.preferred.type === 'pct') {
                pctTotal += part.preferred.value;
            } else {
                percent = false;
            }
            row.cells.remove(part.cell);
            j++;
        }
        if (j > i + 1) {
            laid.splice(i + 1, j - i - 1);
            start.width = total;
            // The merged cell is as wide as its parts together, also for the preferred width (DV-040).
            start.preferred = percent && pctTotal > 0 ? { type: 'pct', value: pctTotal } : { type: 'dxa', value: total / 20 };
        }
    }
}

/**
 * Builds the `w:tblGrid` element for column widths in twips.
 *
 * @param {number[]} widths - The widths.
 * @returns {OpenXmlElement} The element.
 */
function gridElement(widths: number[]): OpenXmlElement {
    const columns: OpenXmlElement[] = [];
    for (let i: number = 0; i < widths.length; i++) {
        columns.push(wmlElement('gridCol', { attributes: [wmlAttr('w', String(Math.max(1, Math.round(widths[i]))))] }));
    }
    return wmlElement('tblGrid', { children: columns });
}

/**
 * Computes the grid of the table from the cell boundaries of all rows, sets the width and the span of every cell and
 * the grid itself.
 *
 * @param {_RtfTableModel} model - The table.
 * @param {Array<Array<Laid>>} rows - The cells of each row, in row order.
 * @returns {void}
 */
function writeGrid(model: _RtfTableModel, rows: Laid[][]): void {
    const cuts: number[] = [];
    let columns: number = 1;
    for (let r: number = 0; r < rows.length; r++) {
        let position: number = 0;
        for (let c: number = 0; c < rows[r].length; c++) {
            const width: number | undefined = rows[r][c].width;
            if (width !== undefined) {
                position += Math.max(1, Math.round(width));
                if (cuts.indexOf(position) < 0) {
                    cuts.push(position);
                }
            }
        }
        columns = Math.max(columns, rows[r].length);
    }
    cuts.sort((a: number, b: number): number => a - b);
    const boundaries: number[] = [0].concat(cuts);
    const widths: number[] = [];
    for (let i: number = 1; i < boundaries.length; i++) {
        widths.push(boundaries[i] - boundaries[i - 1]);
    }
    if (widths.length === 0) {
        // No cell boundary is known: equal default columns.
        for (let i: number = 0; i < columns; i++) {
            widths.push(DEFAULT_COLUMN);
        }
    }
    for (let r: number = 0; r < rows.length; r++) {
        let position: number = 0;
        for (let c: number = 0; c < rows[r].length; c++) {
            const item: Laid = rows[r][c];
            let span: number = 1;
            if (item.width !== undefined) {
                const start: number = boundaries.indexOf(position);
                position += Math.max(1, Math.round(item.width));
                const end: number = boundaries.indexOf(position);
                span = Math.max(1, end - start);
            }
            item.cell.gridSpan = span > 1 ? span : undefined;
            if (item.preferred !== undefined) {
                item.cell.preferredWidth = item.preferred;
            } else if (item.width !== undefined) {
                item.cell.preferredWidth = { type: 'dxa', value: item.width / 20 };
            } else {
                item.cell.preferredWidth = undefined;
            }
        }
    }
    model.table.writeTblGrid(gridElement(widths));
}

/**
 * Writes the table format from the first row: the indent, alignment, paddings, spacing, borders, width and position.
 *
 * @param {_RtfTableModel} model - The table.
 * @param {_RtfRowDef} first - The first row's definition.
 * @param {_RtfRowDef | undefined} widthRow - The last row that had a table width.
 * @param {Function} warn - Reports a feature the DOM cannot store.
 * @returns {void}
 */
function writeFormat(model: _RtfTableModel, first: _RtfRowDef, widthRow: _RtfRowDef | undefined, warn: (message: string) => void): void {
    const table: Table = model.table;
    const format: Table['tableFormat'] = table.tableFormat;
    table.styleId = undefined;
    table.layout = first.autoFit ? 'autoFit' : 'fixed';
    const width: TableWidth | undefined = widthRow === undefined ? undefined : widthOf(widthRow.widthType, widthRow.widthValue);
    table.preferredWidth = width !== undefined ? width : { type: 'auto', value: 0 };
    const left: number | undefined = sidePadding(first.paddings.left, first.gap);
    const right: number | undefined = sidePadding(first.paddings.right, first.gap);
    const top: number | undefined = sidePadding(first.paddings.top, undefined);
    const bottom: number | undefined = sidePadding(first.paddings.bottom, undefined);
    if (left !== undefined) { format.paddings.left = Math.max(0, left); }
    if (right !== undefined) { format.paddings.right = Math.max(0, right); }
    if (top !== undefined) { format.paddings.top = Math.max(0, top); }
    if (bottom !== undefined) { format.paddings.bottom = Math.max(0, bottom); }
    // The indent: \tblind as it is, else \trleft plus the left padding (the text of the first cell, not its border, is
    // what Word aligns). A negative \trleft counts (DV-038).
    if (first.indent !== undefined) {
        table.indentFromLeft = first.indent / 20;
    } else if (first.leftDefined) {
        table.indentFromLeft = first.left / 20 + (left !== undefined ? left : DEFAULT_PADDING);
    }
    if (first.alignment !== undefined) {
        const swap: boolean = first.bidi && first.alignment !== 'center';
        const value: string = swap ? (first.alignment === 'left' ? 'right' : 'left') : first.alignment;
        format.horizontalAlignment = value as TableAlignment;
    }
    if (first.cellSpacing !== undefined && first.cellSpacing > 0) {
        format.cellSpacing = first.cellSpacing;
    }
    const borders: TableBorders = {
        ...(edgeOf(first.borders, 'top') !== undefined ? { top: edgeOf(first.borders, 'top') } : {}),
        ...(edgeOf(first.borders, 'left') !== undefined ? { left: edgeOf(first.borders, 'left') } : {}),
        ...(edgeOf(first.borders, 'bottom') !== undefined ? { bottom: edgeOf(first.borders, 'bottom') } : {}),
        ...(edgeOf(first.borders, 'right') !== undefined ? { right: edgeOf(first.borders, 'right') } : {}),
        ...(edgeOf(first.borders, 'insideH') !== undefined ? { insideH: edgeOf(first.borders, 'insideH') } : {}),
        ...(edgeOf(first.borders, 'insideV') !== undefined ? { insideV: edgeOf(first.borders, 'insideV') } : {})
    };
    if (Object.keys(borders).length > 0) {
        table.writeTblPr(writeTableBorders(table.readTblPr(), borders));
    }
    const p: _RtfRowDef['positioning'] = first.positioning;
    if (p.present) {
        format.wrapAround = true;
        if (p.horizontalOrigin !== undefined) {
            format.positioning.horizontalOrigin = p.horizontalOrigin === 'column' ? TableHorizontalOrigin.Column
                : p.horizontalOrigin === 'page' ? TableHorizontalOrigin.Page : TableHorizontalOrigin.Margin;
        }
        if (p.verticalOrigin !== undefined) {
            format.positioning.verticalOrigin = p.verticalOrigin === 'paragraph' ? TableVerticalOrigin.Paragraph
                : p.verticalOrigin === 'page' ? TableVerticalOrigin.Page : TableVerticalOrigin.Margin;
        }
        if (p.horizontal !== undefined) { format.positioning.horizontalPosition = p.horizontal; }
        if (p.vertical !== undefined) { format.positioning.verticalPosition = p.vertical; }
        if (p.top !== undefined) { format.positioning.distanceFromTop = p.top; }
        if (p.bottom !== undefined) { format.positioning.distanceFromBottom = p.bottom; }
        if (p.left !== undefined) { format.positioning.distanceFromLeft = p.left; }
        if (p.right !== undefined) { format.positioning.distanceFromRight = p.right; }
        if (p.aligned) {
            warn('A table position such as \\tposxc is aligned to an edge; the document model keeps only numeric positions.');
        }
    }
}

/**
 * Finishes a table that has been read completely: collapses merged cells, writes the grid, the widths, the spans and
 * the table format. The cell and row properties were written when each row ended.
 *
 * @param {_RtfTableModel} model - The table.
 * @param {Function} warn - Reports a feature the DOM cannot store.
 * @returns {void}
 * @private
 */
export function _finishTable(model: _RtfTableModel, warn: (message: string) => void): void {
    const rows: Laid[][] = [];
    let widthRow: _RtfRowDef | undefined;
    for (let r: number = 0; r < model.records.length; r++) {
        const record: _RtfRowRecord = model.records[r];
        if (record.def.widthType !== undefined || record.def.widthValue !== undefined) {
            widthRow = record.def;
        }
        const cells: TableCell[] = record.row.listCells().slice();
        const laid: Laid[] = [];
        let previous: number = record.def.left;
        for (let c: number = 0; c < cells.length; c++) {
            const def: _RtfCellDef | undefined = c < record.defs.length ? record.defs[c] : undefined;
            let width: number | undefined;
            let preferred: TableWidth | undefined;
            if (def !== undefined) {
                width = Math.max(0, def.right - previous);
                previous = def.right;
                preferred = widthOf(def.widthType, def.widthValue);
            }
            laid.push({ cell: cells[c], def: def, width: width, preferred: preferred, percent: preferred !== undefined && preferred.type === 'pct' });
        }
        collapseMerges(record.row, laid);
        rows.push(laid);
    }
    writeGrid(model, rows);
    if (model.records.length > 0) {
        writeFormat(model, model.records[0].def, widthRow, warn);
    }
}
