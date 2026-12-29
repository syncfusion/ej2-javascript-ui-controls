/* eslint-disable security/detect-object-injection -- integer indexes into the row and cell lists and into fixed local tables */
/**
 * RTF writer for tables: rows, cells, nested tables, row and cell borders, shading, widths, merges and paddings.
 *
 * Port of `RtfTableWriter.cs` (DocIO `RtfWriter`, partial class). Every builder returns the RTF text; the state of the
 * reference (`m_tableNestedLevel`, `m_cellEndPos`) lives on the writer (`tableNestedLevel`, `cellEndPos`).
 *
 * Mapping of the model: the EJ2 table is an OOXML table. A cell that spans several grid columns (`gridSpan`) is ONE cell
 * and its width (`TableCell.width`) already is the width of the whole span, so one `\cellx` is written for it and the
 * reconstruction of the cell boundaries is the running sum of the cell widths, as in the reference. Legacy horizontal
 * merges (`CellFormat.horizontalMerge`, continuation cells) are handled as in the reference: the continuation cells
 * write nothing and their widths are added to the start cell. A vertical merge writes `\clvmgf` / `\clvmrg`.
 * The row format (`trowd` part) reads the table level properties from `Table.tableFormat` (alignment, bidi, cell
 * spacing, positioning, auto fit) because OOXML keeps them on the table, and the row level ones from `TableRow`
 * (`rowFormat` borders, paddings, indent, grid before / after, height, header, cantSplit, `trPr/jc`).
 *
 * Replicated from the DocIO layout / style resolution (the borders and widths DocIO writes are the result of it):
 * - A row border without line style of a table without table style is an explicit none (`HasNoneStyle`); the border of a
 *   table style (and of the styles it is based on) is used when the table does not define it, with the automatic colour read
 *   as black (a named black colour: a separate entry of the colour table).
 * - `CellLayoutInfo.SkipTopBorder` ... `SkipRightBorder`: a border shared by two cells is written once (see skipTopBorder etc.).
 * - The cell width is the width of the grid columns the cell spans; a top level table with a percentage width has its grid
 *   scaled to that percentage of the text area of the section (`gridScale`).
 * - The row mark character format is the default character format; a table positioned at the center / right of its anchor
 *   without `w:jc` is centered / right aligned; the table left padding (for `\\trleft`) comes from the table style.
 *
 * Not supported by the EJ2 model (the token is skipped or written with the default of the reference):
 * - The conditional formatting of the table style (first row, banding ...): its borders, paddings and shading are not
 *   merged into the cell formats; table style shading and cell paddings of the style are not written.
 * - The rest of the table layout (autofit) algorithm (`UpdateUnDefinedCellWidth`, nested tables, fixed layouts): the widths are
 *   those of the OOXML grid; the top border splitting at the end of rows of different widths is not reproduced.
 * - `WTableRow.CharacterFormat` (the character format of the row mark): the default format is written.
 * - `SaveOptions.OptimizeRtfFileSize`: the EJ2 document has no such option, it is always false (every token is written).
 * - Cell shading pattern / foreground colour (`CellFormat.foreColor`, `textureStyle`): the reference writes only
 *   `\\clcbpat` for the cell, as this port does.
 *
 * Reproduced as in the reference although they look like defects: `\tdfrmtxtRight`, `\tdfrmtxtTop` and
 * `\tdfrmtxtBottom` are written with the value of the LEFT distance; the grid before / after width tokens are
 * `\trftsWidthB<n>` / `\trftsWidthA<n>`; the cell left / top padding tokens are swapped (`\clpadt` is the left padding).
 */
import { _RtfWriter } from './rtf-writer';
import { BorderStyle } from '../document/page-setup';
import { Color } from '../document/color';
import { elementChildren, isWml } from '../document/wml';
import { HorizontalAlignment, VerticalAlignment } from '../images/layout-types';
import {
    Border, Borders, CellMerge, Paddings, RowFormat, RowFormatKey, Table, TableAlignment, TableCell, TableCellVerticalAlignment,
    TablePositioning, TableRow, TableRowHeightRule, TableHorizontalOrigin, TableVerticalOrigin, TableWidth, parseDecimalVal,
    readRowAlignment, wmlAttrVal
} from '../tables/index';
import { CharacterFormat } from '../document/character-format';
import { Section } from '../document/section';
import { PageSetup } from '../document/page-setup';
import { Body } from '../document/body';
import { OpenXmlElement } from '../../core/xml/index';
import { styleCollectionFor } from '../styles/index';
import { TableStyle } from '../styles/table-style';
import { RtfBorderInfo } from './rtf-section-writer';

/** The host of the format of the row mark: nothing is notified. */
const NOOP_HOST: { notifyCharacterFormatMutation(): void } = {
    notifyCharacterFormatMutation(): void {
        // The format is only built for writing.
    }
};
/** `SaveOptions.OptimizeRtfFileSize` of the reference. The EJ2 document has no such option: the default (false) applies. */
const OPTIMIZE_RTF_FILE_SIZE: boolean = false;
/** `RtfNavigator.c_twentiethOfPoint` / `DLSConstants.TwipsInOnePoint`. */
const TWIPS: number = 20;

/**
 * The C# `Math.Round(double)`: rounds to the nearest integer and a half to the even one.
 *
 * @param {number} value - The value.
 * @returns {number} The rounded value.
 */
function roundEven(value: number): number {
    const floor: number = Math.floor(value);
    const diff: number = value - floor;
    if (diff < 0.5) {
        return floor;
    }
    if (diff > 0.5) {
        return floor + 1;
    }
    return floor % 2 === 0 ? floor : floor + 1;
}

/**
 * Converts points to twips and rounds like `(int)Math.Round(points * 20)`.
 *
 * @param {number} points - The length in points.
 * @returns {number} The length in twips.
 */
function toTwips(points: number): number {
    return roundEven(points * TWIPS);
}

/**
 * The text of a number as `Int32.ToString()` does (no `-0`).
 *
 * @param {number} value - The value.
 * @returns {string} The text.
 */
function intText(value: number): string {
    return String(value === 0 ? 0 : value);
}

/**
 * `Borders.IsCellHasNoBorder`: none of the four sides and the two diagonals has a line style.
 *
 * @param {Borders} borders - The cell borders.
 * @returns {boolean} True when the cell has no border.
 */
function isCellHasNoBorder(borders: Borders): boolean {
    return borders.left.borderType === BorderStyle.None && borders.right.borderType === BorderStyle.None
        && borders.top.borderType === BorderStyle.None && borders.bottom.borderType === BorderStyle.None
        && borders.diagonalDown.borderType === BorderStyle.None && borders.diagonalUp.borderType === BorderStyle.None;
}

/**
 * The colour is empty (`Color.IsEmpty`): no colour, transparent or automatic.
 *
 * @param {string | Color | undefined} color - The colour.
 * @returns {boolean} True when empty.
 */
function isEmptyColor(color: string | Color | undefined): boolean {
    if (color === undefined) {
        return true;
    }
    if (typeof color === 'string') {
        const text: string = color.trim().toLowerCase();
        return text.length === 0 || text === 'auto';
    }
    return color === Color.Transparent;
}

/**
 * The widths of the grid columns of the table in twips.
 *
 * @param {Table} table - The table.
 * @returns {number[]} The widths.
 */
function gridColumnTwips(table: Table): number[] {
    const widths: number[] = [];
    const children: ReadonlyArray<OpenXmlElement> = elementChildren(table.readTblGrid());
    for (let i: number = 0; i < children.length; i++) {
        if (isWml(children[i], 'gridCol')) {
            const width: number | undefined = parseDecimalVal(wmlAttrVal(children[i], 'w'));
            widths.push(width !== undefined && width > 0 ? width : 0);
        }
    }
    return widths;
}

/**
 * The total of the grid column widths of the table in twips (`TableGrid[last].EndOffset`), or 0 without grid.
 *
 * @param {Table} table - The table.
 * @returns {number} The width in twips.
 */
function gridWidthTwips(table: Table): number {
    let total: number = 0;
    const children: ReadonlyArray<OpenXmlElement> = elementChildren(table.readTblGrid());
    for (let i: number = 0; i < children.length; i++) {
        if (isWml(children[i], 'gridCol')) {
            const width: number | undefined = parseDecimalVal(wmlAttrVal(children[i], 'w'));
            total += width !== undefined && width > 0 ? width : 0;
        }
    }
    return total;
}

/**
 * The row that owns the table of the row (the cell the nested table sits in), or undefined for a top level table
 * (`row.OwnerTable.Owner.OwnerBase is WTableRow`).
 *
 * @param {TableRow} row - The row.
 * @returns {TableRow | undefined} The row of the cell that holds the table.
 */
function ownerRowOfTable(row: TableRow): TableRow | undefined {
    const owner: Body | undefined = row.ownerTable.ownerTextBody;
    return owner instanceof TableCell ? owner.ownerRow : undefined;
}

/**
 * The table style of the table when it names one that exists in the document (DocIO: `StyleName` is set and found).
 *
 * @param {Table} table - The table.
 * @returns {TableStyle | undefined} The style or undefined.
 */
function tableStyleOf(table: Table): TableStyle | undefined {
    const styleId: string | undefined = table.styleId;
    if (styleId === undefined || styleId.length === 0 || table.owner === undefined) {
        return undefined;
    }
    try {
        return styleCollectionFor(table.owner).getTableStyle(styleId);
    } catch (_e) {
        return undefined;
    }
}

/**
 * The factor by which the layout of the reference scales the grid of a top level table with a percentage width: the grid is resized to the percentage of the text area width of the section. 1 when no scaling applies.
 * The layout of the reference for other width combinations (autofit, nested tables, fixed layouts) is not reproduced.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Table} table - The table.
 * @returns {number} The factor.
 */
function gridScale(w: _RtfWriter, table: Table): number {
    const preferred: TableWidth | undefined = table.tableFormat.preferredWidth;
    if (preferred === undefined || preferred.type !== 'pct' || !(preferred.value > 0) || table.ownerTextBody instanceof TableCell) {
        return 1;
    }
    const grid: number = gridWidthTwips(table);
    const section: Section | undefined = w.m.helper.getOwnerSection(table);
    if (grid <= 0 || section === undefined) {
        return 1;
    }
    const setup: PageSetup = section.pageSetup;
    const client: number = (setup.pageSize.width - setup.margins.left - setup.margins.right) * TWIPS;
    const target: number = preferred.value * TWIPS / 5000 * client;
    return target > 0 ? target / grid : 1;
}

/**
 * The width of a cell in points: the sum of the grid columns the cell spans (the reference lays the table out on its grid), or
 * the width of the cell when the grid does not cover the cell.
 *
 * @param {TableCell} cell - The cell.
 * @returns {number} The width in points.
 */
function cellGridWidth(cell: TableCell): number {
    const row: TableRow = cell.ownerRow;
    const grid: number[] = gridColumnTwips(row.ownerTable);
    let start: number = row.rowFormat.gridBefore > 0 ? row.rowFormat.gridBefore : 0;
    const cells: TableCell[] = row.listCells();
    let span: number = 1;
    for (let i: number = 0; i < cells.length; i++) {
        const cellSpan: number = cells[i].gridSpan !== undefined && cells[i].gridSpan > 0 ? cells[i].gridSpan : 1;
        if (cells[i] === cell) {
            span = cellSpan;
            break;
        }
        start += cellSpan;
    }
    if (start + span > grid.length) {
        return cell.width;
    }
    let total: number = 0;
    for (let i: number = start; i < start + span; i++) {
        total += grid[i];
    }
    return total / TWIPS;
}

/**
 * Builds the table.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Table} table - The table.
 * @returns {string} The RTF text of the rows of the table.
 * @private
 */
export function buildTable(w: _RtfWriter, table: Table): string {
    let out: string = '';
    w.tableNestedLevel++;
    const rows: TableRow[] = table.listRows();
    for (let i: number = 0; i < rows.length; i++) {
        out += buildTableRow(w, rows[i]);
    }
    w.tableNestedLevel--;
    return out;
}

/**
 * Builds the table row: the row format (top level only), the cells, the row end (or the nested row properties).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TableRow} row - The table row.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTableRow(w: _RtfWriter, row: TableRow): string {
    let out: string = '';
    let rowFormatStr: string = buildTRowFormat(w, row.rowFormat);
    if (w.tableNestedLevel === 1) {
        out += rowFormatStr;
    }
    const cells: TableCell[] = row.listCells();
    for (let i: number = 0; i < cells.length; i++) {
        if (cells[i].cellFormat.horizontalMerge !== CellMerge.Continue) {
            out += buildTableCell(w, cells[i]);
        }
    }
    if (w.tableNestedLevel !== 1) {
        rowFormatStr = '{\\*\\nesttableprops' + rowFormatStr + '\\nestrow}';
    }
    out += rowFormatStr;
    const ownerRow: TableRow | undefined = ownerRowOfTable(row);
    if (ownerRow !== undefined) {
        out += buildTRowFormat(w, ownerRow.rowFormat);
    } else {
        // Track changes: the row insert / delete revision is written along with the row end token.
        out += '{' + w.m.section.buildRowRevisionMarks(w, row) + '\\row}';
    }
    return out;
}

/**
 * Builds the position tokens of a floating table (`\tposx...`, `\tposy...`, `\tdfrmtxt...`).
 *
 * @param {TablePositioning} positioning - The positioning of the table.
 * @returns {string} The RTF text.
 */
function buildTablePositionTokens(positioning: TablePositioning): string {
    let out: string = '';
    switch (positioning.horizPositionAbs) {
    case HorizontalAlignment.Center:
        out += '\\tposxc';
        break;
    case HorizontalAlignment.Inside:
        out += '\\tposxi';
        break;
    case HorizontalAlignment.Outside:
        out += '\\tposxo';
        break;
    case HorizontalAlignment.Right:
        out += '\\tposxr';
        break;
    default:
        if (positioning.horizPositionAbs === HorizontalAlignment.Left && positioning.horizPosition === 0) {
            out += '\\tposxl';
        } else {
            out += '\\tposx' + intText(toTwips(positioning.horizPosition));
        }
        break;
    }
    switch (positioning.vertPositionAbs) {
    case VerticalAlignment.Bottom:
        out += '\\tposyb';
        break;
    case VerticalAlignment.Center:
        out += '\\tposyc';
        break;
    case VerticalAlignment.Inside:
        out += '\\tposyin';
        break;
    case VerticalAlignment.Outside:
        out += '\\tposyout';
        break;
    case VerticalAlignment.Top:
        out += '\\tposyt';
        break;
    default:
        out += '\\tposy' + intText(toTwips(positioning.vertPosition));
        break;
    }
    const left: number = toTwips(positioning.distanceFromLeft);
    if (left !== 0) {
        out += '\\tdfrmtxtLeft' + intText(left);
    }
    // The reference writes the left distance for the right, top and bottom tokens.
    if (toTwips(positioning.distanceFromRight) !== 0) {
        out += '\\tdfrmtxtRight' + intText(left);
    }
    if (toTwips(positioning.distanceFromTop) !== 0) {
        out += '\\tdfrmtxtTop' + intText(left);
    }
    if (toTwips(positioning.distanceFromBottom) !== 0) {
        out += '\\tdfrmtxtBottom' + intText(left);
    }
    return out;
}

/**
 * Builds the grid before / grid after width tokens (`\trftsWidthB`, `\trftsWidthA`).
 *
 * @param {TableWidth | undefined} gridWidth - The width.
 * @param {string} suffix - `B` for the grid before, `A` for the grid after.
 * @returns {string} The RTF text.
 */
function buildGridWidth(gridWidth: TableWidth | undefined, suffix: string): string {
    if (gridWidth === undefined || !(gridWidth.value > 0) || gridWidth.type === 'auto' || gridWidth.type === 'nil') {
        return '';
    }
    let out: string = '';
    let width: number = 0;
    let widthType: string = '';
    if (gridWidth.type === 'pct') {
        width = roundEven(gridWidth.value * TWIPS);
        widthType = 'trftsWidth' + suffix + '2';
    } else if (gridWidth.type === 'dxa') {
        width = toTwips(gridWidth.value);
        widthType = 'trftsWidth' + suffix + '3';
    }
    if (widthType !== '') {
        out += '\\' + widthType;
    }
    out += '\\trftsWidth' + suffix + intText(width);
    return out;
}

/**
 * The horizontal alignment of the table (`RowFormat.HorizontalAlignment`). Without `w:jc` the reference reports a table that is
 * positioned at the center (right) of its anchor as centered (right aligned).
 *
 * @param {Table} table - The table.
 * @returns {TableAlignment} The alignment.
 */
function tableAlignment(table: Table): TableAlignment {
    if (table.tableFormat.hasKey(RowFormatKey.RowAlignment) || !table.tableFormat.wrapAround) {
        return table.tableFormat.horizontalAlignment;
    }
    const position: HorizontalAlignment = table.tableFormat.positioning.horizPositionAbs;
    if (position === HorizontalAlignment.Center) {
        return TableAlignment.Center;
    }
    return position === HorizontalAlignment.Right ? TableAlignment.Right : table.tableFormat.horizontalAlignment;
}

/**
 * The left cell padding of the table (`TableFormat.Paddings.Left`): the padding of the table, else of its table style (or of
 * the styles it is based on), else 0.
 *
 * @param {Table} table - The table.
 * @returns {number} The padding in points.
 */
function tableLeftPadding(table: Table): number {
    if (table.tableFormat.paddings.hasKey(Paddings.LeftKey)) {
        return table.tableFormat.paddings.left;
    }
    const chain: TableStyle[] = tableStyleChain(table);
    for (let i: number = 0; i < chain.length; i++) {
        if (chain[i].tableProperties.paddings.hasKey(Paddings.LeftKey)) {
            return chain[i].tableProperties.paddings.left;
        }
    }
    return 0;
}

/**
 * Builds the table row property (`\trowd` ... and the format of every cell).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {RowFormat} rowFormat - The row format.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTRowFormat(w: _RtfWriter, rowFormat: RowFormat): string {
    const row: TableRow | undefined = rowFormat.ownerRow;
    if (row === undefined) {
        return '';
    }
    const table: Table = row.ownerTable;
    const rows: TableRow[] = table.listRows();
    let out: string = '\\trowd';

    if (row === rows[rows.length - 1]) {
        out += '\\lastrow';
    }
    if (row.isHeader) {
        out += '\\trhdr';
    }
    if (!rowFormat.isBreakAcrossPages) {
        out += '\\trkeep';
    }
    if (table.tableFormat.bidi) {
        out += '\\rtlrow';
    }

    // Preserve the first row first cell padding left value as MS Word does.
    let paddingLeft: number = 0;
    const firstCells: TableCell[] = rows[0].listCells();
    if (firstCells.length > 0) {
        paddingLeft = firstCells[0].cellFormat.paddings.left;
        if (firstCells[0].cellFormat.samePaddingsAsTable) {
            paddingLeft = tableLeftPadding(table);
        }
    }
    if (!OPTIMIZE_RTF_FILE_SIZE) {
        out += '\\tblind' + intText(toTwips(rowFormat.leftIndent));
        out += '\\tblindtype3';
    }
    if (rowFormat.leftIndent !== 0 && !table.tableFormat.wrapAround
        && tableAlignment(table) === TableAlignment.Left) {
        let tableIndent: number = toTwips(rowFormat.leftIndent - paddingLeft);
        tableIndent -= paddingLeft !== 0 ? 0 : 5;
        out += '\\trleft' + intText(tableIndent);
        w.cellEndPos = tableIndent;
    } else {
        let tableIndent: number = toTwips(-paddingLeft);
        tableIndent = paddingLeft !== 0 ? tableIndent : -5;
        out += '\\trleft' + intText(tableIndent);
        w.cellEndPos = tableIndent;
    }

    const positioning: TablePositioning = table.tableFormat.positioning;
    if (positioning.vertRelationTo === TableVerticalOrigin.Paragraph) {
        out += '\\tpvpara';
    } else if (positioning.vertRelationTo === TableVerticalOrigin.Page) {
        out += '\\tpvpg';
    }
    if (positioning.horizRelationTo === TableHorizontalOrigin.Page) {
        out += '\\tphpg';
    } else if (positioning.horizRelationTo === TableHorizontalOrigin.Margin) {
        out += '\\tphmrg';
    }
    if (table.tableFormat.wrapAround) {
        out += buildTablePositionTokens(positioning);
    }
    if (!positioning.allowOverlap) {
        out += '\\tabsnoovrlp1';
    }

    if (table.tableFormat.hasKey(RowFormatKey.CellSpacing)) {
        const cellSpacing: string = intText(toTwips(table.tableFormat.cellSpacing));
        out += '\\trspdl' + cellSpacing;
        out += '\\trspdr' + cellSpacing;
        out += '\\trspdb' + cellSpacing;
        out += '\\trspdt' + cellSpacing;
        out += '\\trspdfl3\\trspdft3\\trspdfb3\\trspdfr3';
    } else if (rowFormat.leftIndent > 0) {
        out += '\\trgaph108';
    }

    if (row.height !== 0) {
        if (row.heightType === TableRowHeightRule.Exact && row.height > 0) {
            out += '\\trrh' + intText(roundEven(-(row.height * TWIPS)));
        } else {
            out += '\\trrh' + intText(roundEven(row.height * TWIPS));
        }
    }

    const preferred: TableWidth | undefined = table.tableFormat.preferredWidth;
    if (preferred === undefined || preferred.type !== 'auto') {
        let tableWidth: number = 0;
        let widthType: string = '';
        const gridWidth: number = gridWidthTwips(table);
        if (gridWidth > 0) {
            tableWidth = roundEven(gridWidth * gridScale(w, table));
            widthType = 'trftsWidth3';
        } else if (preferred !== undefined && preferred.type === 'pct') {
            tableWidth = roundEven(preferred.value * TWIPS);
            widthType = 'trftsWidth2';
        } else if (preferred !== undefined && preferred.type === 'dxa') {
            tableWidth = toTwips(preferred.value);
            widthType = 'trftsWidth3';
        }
        if (widthType !== '') {
            out += '\\' + widthType;
        }
        if (!OPTIMIZE_RTF_FILE_SIZE || tableWidth !== 0) {
            out += '\\trwWidth' + intText(tableWidth);
        }
    }
    if (table.tableFormat.isAutoResized) {
        out += '\\trautofit1';
    }
    out += buildGridWidth(rowFormat.gridBeforeWidth, 'B');
    out += buildGridWidth(rowFormat.gridAfterWidth, 'A');
    if (!OPTIMIZE_RTF_FILE_SIZE) {
        // The character format of the row mark (WTableRow.CharacterFormat) has no EJ2 counterpart: the default format is written.
        out += w.m.section.buildCharacterFormat(w, new CharacterFormat(NOOP_HOST));
    }

    const rowJustification: TableAlignment | undefined = readRowAlignment(row.readTrPr());
    let rowAlignment: TableAlignment = rowJustification !== undefined ? rowJustification : tableAlignment(table);
    // In a bidi row MS Word preserves a left alignment as right alignment and vice versa (documents are Docx / Rtf here).
    if (table.tableFormat.bidi) {
        if (rowAlignment === TableAlignment.Right) {
            rowAlignment = TableAlignment.Left;
        } else if (rowAlignment === TableAlignment.Left) {
            rowAlignment = TableAlignment.Right;
        }
    }
    if (rowAlignment === TableAlignment.Right) {
        out += '\\trqr';
    } else if (rowAlignment === TableAlignment.Center) {
        out += '\\trqc';
    } else if (!OPTIMIZE_RTF_FILE_SIZE) {
        out += '\\trql';
    }

    out += buildTRowBorders(w, row);
    out += buildPadding(w, rowFormat.paddings, true);

    const cells: TableCell[] = row.listCells();
    for (let i: number = 0; i < cells.length; i++) {
        if (cells[i].cellFormat.horizontalMerge !== CellMerge.Continue) {
            out += '\r\n';
            out += buildTCellFormat(w, cells[i]);
        }
    }

    w.cellEndPos = 0;
    out += '\r\n';
    return out;
}

/**
 * Builds the table cell property (`\clvmgf`, borders, shading, width, `\cellx`...). The EJ2 `CellFormat` does not know its
 * cell, so the cell is the parameter (the reference takes the cell format and reads its owner cell).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TableCell} cell - The table cell.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTCellFormat(w: _RtfWriter, cell: TableCell): string {
    const cFormat: TableCell['cellFormat'] = cell.cellFormat;
    const ownerRow: TableRow = cell.ownerRow;
    let out: string = '';

    if (cFormat.verticalMerge === CellMerge.Start) {
        out += '\\clvmgf';
        out += buildVertAlignment(w, cFormat.verticalAlignment);
    } else if (cFormat.verticalMerge === CellMerge.Continue) {
        out += '\\clvmrg';
        out += buildVertAlignment(w, cFormat.verticalAlignment);
    } else if (!OPTIMIZE_RTF_FILE_SIZE || cFormat.verticalAlignment !== TableCellVerticalAlignment.Top) {
        out += buildVertAlignment(w, cFormat.verticalAlignment);
    }

    out += buildTCellBorders(w, cell, isCellHasNoBorder(cFormat.borders));

    // Cell text direction.
    switch (cFormat.textDirection) {
    case 'tbRl':
    case 'rl':
    case 'tb':
        out += '\\cltxtbrl';
        break;
    case 'btLr':
        out += '\\cltxbtlr';
        break;
    case 'lrTbV':
    case 'lrV':
        out += '\\cltxlrtbv';
        break;
    case 'tbRlV':
    case 'rlV':
    case 'tbV':
        out += '\\cltxtbrlv';
        break;
    default:
        if (!OPTIMIZE_RTF_FILE_SIZE) {
            out += '\\cltxlrtb';
        }
        break;
    }
    const backColor: string | Color | undefined = cFormat.backColor;
    if (!isEmptyColor(backColor)) {
        out += w.m.helper.buildColor(w, backColor, '\\clcbpat');
    }
    if (cFormat.fitText) {
        out += '\\clFitText';
    }
    if (!cFormat.wrapText) {
        out += '\\clNoWrap';
    }

    let cellWidthValue: number = 0;
    let widthType: string = '';
    const scale: number = gridScale(w, cell.ownerRow.ownerTable);
    let cellWidth: number = toTwips(cellGridWidth(cell) * scale);
    const preferred: TableWidth | undefined = cFormat.preferredWidth;
    if (preferred !== undefined && preferred.type === 'auto') {
        widthType = 'clftsWidth1';
    } else if (preferred === undefined || preferred.type === 'nil') {
        widthType = 'clftsWidth0';
    } else if (preferred.type === 'pct') {
        cellWidthValue = roundEven(preferred.value * TWIPS);
        widthType = 'clftsWidth2';
    } else {
        cellWidthValue = toTwips(preferred.value);
        widthType = 'clftsWidth3';
    }
    if (cFormat.horizontalMerge === CellMerge.Start) {
        const cells: TableCell[] = ownerRow.listCells();
        for (let i: number = cell.getCellIndex() + 1; i < cells.length; i++) {
            if (cells[i].cellFormat.horizontalMerge === CellMerge.Continue) {
                cellWidth += toTwips(cellGridWidth(cells[i]) * scale);
            } else {
                break;
            }
        }
    }
    if ((widthType !== '' && !OPTIMIZE_RTF_FILE_SIZE) || widthType !== 'clftsWidth0') {
        // Units for \clwWidth - twips.
        out += '\\' + widthType;
    }
    if (!OPTIMIZE_RTF_FILE_SIZE || cellWidthValue !== 0) {
        out += '\\clwWidth' + intText(cellWidthValue);
    }

    w.cellEndPos += cellWidth;
    if (!cFormat.samePaddingsAsTable) {
        out += buildPadding(w, cFormat.paddings, false);
    }
    if (cFormat.hideMark) {
        out += '\\clhidemark';
    }
    out += '\\cellx';
    out += String(w.cellEndPos);
    return out;
}

/**
 * The side of a cell a border belongs to.
 */
type CellSide = 'top' | 'bottom' | 'left' | 'right';

/** One of the six sides of a row border. */
type RowSide = CellSide | 'horizontal' | 'vertical';

/**
 * A border as the layout of the reference sees it (`Border.IsBorderDefined`, type, width, colour).
 */
interface EffectiveBorder {
    /** The line style. */
    readonly type: BorderStyle;
    /** `Border.IsBorderDefined`: a line style (or an explicit none) is set. */
    readonly defined: boolean;
    /** The line width in points. */
    readonly width: number;
    /** `Border.Color.IsEmpty`. */
    readonly colorEmpty: boolean;
    /** The data for `BuildBorder`. */
    readonly info: RtfBorderInfo;
    /** The source border (for `Border.IsSkipBorder`), undefined for none. */
    readonly source: Border | undefined;
}

/** The effective border of a side that has no definition anywhere. */
const UNDEFINED_BORDER: EffectiveBorder = {
    type: BorderStyle.None, defined: false, width: 0, colorEmpty: true, source: undefined,
    info: { borderType: BorderStyle.None, lineWidth: 0, color: 'auto', space: 0, hasNoneStyle: false }
};

/**
 * Reads one edge of a borders collection.
 *
 * @param {Borders} borders - The borders.
 * @param {RowSide} side - The side.
 * @returns {Border} The edge.
 */
function edgeOf(borders: Borders, side: RowSide): Border {
    switch (side) {
    case 'top':
        return borders.top;
    case 'bottom':
        return borders.bottom;
    case 'left':
        return borders.left;
    case 'right':
        return borders.right;
    case 'horizontal':
        return borders.horizontal;
    default:
        return borders.vertical;
    }
}

/**
 * Wraps a border of the model.
 *
 * @param {Border} border - The border.
 * @param {boolean} hasNone - `Border.HasNoneStyle`.
 * @param {boolean} [fromStyle] - True for a border of a table style: its automatic colour is black.
 * @returns {EffectiveBorder} The border.
 */
function wrapBorder(border: Border, hasNone: boolean, fromStyle: boolean = false): EffectiveBorder {
    const space: number = border.readSpacePoints();
    const color: string | Color = fromStyle && isEmptyColor(border.color) ? Color.Black : border.color;
    return {
        type: border.borderType, defined: border.borderType !== BorderStyle.None || hasNone,
        width: border.lineWidth, colorEmpty: isEmptyColor(color), source: border,
        info: { borderType: border.borderType, lineWidth: border.lineWidth, color: color, space: space, hasNoneStyle: hasNone }
    };
}

/**
 * The table style chain of the table: the style and the styles it is based on.
 *
 * @param {Table} table - The table.
 * @returns {TableStyle[]} The styles.
 */
function tableStyleChain(table: Table): TableStyle[] {
    const chain: TableStyle[] = [];
    let style: TableStyle | undefined = tableStyleOf(table);
    while (style !== undefined && chain.length < 16 && table.owner !== undefined) {
        chain.push(style);
        const baseId: string | undefined = style.basedOnId;
        let next: TableStyle | undefined;
        if (baseId !== undefined) {
            try {
                next = styleCollectionFor(table.owner).getTableStyle(baseId);
            } catch (_e) {
                next = undefined;
            }
        }
        style = next;
    }
    return chain;
}

/**
 * The effective border of a side of the row (the table format border of the reference): the border of the row (its own
 * properties, then those of the table), then the borders of the table style. A row border without line style in a table
 * without style is an explicit none.
 *
 * @param {TableRow} row - The row.
 * @param {RowSide} side - The side.
 * @returns {EffectiveBorder} The border.
 */
function rowEffectiveBorder(row: TableRow, side: RowSide): EffectiveBorder {
    const own: Border = edgeOf(row.rowFormat.borders, side);
    const chain: TableStyle[] = tableStyleChain(row.ownerTable);
    if (chain.length === 0 || own.isBorderDefined) {
        return wrapBorder(own, own.borderType === BorderStyle.None && (chain.length === 0 || own.isBorderDefined));
    }
    for (let i: number = 0; i < chain.length; i++) {
        const edge: Border = edgeOf(chain[i].tableProperties.borders, side);
        if (edge.isBorderDefined) {
            return wrapBorder(edge, edge.borderType === BorderStyle.None, true);
        }
    }
    return UNDEFINED_BORDER;
}

/**
 * The effective border of a side of the cell: the border of the cell, then the cell borders of the table style.
 *
 * @param {TableCell} cell - The cell.
 * @param {CellSide} side - The side.
 * @returns {EffectiveBorder} The border.
 */
function cellEffectiveBorder(cell: TableCell, side: CellSide): EffectiveBorder {
    const own: Border = edgeOf(cell.cellFormat.borders, side);
    if (own.isBorderDefined) {
        return wrapBorder(own, own.borderType === BorderStyle.None);
    }
    const chain: TableStyle[] = tableStyleChain(cell.ownerRow.ownerTable);
    for (let i: number = 0; i < chain.length; i++) {
        const edge: Border = edgeOf(chain[i].cellProperties.borders, side);
        if (edge.isBorderDefined) {
            return wrapBorder(edge, edge.borderType === BorderStyle.None, true);
        }
    }
    return wrapBorder(own, false);
}

/**
 * `!IsBorderDefined || (IsBorderDefined && None && LineWidth == 0 && Color.IsEmpty)`: the cell border carries no information.
 *
 * @param {EffectiveBorder} border - The border.
 * @returns {boolean} True when the border is undefined or an empty none.
 */
function isEmptyBorder(border: EffectiveBorder): boolean {
    return !border.defined || (border.type === BorderStyle.None && border.width === 0 && border.colorEmpty);
}

/**
 * The border is without line (`None` or `Cleared`).
 *
 * @param {BorderStyle} type - The line style.
 * @returns {boolean} True for none and cleared.
 */
function isNoLine(type: BorderStyle): boolean {
    return type === BorderStyle.None || type === BorderStyle.Cleared;
}

/**
 * `Border.IsSkipBorder` for the effective borders.
 *
 * @param {EffectiveBorder} first - The first border.
 * @param {EffectiveBorder} second - The second border.
 * @param {boolean} isFirstRead - The result for equal borders.
 * @returns {boolean} True when the first border is skipped.
 */
function isSkipBorder(first: EffectiveBorder, second: EffectiveBorder, isFirstRead: boolean): boolean {
    if (first.source === undefined || second.source === undefined) {
        return false;
    }
    return Border.isSkipBorder(first.source, second.source, isFirstRead);
}

/**
 * Whether the table has cell spacing (`CellSpacing > 0`).
 *
 * @param {Table} table - The table.
 * @returns {boolean} True with cell spacing.
 */
function hasCellSpacing(table: Table): boolean {
    return table.tableFormat.hasKey(RowFormatKey.CellSpacing) && table.tableFormat.cellSpacing > 0;
}

/**
 * The start and end position of the cells of a row in points (the running sum of the cell widths).
 *
 * @param {TableRow} row - The row.
 * @returns {Array<[number, number]>} The positions of the cells.
 */
function cellPositions(row: TableRow): Array<[number, number]> {
    const cells: TableCell[] = row.listCells();
    const result: Array<[number, number]> = [];
    let pos: number = 0;
    for (let i: number = 0; i < cells.length; i++) {
        result.push([pos, pos + cellGridWidth(cells[i])]);
        pos += cellGridWidth(cells[i]);
    }
    return result;
}

/**
 * Rounds to two decimals as `Math.Round(value, 2)`.
 *
 * @param {number} value - The value.
 * @returns {number} The rounded value.
 */
function round2(value: number): number {
    return Math.round(value * 100) / 100;
}

/**
 * The layout of the reference (`CellLayoutInfo.SkipRightBorder`): the right border of the cell is not written because the
 * left border of the next cell is drawn instead.
 *
 * @param {TableCell} cell - The cell.
 * @param {number} cellIndex - The index of the cell in its row.
 * @returns {boolean} True when the right border is skipped.
 */
function skipRightBorder(cell: TableCell, cellIndex: number): boolean {
    const row: TableRow = cell.ownerRow;
    const cells: TableCell[] = row.listCells();
    const cellLast: number = cells.length - 1;
    let right: EffectiveBorder = cellEffectiveBorder(cell, 'right');
    if (isEmptyBorder(right)) {
        right = rowEffectiveBorder(row, cellIndex === cellLast ? 'right' : 'vertical');
    }
    if (hasCellSpacing(row.ownerTable)) {
        return isNoLine(right.type);
    }
    if (cellIndex < cellLast) {
        let nextLeft: EffectiveBorder = cellEffectiveBorder(cells[cellIndex + 1], 'left');
        if (isEmptyBorder(nextLeft)) {
            nextLeft = rowEffectiveBorder(row, 'vertical');
        }
        if (right.defined || nextLeft.defined) {
            if (isNoLine(right.type)) {
                return true;
            } else if (isNoLine(nextLeft.type)) {
                return false;
            }
            return isSkipBorder(right, nextLeft, true);
        }
        return false;
    }
    return isNoLine(right.type);
}

/**
 * The layout of the reference (`CellLayoutInfo.SkipLeftBorder`).
 *
 * @param {TableCell} cell - The cell.
 * @param {number} cellIndex - The index of the cell in its row.
 * @returns {boolean} True when the left border is skipped.
 */
function skipLeftBorder(cell: TableCell, cellIndex: number): boolean {
    const row: TableRow = cell.ownerRow;
    const cells: TableCell[] = row.listCells();
    let left: EffectiveBorder = cellEffectiveBorder(cell, 'left');
    if (isEmptyBorder(left)) {
        left = rowEffectiveBorder(row, cellIndex === 0 ? 'left' : 'vertical');
    }
    if (hasCellSpacing(row.ownerTable)) {
        return isNoLine(left.type);
    }
    if (cellIndex > 0) {
        const prev: TableCell = cells[cellIndex - 1];
        let prevRight: EffectiveBorder = cellEffectiveBorder(prev, 'right');
        if (isEmptyBorder(prevRight)) {
            prevRight = rowEffectiveBorder(row, 'vertical');
        }
        if (left.defined || prevRight.defined) {
            const prevSkipsRight: boolean = skipRightBorder(prev, cellIndex - 1);
            if (isNoLine(left.type) && isNoLine(prevRight.type)) {
                return true;
            } else if (isNoLine(left.type) && !prevSkipsRight) {
                return true;
            } else if (isNoLine(prevRight.type) && prevSkipsRight) {
                return false;
            } else if (isSkipBorder(left, prevRight, false) && !prevSkipsRight) {
                return true;
            }
        }
        return false;
    }
    return isNoLine(left.type);
}

/**
 * The layout of the reference (`CellLayoutInfo.SkipBottomBorder`).
 *
 * @param {TableCell} cell - The cell.
 * @returns {boolean} True when the bottom border is skipped.
 */
function skipBottomBorder(cell: TableCell): boolean {
    const row: TableRow = cell.ownerRow;
    let bottom: EffectiveBorder = cellEffectiveBorder(cell, 'bottom');
    if (isEmptyBorder(bottom)) {
        bottom = rowEffectiveBorder(row, 'bottom');
    }
    if (!bottom.defined && hasCellSpacing(row.ownerTable)) {
        bottom = rowEffectiveBorder(row, 'horizontal');
    }
    return bottom.defined && isNoLine(bottom.type);
}

/**
 * The layout of the reference (`CellLayoutInfo.SkipTopBorder`): the top border is not written when every border that meets the
 * cell on its top (its own top border, the bottom borders of the cells above) is without line.
 *
 * @param {TableCell} cell - The cell.
 * @param {number} cellIndex - The index of the cell in its row.
 * @returns {boolean} True when the top border is skipped.
 */
function skipTopBorder(cell: TableCell, cellIndex: number): boolean {
    const row: TableRow = cell.ownerRow;
    const table: Table = row.ownerTable;
    const rowIndex: number = row.getRowIndex();
    let top: EffectiveBorder = cellEffectiveBorder(cell, 'top');
    if (isEmptyBorder(top)) {
        top = rowEffectiveBorder(row, rowIndex === 0 ? 'top' : 'horizontal');
    }
    if (hasCellSpacing(table) || rowIndex === 0) {
        return isNoLine(top.type);
    }
    const prevRow: TableRow = table.listRows()[rowIndex - 1];
    const prevCells: TableCell[] = prevRow.listCells();
    const prevPositions: Array<[number, number]> = cellPositions(prevRow);
    const positions: Array<[number, number]> = cellPositions(row);
    const start: number = round2(positions[cellIndex][0]);
    const end: number = round2(positions[cellIndex][1]);
    const types: BorderStyle[] = [];
    let adjCount: number = 0;
    for (let i: number = 0; i < prevCells.length; i++) {
        const adjStart: number = round2(prevPositions[i][0]);
        const adjEnd: number = round2(prevPositions[i][1]);
        if ((adjEnd > start && adjEnd <= end) || (adjStart >= start && adjStart < end) || (adjStart <= start && adjEnd >= end)) {
            adjCount++;
            let prevBottom: EffectiveBorder = cellEffectiveBorder(prevCells[i], 'bottom');
            if (isEmptyBorder(prevBottom)) {
                prevBottom = rowEffectiveBorder(prevRow, 'horizontal');
            }
            if (top.defined || prevBottom.defined) {
                let type: BorderStyle;
                if (isNoLine(top.type)) {
                    type = prevBottom.type;
                } else if (isNoLine(prevBottom.type)) {
                    type = top.type;
                } else if (isSkipBorder(top, prevBottom, true)) {
                    type = prevBottom.type;
                } else {
                    type = top.type;
                }
                if (Math.min(adjEnd, end) - Math.max(adjStart, start) > 0) {
                    types.push(type);
                }
            }
        }
        if (adjEnd >= end) {
            break;
        }
    }
    if (adjCount === 0) {
        return isNoLine(top.type);
    }
    if (types.length > 0) {
        for (let i: number = 0; i < types.length; i++) {
            if (!isNoLine(types[i])) {
                return false;
            }
        }
        return true;
    }
    return false;
}

/**
 * Builds the table row borders (`\trbrdrt` ...).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TableRow} row - The row.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTRowBorders(w: _RtfWriter, row: TableRow): string {
    let out: string = '';
    const sides: Array<[string, RowSide]> = [
        ['\\trbrdrt', 'top'], ['\\trbrdrb', 'bottom'], ['\\trbrdrl', 'left'], ['\\trbrdrr', 'right'],
        ['\\trbrdrh', 'horizontal'], ['\\trbrdrv', 'vertical']
    ];
    for (let i: number = 0; i < sides.length; i++) {
        const border: EffectiveBorder = rowEffectiveBorder(row, sides[i][1]);
        if (!OPTIMIZE_RTF_FILE_SIZE || border.type !== BorderStyle.None) {
            out += sides[i][0];
            out += w.m.section.buildBorder(w, border.info, true);
        }
    }
    return out;
}

/**
 * Builds the border of one side of a cell: the inside border of the row when the cell has neighbours on that side and the
 * border has the none style, the border itself when it has a style, else the border of the row.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TableCell} cell - The cell.
 * @param {CellSide} side - The side.
 * @param {boolean} useRowBorders - True when the borders to read are the row borders (the cell has no border at all).
 * @returns {string} The RTF text (empty when the border is skipped).
 */
function buildTCellSideBorder(w: _RtfWriter, cell: TableCell, side: CellSide, useRowBorders: boolean): string {
    const tokens: { [side: string]: string } = { top: '\\clbrdrt', bottom: '\\clbrdrb', left: '\\clbrdrl', right: '\\clbrdrr' };
    const cellIndex: number = cell.getCellIndex();
    const skip: boolean = side === 'top' ? skipTopBorder(cell, cellIndex) : side === 'bottom' ? skipBottomBorder(cell)
        : side === 'left' ? skipLeftBorder(cell, cellIndex) : skipRightBorder(cell, cellIndex);
    const row: TableRow = cell.ownerRow;
    const border: EffectiveBorder = useRowBorders ? rowEffectiveBorder(row, side) : cellEffectiveBorder(cell, side);
    if (skip || (OPTIMIZE_RTF_FILE_SIZE && border.info.hasNoneStyle === true)) {
        return '';
    }
    let out: string = tokens[side];
    const none: boolean = border.info.hasNoneStyle === true;
    if (checkCellBorders(cell, side) && none) {
        out += w.m.section.buildBorder(w, rowEffectiveBorder(row, side === 'top' || side === 'bottom' ? 'horizontal' : 'vertical').info, true);
    } else if (!none) {
        out += w.m.section.buildBorder(w, border.info, true);
    } else if (!useRowBorders) {
        out += w.m.section.buildBorder(w, rowEffectiveBorder(row, side).info, true);
    }
    return out;
}

/**
 * Builds the table cell borders (`\clbrdrt` ..., diagonals).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TableCell} cell - The cell.
 * @param {boolean} useRowBorders - True when the cell has no border and the row borders are written.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTCellBorders(w: _RtfWriter, cell: TableCell, useRowBorders: boolean): string {
    let out: string = '';
    out += buildTCellSideBorder(w, cell, 'top', useRowBorders);
    out += buildTCellSideBorder(w, cell, 'bottom', useRowBorders);
    out += buildTCellSideBorder(w, cell, 'left', useRowBorders);
    out += buildTCellSideBorder(w, cell, 'right', useRowBorders);
    const borders: Borders = cell.cellFormat.borders;
    if (borders.diagonalDown.borderType !== BorderStyle.None) {
        out += '\\cldglu';
        out += w.m.section.buildBorder(w, wrapBorder(borders.diagonalDown, false).info, true);
    }
    if (borders.diagonalUp.borderType !== BorderStyle.None) {
        out += '\\cldgll';
        out += w.m.section.buildBorder(w, wrapBorder(borders.diagonalUp, false).info, true);
    }
    return out;
}

/**
 * Builds the table cell: the body items of the cell and the cell end token.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TableCell} cell - The table cell.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTableCell(w: _RtfWriter, cell: TableCell): string {
    let out: string = w.buildBodyItems(cell);
    out += w.tableNestedLevel > 1 ? '{\\nestcell}' : '{\\cell}';
    out += '\r\n';
    return out;
}

/**
 * Builds the padding tokens of a row (`\trpaddl` ...) or of a cell (`\clpadl` ...).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paddings} paddings - The paddings.
 * @param {boolean} isRow - True for the paddings of a row, false for the paddings of a cell.
 * @returns {string} The RTF text.
 * @private
 */
export function buildPadding(w: _RtfWriter, paddings: Paddings, isRow: boolean): string {
    void w;
    let out: string = '';
    const paddingToken: string = '\\' + (isRow ? 'trpadd' : 'clpad');
    let isPaddingDefined: boolean = false;
    // Special case: in the RTF files "clpadt" is the cell left padding and "clpadl" the cell top padding.
    const sides: Array<[number, string, number]> = [
        [Paddings.LeftKey, isRow ? 'l' : 't', paddings.left], [Paddings.TopKey, isRow ? 't' : 'l', paddings.top],
        [Paddings.BottomKey, 'b', paddings.bottom], [Paddings.RightKey, 'r', paddings.right]
    ];
    for (let i: number = 0; i < sides.length; i++) {
        if ((!OPTIMIZE_RTF_FILE_SIZE && paddings.hasKey(sides[i][0])) || (paddings.hasKey(sides[i][0]) && sides[i][2] !== 0)) {
            out += paddingToken + sides[i][1];
            out += String(toTwips(sides[i][2]));
            isPaddingDefined = true;
        }
    }
    if (isPaddingDefined) {
        if (isRow) {
            // Units for \trpaddl, \trpaddt, \trpaddb, \trpaddr - twips.
            out += '\\trpaddfl3\\trpaddft3\\trpaddfb3\\trpaddfr3';
        } else {
            // Units for \clpadl, \clpadr, \clpadt, \clpadb - twips.
            out += '\\clpadfl3\\clpadft3\\clpadfb3\\clpadfr3';
        }
    }
    return out;
}

/**
 * Builds the vertical alignment of a cell.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TableCellVerticalAlignment} alignment - The alignment.
 * @returns {string} The RTF text.
 * @private
 */
export function buildVertAlignment(w: _RtfWriter, alignment: TableCellVerticalAlignment): string {
    void w;
    if (alignment === TableCellVerticalAlignment.Top) {
        return '\\clvertalt';
    } else if (alignment === TableCellVerticalAlignment.Center) {
        return '\\clvertalc';
    } else if (alignment === TableCellVerticalAlignment.Bottom) {
        return '\\clvertalb';
    }
    return '';
}

/**
 * Checks whether the cell has a neighbour on the side (a previous / next row, a previous / next cell).
 *
 * @param {TableCell} cell - The cell.
 * @param {CellSide} borderType - The side of the border.
 * @returns {boolean} True when the cell has a neighbour on that side.
 * @private
 */
export function checkCellBorders(cell: TableCell, borderType: CellSide): boolean {
    const row: TableRow = cell.ownerRow;
    switch (borderType) {
    case 'top':
        return row.getRowIndex() > 0;
    case 'bottom':
        return row.nextSibling !== undefined;
    case 'left':
        return cell.getCellIndex() > 0;
    case 'right':
        return cell.nextSibling !== undefined;
    default:
        return false;
    }
}
