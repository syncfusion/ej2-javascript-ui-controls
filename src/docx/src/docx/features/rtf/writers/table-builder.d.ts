import { Body } from '../../document/document';
import { WordDocument } from '../../document/document';
import { Table } from '../../tables/index';
import { _RtfTableState } from '../state/table-state';
/**
 * Builds tables as the rows and cells are read. A table is built detached and added to its body when it closes, as in
 * the reference: it closes when a paragraph that is not in it, a section break or the end of the document follows.
 * Nested tables are attached to the cell that holds them when they close.
 *
 * @private
 */
export declare class _RtfTableBuilder {
    private depthReported;
    /** The words' state: frames, nesting depth and flags. */
    readonly state: _RtfTableState;
    private readonly doc;
    private readonly place;
    private readonly warn;
    /** The tables being built, the outermost first. */
    private readonly open;
    /** The body the outermost table is added to. */
    private anchor;
    /**
     * @param {WordDocument} doc - The document the tables belong to.
     * @param {Function} place - Adds a finished top-level table to a body.
     * @param {Function} warn - Reports a feature the DOM cannot store.
     */
    constructor(doc: WordDocument, place: (body: Body, table: Table) => void, warn: (message: string) => void);
    /**
     * True while a table is being built.
     *
     * @returns {boolean} The result.
     */
    readonly isOpen: boolean;
    /**
     * The body that paragraphs go to while a table is open: the cell being filled.
     *
     * @returns {Body | undefined} The cell, or undefined outside a table.
     */
    readonly cellBody: Body | undefined;
    private top;
    /**
     * Gets the table state ready for the paragraph that is about to be written: the table, row and cell it goes to exist,
     * and tables it has left are closed.
     *
     * @param {Body} sectionBody - The body of the section being read, where an outermost table goes.
     * @returns {Body | undefined} The cell the paragraph goes to, or undefined for the section body.
     */
    prepare(sectionBody: Body): Body | undefined;
    /**
     * A paragraph was written: its depth is now the one the next paragraph is compared to.
     *
     * @returns {void}
     */
    committed(): void;
    private create;
    /**
     * Opens the next row of a table and its first cell. The first row is the one the table is created with.
     *
     * @param {_RtfTableModel} model - The table.
     * @returns {void}
     */
    private openRow;
    private ensureCell;
    /**
     * Ends a row (`\row`, `\nestrow`): the row and cell definitions that were read are written to it.
     *
     * @returns {void}
     */
    rowEnd(): void;
    private closeTop;
}
