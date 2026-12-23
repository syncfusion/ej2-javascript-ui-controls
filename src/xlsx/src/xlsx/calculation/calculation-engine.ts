/**
 * Adapter between the workbook model and the `@syncfusion/ej2-calculate` engine.
 *
 * Calculation is explicit: nothing here runs while a workbook is loaded or saved.
 * Each run builds a fresh engine fed only from used cells, so edits made after an
 * earlier calculation are always seen by the next one.
 *
 * Citations: ECMA-376-1 §18.3.1.4 `c`, §18.3.1.40 `f`, §18.3.1.96 `v`.
 *
 * @private
 */

import { Calculate, ICalculateHost } from '@syncfusion/ej2-calculate';
import { CellModel, modelToCellValue } from '../cell/cell-model';
import { CellValue, KNOWN_CELL_ERROR_CODES } from '../cell/types';
import { WorksheetImpl } from '../workbook/worksheet';

/** A name defined in the workbook, as plain text. */
export interface CalculationName {
    readonly name: string;
    readonly content: string;
    /** Zero-based sheet index when the name is sheet-scoped. */
    readonly sheetIndex?: number;
}

/** Cell coordinates (1-based) on a sheet. */
export interface CalculationTarget {
    readonly sheet: WorksheetImpl;
    readonly row: number;
    readonly col: number;
}

const CIRCULAR_ERROR = '#VALUE!';

function isFormulaModel(model: CellModel | undefined): model is CellModel {
    return model !== undefined && model.formula !== undefined &&
        (model.formula.type === 'normal' || model.formula.type === undefined) &&
        model.formula.expression.length > 0 && model.formula.expression.indexOf('[') < 0;
}

function toEngineText(value: CellValue): string {
    if (value === null) {
        return '';
    }
    if (typeof value === 'boolean') {
        return value ? 'TRUE' : 'FALSE';
    }
    if (typeof value === 'object') {
        return value.code;
    }
    return String(value);
}

/**
 * Map an engine result to a cell value. Excel error tokens become errors;
 * `TRUE`/`FALSE` become booleans; numeric text becomes a number.
 *
 * @param {string | number} result - Engine result.
 * @returns {CellValue} - The typed value.
 */
export function mapEngineResult(result: string | number): CellValue {
    if (typeof result === 'number') {
        return Number.isFinite(result) ? result : { type: 'error', code: '#NUM!' };
    }
    const text = result == null ? '' : String(result);
    if (KNOWN_CELL_ERROR_CODES.has(text)) {
        return { type: 'error', code: text };
    }
    if (text === 'TRUE' || text === 'FALSE') {
        return text === 'TRUE';
    }
    if (text.length > 0 && text.trim() === text && Number.isFinite(Number(text))) {
        return Number(text);
    }
    return text;
}

/**
 * Replace defined names in formula text with their content, leaving string
 * literals, sheet-qualified references and function names untouched.
 *
 * @param {string} formula - Formula text.
 * @param {Object} nameMap - Upper-cased name to content.
 * @returns {string} - Formula text with names expanded.
 */
function expandNames(formula: string, nameMap: { [name: string]: string }): string {
    return formula.replace(/"(?:[^"]|"")*"|('(?:[^']|'')+'|[A-Za-z_][\w.]*)!|([A-Za-z_\\][\w.]*)(\()?/g,
        (m: string, _sheet: string, word: string, paren: string): string => {
            if (word === undefined || paren !== undefined) {
                return m;
            }
            const content = nameMap[word.toUpperCase()];
            return content === undefined || !Object.prototype.hasOwnProperty.call(nameMap, word.toUpperCase()) ? m : content;
        });
}

/**
 * Calculates the formula cells of the given sheets/targets and returns the
 * results keyed by sheet, without writing them.
 *
 * @param {WorksheetImpl[]} sheets - All worksheets of the workbook (reference scope).
 * @param {CalculationName[]} names - Defined names.
 * @param {CalculationTarget[]} targets - Formula cells to calculate.
 * @returns {Array<{ target: CalculationTarget, value: CellValue }>} - Results.
 */
export function calculateTargets(
    sheets: WorksheetImpl[],
    names: ReadonlyArray<CalculationName>,
    targets: ReadonlyArray<CalculationTarget>
): Array<{ target: CalculationTarget; value: CellValue }> {
    const sheetById: { [id: string]: WorksheetImpl } = {};
    const memo: { [key: string]: string } = {};
    const active: { [key: string]: boolean } = {};
    let engine: Calculate;
    const nameMaps: { [sheetIndex: number]: { [name: string]: string } } = {};

    const compute = (sheet: WorksheetImpl, id: number, row: number, col: number, formula: string): string => {
        const sheetPos = sheets.indexOf(sheet);
        let nameMap = nameMaps[sheetPos];
        if (nameMap === undefined) {
            nameMap = {};
            for (const n of names) {
                if (n.sheetIndex === undefined) {
                    nameMap[n.name.toUpperCase()] = n.content;
                }
            }
            for (const n of names) {
                if (n.sheetIndex === sheetPos) {
                    nameMap[n.name.toUpperCase()] = n.content;
                }
            }
            nameMaps[sheetPos] = nameMap;
        }
        const key = id + '|' + row + '|' + col;
        if (memo[key] !== undefined) {
            return memo[key];
        }
        if (active[key]) {
            return CIRCULAR_ERROR;
        }
        active[key] = true;
        const previousGrid = engine.grid;
        let text: string;
        try {
            engine.grid = sheet;
            text = toEngineText(mapEngineResult(engine.computeFormula('=' + expandNames(formula, nameMap))));
        } catch (e) {
            text = CIRCULAR_ERROR;
        }
        engine.grid = previousGrid;
        active[key] = false;
        memo[key] = text;
        return text;
    };

    const host: ICalculateHost = {
        getValueRowCol: (id: number, row: number, col: number): string => {
            const sheet = sheetById[String(id)];
            if (sheet === undefined) {
                return '';
            }
            const model = sheet.getCellModel(row, col);
            if (isFormulaModel(model)) {
                return compute(sheet, id, row, col, model.formula.expression);
            }
            if (model === undefined) {
                return '';
            }
            return toEngineText(modelToCellValue(model, (i: number): string => sheet.resolveSharedString(i)));
        },
        getSheetInfo: () => sheets.map((s: WorksheetImpl, index: number) => ({
            visibleName: s.name, sheet: 'Sheet' + engine.getSheetId(s), index
        })),
        getModuleName: (): string => 'workbook'
    };

    engine = new Calculate(host);
    const results: Array<{ target: CalculationTarget; value: CellValue }> = [];
    try {
        const family = engine.createSheetFamilyID();
        for (const sheet of sheets) {
            engine.registerGridAsSheet(sheet.name, sheet, family);
            sheetById[String(engine.getSheetId(sheet))] = sheet;
        }
        for (const target of targets) {
            const model = target.sheet.getCellModel(target.row, target.col);
            if (!isFormulaModel(model)) {
                continue;
            }
            const id = engine.getSheetId(target.sheet);
            const text = compute(target.sheet, id, target.row, target.col, model.formula.expression);
            results.push({ target, value: mapEngineResult(text) });
        }
    } finally {
        engine.destroy();
    }
    return results;
}

/**
 * Calculates the targets and stores each result as the cell's cached value.
 *
 * @param {WorksheetImpl[]} sheets - All worksheets of the workbook.
 * @param {CalculationName[]} names - Defined names.
 * @param {CalculationTarget[]} targets - Formula cells to calculate.
 * @returns {void}
 */
export function applyCalculation(
    sheets: WorksheetImpl[],
    names: ReadonlyArray<CalculationName>,
    targets: ReadonlyArray<CalculationTarget>
): void {
    for (const r of calculateTargets(sheets, names, targets)) {
        r.target.sheet.storeCalculatedValue(r.target.row, r.target.col, r.value);
    }
}
