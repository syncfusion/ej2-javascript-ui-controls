import { DocumentRoot, EditorNode } from '../../../core/model/editor-node';
import { Selection, SelectionType, CellSelection, isCellSelection } from '../../../core/model/selection';

/**
* Resolved context for a table node in the document.
*/

export interface TableContextModel {
    /** The table EditorNode. */
    node: EditorNode;
}

/**
* Resolved context for a single table cell.
*/

export interface CellContextModel {
    /** The tableCell EditorNode. */
    cellNode: EditorNode;
    /** Zero-based row index within the table. */
    row: number;
    /** Zero-based column index within the row. */
    col: number;
    /** Path from the document root to the cell. */
    cellPath: number[];
}

