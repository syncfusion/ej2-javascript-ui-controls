import { EditorNode, TextNode } from './editor-node';

/**
* Selection — the cursor / highlighted range in the Syncfusion model.
*/

export interface SelectionModel {
    /**
    * Selection — the cursor / highlighted range in the Syncfusion model.
    */
    type: SelectionType;
    anchor?: Position;
    head?: Position;
}

/**
* Position relative to the document tree.
*
* A path is the sequence of child indices from the root down to the target
* node; an empty path points at the document root itself. `offset` carries
* any character offset inside the resolved node. Together they uniquely
* identify a cursor location without requiring persistent node IDs.
*/

export interface PositionModel {
    /** Path from document root to target: each element is a child index. */
    path: number[];
    /** Zero-based character offset within the resolved node. */
    offset: number;
}

/**
* CellSelection — a selection spanning one or more table cells.
*/

export interface CellSelectionModel {
    /** Always `SelectionType.Cell`. */
    type: SelectionType.Cell;
    /** Path to the anchor (first) cell in the selection. */
    anchorCellPath: number[];
    /** Path to the head (last) cell in the selection. */
    headCellPath: number[];
}

/**
* SelectedNode — A selected node with its corresponding DOM element.
*/

export interface SelectedNodeModel {
    /** The selected EditorNode or TextNode. PM-free. */
    node: EditorNode | TextNode;
    /** Live DOM element that renders this node in the editor. */
    dom: HTMLElement | null;
    /** The ProseMirror position of this node's start (0-based offset). */
    pmPos?: number;
    /** Discriminant: which selection shape surfaced this node. */
    source: 'node' | 'block' | 'cell' | 'text';
}

/**
* SelectedCell — Cell-specific info for table interactions.
*
*/

export interface SelectedCellModel {
    /** Zero-based column index of this cell within its row. */
    colIndex: number;
    /** Zero-based row index of this cell within its table. */
    rowIndex: number;
}

/**
* PM-free selection snapshot.
*/

export interface SelectionSnapshotModel {
    /**
    * PM-free selection snapshot.
    */
    type: SelectionType;
    anchor: { path: number[]; offset: number } | null;
    head: { path: number[]; offset: number } | null;
    nodePath: number[] | null;
    cellRange: { anchorCellPath: number[]; headCellPath: number[] } | null;
    schemaVersion: number;
    capturedAt: number;
    status: SelectionSnapshotStatus;
    toSelection(): Selection;
}

