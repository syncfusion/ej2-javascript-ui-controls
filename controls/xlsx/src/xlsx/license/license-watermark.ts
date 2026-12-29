/**
 * Trial-license marks applied on save when `validateLicense('xlsx')` fails.
 *
 * Same gate as `document.save` in ej2-docx. `Workbook.save` imports this module
 * directly, so the marks survive tree shaking (the package is `sideEffects: false`).
 * It takes a `LicenseWatermarkTarget`, not `Workbook`, to keep that import acyclic.
 *
 * Built only from public worksheet features: cells, merge, hyperlinks, rich
 * text, `addSheet` and sheet protection.
 * - every worksheet: a notice row after the used range (merged A:T, linked);
 *   a sheet with a pivot table gets no notice row
 * - an appended "Evaluation Warning" sheet with the same notice, protected
 *
 * @private
 */

import { formatA1, formatA1Range, parseA1Range } from '../address/cell-address';
import { secureRandomBytes } from '../core/encryption-adapter';
import { Worksheet } from '../workbook/worksheet';
import { LicenseMessageText, licenseMessageHtml, licenseMessageText } from './license-message';

/** Warning sheet tab title. */
const EVALUATION_SHEET_NAME: string = 'Evaluation Warning';

/** Link blue and warning red used by the notice. */
const NOTICE_BLUE_RGB: string = 'FF0563C1';
const NOTICE_RED_RGB: string = 'FFFF0000';

/** Last column of the merged notice (T on content sheets, S on the warning sheet). */
const NOTICE_END_COL: number = 20;
const WARNING_END_COL: number = 19;

/** Excel's default column width, in characters, for a column with no width set. */
const DEFAULT_COLUMN_WIDTH: number = 8.43;

/** Bold Calibri characters per column-width character at 11 pt (Excel fits about 1.3; kept lower so text is never cut off). */
const CHARS_PER_WIDTH_AT_11PT: number = 1.15;

/** Line height, as a multiple of the font size in points. */
const LINE_HEIGHT_FACTOR: number = 1.3;

/**
 * The part of `Workbook` the trial marks use.
 *
 * @private
 */
export interface LicenseWatermarkTarget {
    readonly worksheets: ReadonlyArray<Worksheet>;
    activeSheet: Worksheet;
    sheet(index: number): Worksheet;
    addSheet(name?: string): Worksheet;
}

/**
 * Stamp trial marks before worksheet flush. No-op when the warning sheet
 * is already present (idempotent re-save). The notice is the license
 * message from ej2-base, so it says why the license failed.
 *
 * @param {LicenseWatermarkTarget} workbook - Workbook being saved.
 * @returns {void} Nothing.
 * @private
 */
export function applyLicenseWatermark(workbook: LicenseWatermarkTarget): void {
    if (hasEvaluationSheet(workbook)) {
        return;
    }
    // A cell holds one hyperlink: the first link is clickable, later links show their address.
    const message: LicenseMessageText = licenseMessageText(licenseMessageHtml(), 1);
    const count: number = workbook.worksheets.length;
    for (let i: number = 0; i < count; i += 1) {
        const sheet: Worksheet = workbook.sheet(i);
        if (sheet.kind !== 'worksheet') {
            continue;
        }
        // A notice row would sit outside a pivot range and break its layout.
        if (sheet.pivotTables.count === 0) {
            stampNoticeRow(sheet, message, false);
        }
    }
    const warning: Worksheet = workbook.addSheet(uniqueSheetName(workbook, EVALUATION_SHEET_NAME));
    stampNoticeRow(warning, message, true);
    warning.protect(randomPassword());
    workbook.activeSheet = warning;
}

function hasEvaluationSheet(workbook: LicenseWatermarkTarget): boolean {
    return workbook.worksheets.some((sheet: Worksheet): boolean => sheet.name.indexOf(EVALUATION_SHEET_NAME) === 0);
}

function uniqueSheetName(workbook: LicenseWatermarkTarget, base: string): string {
    const taken: string[] = workbook.worksheets.map((sheet: Worksheet): string => sheet.name);
    let name: string = base;
    for (let n: number = 2; taken.indexOf(name) >= 0; n += 1) {
        name = `${base} ${n}`;
    }
    return name;
}

/**
 * Notice cell on the row after the used range (content sheets) or row 10
 * (warning sheet): merged, wrapped, linked to the first link, red bold text
 * with blue link text.
 *
 * @param {Worksheet} sheet - Sheet to stamp.
 * @param {LicenseMessageText} message - Notice text and link ranges.
 * @param {boolean} warningSheet - True for the evaluation sheet layout.
 * @returns {void} Nothing.
 */
function stampNoticeRow(sheet: Worksheet, message: LicenseMessageText, warningSheet: boolean): void {
    const row: number = warningSheet ? 10 : noticeRow(sheet);
    const endCol: number = warningSheet ? WARNING_END_COL : NOTICE_END_COL;
    const text: string = message.text;
    const cell: ReturnType<Worksheet['cell']> = sheet.cell(row, 1);
    cell.value = text;
    sheet.range(formatA1Range({ startRow: row, startCol: 1, endRow: row, endCol })).merge();
    if (message.firstUrl !== undefined) {
        sheet.hyperlinks.add(formatA1(row, 1), message.firstUrl, text, message.firstUrl, 'url');
    }
    const size: number = warningSheet ? 14 : 12;
    cell.style = { alignment: { vertical: 'top', wrapText: true } };
    // After hyperlinks.add: it rewrites the cell as plain display text.
    const font: (rgb: string) => { name: string; size: number; bold: boolean; color: { rgb: string } } =
        (rgb: string) => ({ name: 'Calibri', size, bold: true, color: { rgb } });
    let next: number = 0;
    for (const link of message.linkRanges) {
        if (link.start > next) {
            cell.richText.characters(next, link.start - 1).font = font(NOTICE_RED_RGB);
        }
        cell.richText.characters(link.start, link.end).font = font(NOTICE_BLUE_RGB);
        next = link.end + 1;
    }
    if (next < text.length) {
        cell.richText.characters(next, text.length - 1).font = font(NOTICE_RED_RGB);
    }
    sheet.setRowHeight(row, noticeRowHeight(sheet, text, endCol, size));
}

/**
 * Row height, in points, that shows the whole wrapped notice across the
 * merged columns.
 *
 * @param {Worksheet} sheet - Sheet holding the notice.
 * @param {string} text - Notice text.
 * @param {number} endCol - Last merged column.
 * @param {number} size - Font size in points.
 * @returns {number} Row height in points.
 */
function noticeRowHeight(sheet: Worksheet, text: string, endCol: number, size: number): number {
    let width: number = 0;
    for (let col: number = 1; col <= endCol; col += 1) {
        const set: number = sheet.getColumnWidth(col);
        width += set > 0 ? set : DEFAULT_COLUMN_WIDTH;
    }
    const charsPerLine: number = Math.max(1, Math.floor(width * CHARS_PER_WIDTH_AT_11PT * 11 / size));
    const lines: number = Math.max(1, Math.ceil(text.length / charsPerLine));
    return Math.ceil(lines * size * LINE_HEIGHT_FACTOR) + 4;
}

/** First row after the used range whose A:T span does not touch a merge. */
function noticeRow(sheet: Worksheet): number {
    const last: number | undefined = sheet.lastRow;
    let row: number = last === undefined ? 1 : last + 1;
    const merges: ReadonlyArray<string> = sheet.mergedCells.list();
    const touches: (r: number) => boolean = (r: number): boolean => merges.some((ref: string): boolean => {
        const m: ReturnType<typeof parseA1Range> = parseA1Range(ref);
        return r >= m.startRow && r <= m.endRow && m.startCol <= NOTICE_END_COL;
    });
    while (touches(row)) {
        row += 1;
    }
    return row;
}

/** Random 32-hex-digit sheet password, never retained. */
function randomPassword(): string {
    const bytes: Uint8Array = secureRandomBytes(16);
    let text: string = '';
    for (let i: number = 0; i < bytes.length; i += 1) {
        // eslint-disable-next-line security/detect-object-injection -- index into a local byte array
        text += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    }
    return text;
}
