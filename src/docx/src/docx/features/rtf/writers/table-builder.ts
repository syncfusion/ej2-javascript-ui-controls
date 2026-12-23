/* eslint-disable security/detect-object-injection -- integer indexes into the cell and frame lists this module builds */
import { Body } from '../../document/document';
import { WordDocument } from '../../document/document';
import { Table, TableCell, TableRow } from '../../tables/index';
import { _RtfFrame, _RtfTableState } from '../state/table-state';
import { _applyCellDef, _applyRowDef, _finishTable, _positioningKey, _RtfTableModel } from './table-writer';

/** The deepest table nesting that is built (Word allows 64; the document model is slow beyond a few levels). */
const MAX_TABLE_DEPTH: number = 8;

/**
 * Builds tables as the rows and cells are read. A table is built detached and added to its body when it closes, as in
 * the reference: it closes when a paragraph that is not in it, a section break or the end of the document follows.
 * Nested tables are attached to the cell that holds them when they close.
 *
 * @private
 */
export class _RtfTableBuilder {
    private depthReported: boolean = false;
    /** The words' state: frames, nesting depth and flags. */
    readonly state: _RtfTableState = new _RtfTableState();
    private readonly doc: WordDocument;
    private readonly place: (body: Body, table: Table) => void;
    private readonly warn: (message: string) => void;
    /** The tables being built, the outermost first. */
    private readonly open: _RtfTableModel[] = [];
    /** The body the outermost table is added to. */
    private anchor: Body | undefined = undefined;

    /**
     * @param {WordDocument} doc - The document the tables belong to.
     * @param {Function} place - Adds a finished top-level table to a body.
     * @param {Function} warn - Reports a feature the DOM cannot store.
     */
    constructor(doc: WordDocument, place: (body: Body, table: Table) => void, warn: (message: string) => void) {
        this.doc = doc;
        this.place = place;
        this.warn = warn;
    }

    /**
     * True while a table is being built.
     *
     * @returns {boolean} The result.
     */
    get isOpen(): boolean {
        return this.open.length > 0;
    }

    /**
     * The body that paragraphs go to while a table is open: the cell being filled.
     *
     * @returns {Body | undefined} The cell, or undefined outside a table.
     */
    get cellBody(): Body | undefined {
        const top: _RtfTableModel | undefined = this.top();
        return top === undefined ? undefined : top.cell;
    }

    private top(): _RtfTableModel | undefined {
        return this.open.length > 0 ? this.open[this.open.length - 1] : undefined;
    }

    /**
     * Gets the table state ready for the paragraph that is about to be written: the table, row and cell it goes to exist,
     * and tables it has left are closed.
     *
     * @param {Body} sectionBody - The body of the section being read, where an outermost table goes.
     * @returns {Body | undefined} The cell the paragraph goes to, or undefined for the section body.
     */
    prepare(sectionBody: Body): Body | undefined {
        const s: _RtfTableState = this.state;
        if (s.level > MAX_TABLE_DEPTH) {
            // The document model takes time that grows with every level of nesting; deeper content stays in the last level.
            s.level = MAX_TABLE_DEPTH;
            if (!this.depthReported) {
                this.depthReported = true;
                this.warn('Tables nested deeper than ' + MAX_TABLE_DEPTH + ' levels are read as level ' + MAX_TABLE_DEPTH + '.');
            }
        }
        if (s.level === 0 && s.inTable) {
            s.level = 1;
        }
        const entering: boolean = s.level > s.previousLevel;
        const leaving: boolean = s.level < s.previousLevel;
        if (s.inTable && !leaving) {
            this.ensureCell(sectionBody);
        }
        s.cellFinished = false;
        if (entering) {
            while (this.open.length < s.level) {
                this.openRow(this.create());
            }
        } else if (leaving) {
            while (this.open.length > s.level) {
                this.closeTop();
            }
        }
        return this.cellBody;
    }

    /**
     * A paragraph was written: its depth is now the one the next paragraph is compared to.
     *
     * @returns {void}
     */
    committed(): void {
        this.state.previousLevel = this.state.level;
    }

    private create(): _RtfTableModel {
        const model: _RtfTableModel = new _RtfTableModel(new Table(this.doc));
        const parent: _RtfTableModel | undefined = this.top();
        if (parent !== undefined && parent.cell !== undefined) {
            // A nested table is added to its cell while it is still empty; adding a finished one would bind it again at every level.
            parent.cell.items.add(model.table);
        }
        this.open.push(model);
        return model;
    }

    /**
     * Opens the next row of a table and its first cell. The first row is the one the table is created with.
     *
     * @param {_RtfTableModel} model - The table.
     * @returns {void}
     */
    private openRow(model: _RtfTableModel): void {
        if (!model.usedFirst) {
            model.usedFirst = true;
            model.row = model.table.listRows()[0];
        } else {
            model.row = model.table.appendRow();
        }
        const row: TableRow = model.row as TableRow;
        // A new row has as many cells as the grid has columns: one at this stage. Keep exactly one.
        while (row.listCells().length > 1) {
            row.cells.removeAt(1);
        }
        model.cell = row.listCells()[0];
    }

    private ensureCell(sectionBody: Body): void {
        const s: _RtfTableState = this.state;
        let top: _RtfTableModel | undefined = this.top();
        if (top !== undefined && top.row === undefined && this.open.length === 1 && top.records.length > 0) {
            // A row that floats differently from the one before it starts a table of its own.
            const frame: _RtfFrame | undefined = s.frames.length > 0 ? s.frames[0] : undefined;
            if ((frame === undefined ? '' : _positioningKey(frame.row)) !== top.lastPositioning) {
                this.closeTop();
                top = undefined;
            }
        }
        if (top === undefined) {
            if (this.open.length === 0) {
                this.anchor = sectionBody;
            }
            top = this.create();
        }
        if (top.row === undefined) {
            this.openRow(top);
        } else if (s.cellFinished) {
            top.cell = top.row.cells.add();
        }
    }

    /**
     * Ends a row (`\row`, `\nestrow`): the row and cell definitions that were read are written to it.
     *
     * @returns {void}
     */
    rowEnd(): void {
        const s: _RtfTableState = this.state;
        s.isRow = false;
        s.inTable = false;
        s.target = 'none';
        s.cellFinished = false;
        const frame: _RtfFrame | undefined = s.frames.pop();
        const top: _RtfTableModel | undefined = this.top();
        if (top !== undefined && top.row !== undefined && frame !== undefined) {
            const row: TableRow = top.row;
            _applyRowDef(row, frame.row);
            const cells: TableCell[] = row.listCells();
            for (let i: number = 0; i < cells.length && i < frame.cells.length; i++) {
                _applyCellDef(cells[i], frame.cells[i]);
            }
            top.records.push({ row: row, def: frame.row, defs: frame.cells });
            top.lastPositioning = _positioningKey(frame.row);
        }
        if (top !== undefined) {
            top.row = undefined;
            top.cell = undefined;
        }
        if (s.level > 1) {
            s.level = this.open.length > 1 ? s.level - 1 : 0;
        }
        if (s.previousLevel === s.level) {
            s.level = 0;
        }
    }

    private closeTop(): void {
        const model: _RtfTableModel | undefined = this.open.pop();
        if (model === undefined) {
            return;
        }
        _finishTable(model, this.warn);
        if (this.top() === undefined && this.anchor !== undefined) {
            this.place(this.anchor, model.table);
            this.anchor = undefined;
        }
    }
}
