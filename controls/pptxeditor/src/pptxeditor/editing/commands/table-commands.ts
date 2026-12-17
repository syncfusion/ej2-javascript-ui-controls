/**
 * Table commands (plan group 7): add a table, edit a cell's text, add or remove rows and columns, set a row height.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * All are JSON, id-addressed and one history step. Structure follows PowerPoint's rules, which the library implements: a
 * new row or column copies its neighbour, and removing the last row or column removes the whole table.
 */

import { Presentation, Shape, Slide, Table } from '@syncfusion/ej2-pptx';
import { Command, CommandHandler, JsonObject } from './command-types';
import { applyTextEdit, readTextEditArgs } from './text-commands';

/** Command type that adds a table. @private */
export const TABLE_ADD: string = 'table.add';
/** Command type that edits the text of one cell. @private */
export const TABLE_CELL_EDIT: string = 'table.cellEdit';
/** Command type that changes the rows or columns of a table. @private */
export const TABLE_STRUCTURE: string = 'table.structure';
/** Command type that sets a row height. @private */
export const TABLE_ROW_HEIGHT: string = 'table.rowHeight';

/**
 * Operations of {@link TABLE_STRUCTURE}.
 *
 * @private
 */
export type TableOp = 'insertRowAbove' | 'insertRowBelow' | 'insertColumnLeft' | 'insertColumnRight' | 'deleteRow' | 'deleteColumn';

/**
 * Builds a `table.add` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {number} rows - Row count
 * @param {number} columns - Column count
 * @param {TableBounds} bounds - Frame in points
 * @returns {Command} The command
 * @private
 */
export function createAddTableCommand(
    id: string, clientId: string, slideId: string, rows: number, columns: number, bounds: TableBounds
): Command {
    const args: JsonObject = { rows, columns, x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: TABLE_ADD, target: {}, args };
}

/**
 * Frame of a table in points.
 *
 * @private
 */
export interface TableBounds {
    /** Left. */
    readonly x: number;
    /** Top. */
    readonly y: number;
    /** Width. */
    readonly width: number;
    /** Height. */
    readonly height: number;
}

/**
 * Handler for {@link TABLE_ADD}.
 *
 * @private
 */
export const addTableHandler: CommandHandler = {
    type: TABLE_ADD,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (): string => 'Insert table',
    apply: (presentation: Presentation, command: Command): void => {
        const raw: Command['args'] = command.args;
        if (raw === null || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.rows !== 'number' || typeof raw.columns !== 'number') {
            throw new Error('table.add needs rows and columns.');
        }
        if (raw.rows < 1 || raw.columns < 1 || raw.rows > 100 || raw.columns > 50) {
            throw new Error('A table has 1 to 100 rows and 1 to 50 columns.');
        }
        findTableSlide(presentation, command.scope.id).shapes.addTable({
            rows: raw.rows, columns: raw.columns,
            bounds: { x: Number(raw.x), y: Number(raw.y), width: Number(raw.width), height: Number(raw.height) }
        });
    }
};

/**
 * Builds a `table.cellEdit` command: the same edit as `text.edit`, inside one cell.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Table shape id
 * @param {number} row - Row
 * @param {number} column - Column
 * @param {number} para - Start paragraph
 * @param {number} offset - Start offset
 * @param {JsonObject} edit - Edit arguments as for `text.edit` (endPara, endOffset, text, paragraphBreak)
 * @returns {Command} The command
 * @private
 */
export function createCellEditCommand(
    id: string, clientId: string, slideId: string, shapeId: string, row: number, column: number, para: number, offset: number,
    edit: JsonObject
): Command {
    return {
        id, clientId, scope: { kind: 'slide', id: slideId }, type: TABLE_CELL_EDIT, target: { shapeId, para, offset },
        args: { row, column, ...edit }
    };
}

/**
 * Handler for {@link TABLE_CELL_EDIT}.
 *
 * @private
 */
export const cellEditHandler: CommandHandler = {
    type: TABLE_CELL_EDIT,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (command: Command): string => {
        const raw: Command['args'] = command.args;
        return raw && typeof raw === 'object' && !Array.isArray(raw) && raw.paragraphBreak ? 'New paragraph' : raw && typeof raw === 'object' &&
            !Array.isArray(raw) && raw.text ? 'Typing' : 'Delete';
    },
    apply: (presentation: Presentation, command: Command): void => {
        const raw: Command['args'] = command.args;
        const shapeId: string | undefined = command.target.shapeId;
        if (shapeId === undefined || command.target.para === undefined || command.target.offset === undefined ||
            raw === null || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.row !== 'number' || typeof raw.column !== 'number') {
            throw new Error('table.cellEdit needs a table, a cell and a position.');
        }
        const table: Table = findTable(presentation, command.scope.id, shapeId);
        applyTextEdit(table.getCell(raw.row, raw.column).textBody, command.target.para, command.target.offset, readTextEditArgs(raw));
    }
};

/**
 * Builds a `table.structure` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Table shape id
 * @param {TableOp} op - Operation
 * @param {number} index - Row or column the operation is relative to
 * @returns {Command} The command
 * @private
 */
export function createTableStructureCommand(
    id: string, clientId: string, slideId: string, shapeId: string, op: TableOp, index: number
): Command {
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: TABLE_STRUCTURE, target: { shapeId }, args: { op, index } };
}

/**
 * Handler for {@link TABLE_STRUCTURE}. Deleting the last row or column removes the table, as in PowerPoint.
 *
 * @private
 */
export const tableStructureHandler: CommandHandler = {
    type: TABLE_STRUCTURE,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (command: Command): string => {
        const raw: Command['args'] = command.args;
        const op: unknown = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw.op : undefined;
        return typeof op === 'string' && op.indexOf('delete') === 0 ? 'Delete table cells' : 'Insert table cells';
    },
    apply: (presentation: Presentation, command: Command): void => {
        const raw: Command['args'] = command.args;
        const shapeId: string | undefined = command.target.shapeId;
        if (shapeId === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.op !== 'string' ||
            typeof raw.index !== 'number') {
            throw new Error('table.structure needs a table, an operation and an index.');
        }
        const table: Table = findTable(presentation, command.scope.id, shapeId);
        const index: number = raw.index;
        switch (raw.op) {
        case 'insertRowAbove': table.insertRowAt(index, { formatFrom: 'next' }); break;
        case 'insertRowBelow': table.insertRowAt(index + 1, { formatFrom: 'previous' }); break;
        case 'insertColumnLeft': table.insertColumnAt(index, { formatFrom: 'next' }); break;
        case 'insertColumnRight': table.insertColumnAt(index + 1, { formatFrom: 'previous' }); break;
        case 'deleteRow': table.rows.removeAt(index); break;
        case 'deleteColumn': table.columns.removeAt(index); break;
        default: throw new Error('Unknown table operation ' + raw.op + '.');
        }
    }
};

/**
 * Builds a `table.rowHeight` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Table shape id
 * @param {number} row - Row
 * @param {number} height - Height in points
 * @returns {Command} The command
 * @private
 */
export function createRowHeightCommand(
    id: string, clientId: string, slideId: string, shapeId: string, row: number, height: number
): Command {
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: TABLE_ROW_HEIGHT, target: { shapeId }, args: { row, height } };
}

/**
 * Handler for {@link TABLE_ROW_HEIGHT}: a row grows to hold its wrapped text (folded into the edit that caused it).
 *
 * @private
 */
export const rowHeightHandler: CommandHandler = {
    type: TABLE_ROW_HEIGHT,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (): string => 'Row height',
    apply: (presentation: Presentation, command: Command): void => {
        const raw: Command['args'] = command.args;
        const shapeId: string | undefined = command.target.shapeId;
        if (shapeId === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.row !== 'number' ||
            typeof raw.height !== 'number' || !isFinite(raw.height) || raw.height < 0) {
            throw new Error('table.rowHeight needs a table, a row and a height.');
        }
        const table: Table = findTable(presentation, command.scope.id, shapeId);
        table.rows[raw.row].height = raw.height;
        // The frame is as tall as its rows (a taller row makes a taller table, as in PowerPoint).
        table.height = table.rowHeights.reduce((sum: number, h: number): number => sum + h, 0);
    }
};

/**
 * Layout facts of a table.
 *
 * @private
 */
export interface TableFacts {
    /** Stored row heights in points. */
    readonly rowHeights: number[];
    /** Column count. */
    readonly columns: number;
}

/**
 * Reads the layout facts the editor needs of a table: stored row heights and the row and column counts.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @returns {TableFacts | undefined} The facts, or undefined when the shape is no table
 * @private
 */
export function readTableFacts(
    presentation: Presentation, slideId: string, shapeId: string
): TableFacts | undefined {
    const shape: Shape | undefined = findTableSlide(presentation, slideId).shapes.getById(shapeId);
    if (!shape || shape.kind !== 'table') {
        return undefined;
    }
    const table: Table = shape as Table;
    return { rowHeights: table.rowHeights.slice(), columns: table.columnCount };
}

/**
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @returns {Slide} The slide
 */
function findTableSlide(presentation: Presentation, slideId: string): Slide {
    for (let i: number = 0; i < presentation.slides.length; i++) {
        if (presentation.slides[i].partName === slideId) {
            return presentation.slides[i];
        }
    }
    throw new Error('Slide ' + slideId + ' was not found.');
}

/**
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @returns {Table} The table
 */
function findTable(presentation: Presentation, slideId: string, shapeId: string): Table {
    const shape: Shape | undefined = findTableSlide(presentation, slideId).shapes.getById(shapeId);
    if (!shape || shape.kind !== 'table') {
        throw new Error('Shape ' + shapeId + ' is not a table.');
    }
    return shape as Table;
}
