/**
 * Worksheet CSV export.
 *
 * CSV is not an OOXML format: nothing in the package is read or written by this
 * module. It is a read-only projection of the in-memory worksheet model, reached
 * only through `Workbook.save` and `Worksheet.save`.
 *
 * Citations: docs/specs/csv-export.md; RFC 4180 (quoting); XlsIO
 * `WorksheetImpl.SaveAsInternal` (functional reference only).
 */

import { validateLicense } from '@syncfusion/ej2-base';
import { CellRange } from '../address/cell-address';
import { formatNumberText } from '../cell/number-format-text';
import { CellValue, isCellError } from '../cell/types';
import { InvalidCsvExportError } from '../core/errors';
import { writeBytesToPath } from '../core/node-fs';
import { encodeUtf8 } from '../core/xml/minimal-xml';

/**
 * Options for `Workbook.save`.
 */
export interface WorkbookSaveOptions {
    /**
     * The format to save when no file path is given: `'xlsx'` (the default) or
     * `'csv'`. With a file path the extension chooses the format, and a `format`
     * that disagrees with it throws `InvalidArgumentError`.
     */
    readonly format?: 'xlsx' | 'csv';
    /**
     * The single-character field separator written between CSV values, such as
     * `';'` or `'\t'`. Default `','`. It applies only to CSV: passing it when the
     * format is XLSX throws `InvalidArgumentError`. An empty value, more than one
     * character, or a line break throws `InvalidCsvExportError`.
     */
    readonly delimiter?: string;
}

/**
 * Options for `Worksheet.save`, with or without a file path.
 */
export interface WorksheetSaveOptions {
    /**
     * The single-character field separator written between CSV values, such as
     * `';'` or `'\t'`. Default `','`. An empty value, more than one character, or a
     * line break throws `InvalidCsvExportError`.
     */
    readonly delimiter?: string;
}

/** The text qualifier. Fixed: fields that need quoting are wrapped in it and embedded quotes are doubled. */
const QUOTE: string = '"';

/** The record separator written after every record. Fixed. */
const NEWLINE: string = '\r\n';

/** The separator used when `delimiter` is not given. */
const DEFAULT_DELIMITER: string = ',';

/** Largest rectangle (rows x columns) a single export may cover. */
const MAX_CSV_EXPORT_CELLS: number = 25000000;

/**
 * Trial notice written before and after the data of an unlicensed CSV export
 * (the same sentence the .NET library writes into its CSV output).
 */
const CSV_TRIAL_NOTICE: string = 'Created with a trial version of Syncfusion Excel library or registered the wrong key ' +
    'in your application. Go to www.syncfusion.com/account/claim-license-key to obtain the valid key.';

/** Appended to the error thrown when a CSV path save has no Node.js filesystem (browsers). */
const CSV_BROWSER_HINT: string = 'To save CSV in a browser, call save() without a file path to get the CSV bytes, ' +
    'then create a Blob from them.';

/**
 * Narrow view of a worksheet used by the exporter.
 *
 * @private
 */
export interface CsvExportHost {
    /** Bounds of cells holding a value or a formula, or `undefined` when there are none. */
    cellBounds(): CellRange | undefined;
    /** Whether any cell exists in the row. */
    hasRowCells(row: number): boolean;
    /** The cell's value and number format, or `undefined` when no cell exists. */
    readCell(row: number, col: number): { value: CellValue; numberFormat: string | undefined } | undefined;
    date1904(): boolean;
}

function resolveDelimiter(value: unknown): string {
    if (value === undefined) {
        return DEFAULT_DELIMITER;
    }
    if (typeof value !== 'string' || value.length !== 1 || value === '\r' || value === '\n') {
        throw new InvalidCsvExportError('CSV option "delimiter" must be a single character other than CR or LF');
    }
    if (value === QUOTE) {
        throw new InvalidCsvExportError('CSV option "delimiter" cannot be the quote character (")');
    }
    return value;
}

function quoteField(text: string, delimiter: string): string {
    const needsQuotes: boolean = text.indexOf(delimiter) >= 0 || text.indexOf(QUOTE) >= 0 ||
        text.indexOf('\r') >= 0 || text.indexOf('\n') >= 0;
    if (!needsQuotes) {
        return text;
    }
    return QUOTE + text.split(QUOTE).join(QUOTE + QUOTE) + QUOTE;
}

function fieldText(host: CsvExportHost, row: number, col: number, delimiter: string): string {
    const cell: { value: CellValue; numberFormat: string | undefined } | undefined = host.readCell(row, col);
    if (cell === undefined || cell.value === null) {
        return '';
    }
    const value: CellValue = cell.value;
    if (typeof value === 'number') {
        return quoteField(formatNumberText(value, cell.numberFormat, host.date1904()), delimiter);
    }
    if (typeof value === 'boolean') {
        return value ? 'True' : 'False';
    }
    if (isCellError(value)) {
        return quoteField(value.code, delimiter);
    }
    return quoteField(value, delimiter);
}

/**
 * Convert a worksheet to CSV text. Read-only: never creates cells or marks the
 * workbook changed. Covers the bounds of the cells that hold a value or a formula.
 *
 * @param {CsvExportHost} host - Worksheet view.
 * @param {string} delimiter - Validated field separator.
 * @returns {string} - CSV text; empty when there is nothing to export.
 * @throws InvalidCsvExportError when the exported rectangle exceeds the limit
 */
function exportCsv(host: CsvExportHost, delimiter: string): string {
    const bounds: CellRange | undefined = host.cellBounds();
    if (bounds === undefined) {
        return '';
    }
    const rowCount: number = bounds.endRow - bounds.startRow + 1;
    const colCount: number = bounds.endCol - bounds.startCol + 1;
    if (rowCount * colCount > MAX_CSV_EXPORT_CELLS) {
        throw new InvalidCsvExportError(
            `CSV export covers ${rowCount * colCount} cells; the limit is ${MAX_CSV_EXPORT_CELLS}.`);
    }
    const records: string[] = [];
    for (let row: number = bounds.startRow; row <= bounds.endRow; row += 1) {
        if (!host.hasRowCells(row)) {
            records.push('');
            continue;
        }
        const fields: string[] = [];
        for (let col: number = bounds.startCol; col <= bounds.endCol; col += 1) {
            fields.push(fieldText(host, row, col, delimiter));
        }
        records.push(fields.join(delimiter));
    }
    return records.join(NEWLINE) + NEWLINE;
}

/**
 * Validate save options and build the UTF-8 CSV bytes of a worksheet. This is the
 * single place `Workbook.save` and `Worksheet.save` produce CSV, with or without a
 * file path: the delimiter is validated, the exporter runs, a trial notice is added
 * when the licence is not valid, and the text is encoded as UTF-8 (no byte order mark).
 *
 * @param {CsvExportHost} host - Worksheet view.
 * @param {WorksheetSaveOptions | undefined} options - Save options; only `delimiter` is read.
 * @returns {Uint8Array} - The CSV file bytes.
 * @throws InvalidCsvExportError when the delimiter is invalid or the sheet is too large
 * @private
 */
export function saveCsvBytes(host: CsvExportHost, options: WorksheetSaveOptions | undefined): Uint8Array {
    if (options !== undefined && options !== null && typeof options !== 'object') {
        throw new InvalidCsvExportError('Save options must be an object');
    }
    const delimiter: string = resolveDelimiter(options === undefined || options === null ? undefined : options.delimiter);
    let text: string = exportCsv(host, delimiter);
    if (!validateLicense('xlsx')) {
        const notice: string = quoteField(CSV_TRIAL_NOTICE, delimiter) + NEWLINE;
        text = notice + text + notice;
    }
    return encodeUtf8(text);
}

/**
 * Export a worksheet to a UTF-8 CSV file.
 *
 * @param {CsvExportHost} host - Worksheet view.
 * @param {string} filePath - Destination path.
 * @param {WorksheetSaveOptions | undefined} options - Save options; only `delimiter` is read.
 * @returns {Promise<void>} - Resolves when the file is written.
 * @throws InvalidCsvExportError when the delimiter is invalid
 * @throws IoError when the file cannot be written
 * @private
 */
export async function writeCsvFile(
    host: CsvExportHost, filePath: string, options: WorksheetSaveOptions | undefined): Promise<void> {
    const bytes: Uint8Array = saveCsvBytes(host, options);
    await writeBytesToPath(filePath, bytes, 'save(filePath)', 'CSV', CSV_BROWSER_HINT);
}
