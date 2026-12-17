import { defineExtension } from '../../core/extensions/define-extension';
import type { ExtensionDefinition, ExtensionDOMSpecs, ExtensionScope, DOMOutputDescriptor, InternalNodeDOMDescriptor, ReadyContext } from '../../core/extensions/types';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { Command } from '../../core/commands/types';
import type { HeadlessEditor } from '../../headless-editor';
import type { IDisposable } from '../../core/events/types';
import { FOCUS_ACQUIRED, FOCUS_LOST } from '../../core/events/event-names';
import type { SelectedCell, Selection } from '../../core/model/selection';
import type { EditorSurface } from './plugins/table-gripper-plugin';
import { createTableNodeDef } from './schema/table-node';
import { tableRowNodeDef } from './schema/row-node';
import { tableCellNodeDef } from './schema/cell-node';
import { tableHeaderNodeDef } from './schema/header-cell-node';
import {    createInsertTableCommand,    deleteTableCommand,    insertRowBeforeCommand,    insertRowAfterCommand,    deleteRowCommand,    insertColumnBeforeCommand,    insertColumnAfterCommand,    deleteColumnCommand,    insertParagraphInCellCommand,    toggleHeaderRowCommand,    toggleHeaderColumnCommand,    mergeCellsCommand,    splitCellCommand,    setCellAttributesCommand,    setTableAttributesCommand,    moveToNextCellCommand,    moveToPreviousCellCommand,    setFreezeRowModeCommand,    toggleRowNumbersCommand} from '../table/commands';
import { initTableSelectionTracker, TableSelectionTracker } from './adapters/table-command-adapter';
import { selectTableCommand } from '../table/commands/select-all-in-table';
import { createTableEditingPlugin, createColumnResizePlugin, createCellFocusPlugin, createCellFocusTransaction } from './adapters/table-plugin-adapter';
import { createTableCellPaddingPlugin } from './adapters/table-cell-padding-plugin';
import { createQuickInsertPlugin } from './plugins/table-quick-insert-plugin';
import { createGripperPlugin } from './plugins/table-gripper-plugin';
import { createTableFreezePlugin } from './plugins/table-freeze-plugin';
import { createRowNumbersPlugin } from './plugins/table-row-numbers-plugin';
import { tableDOMSpecs } from '../table/dom';

/**
* Arguments supplied when a table gripper is clicked.
*
* Published on `gripperSelect` **after** the selection has been applied, so
* `editor.getSelectedCells()` already reflects the new selection.
*
* @public
*/

export interface GripperSelectEventArgsModel {
    /** The gripper that was clicked. */
    gripper: GripperKind;
    /** Path from the document root to the gripper's table node. */
    tablePath: number[];
    /** Logical (merge-aware) row the gripper acted on; `undefined` for the table gripper. */
    row?: number;
    /** Logical (merge-aware) column the gripper acted on; `undefined` for the row gripper. */
    col?: number;
    /** `true` when a cell selection was applied; `false` when toggled back to a caret. */
    selected: boolean;
    /** Resulting public selection: a `CellSelection` when selected, a `TextSelection` when toggled off. */
    selection: Selection;
    /** Span-aware cells in the selection; empty when deselected. */
    cells: readonly SelectedCell[];
}

/**
* Arguments supplied while the pointer moves over (or leaves) a table.
*
* Published on `gripperHover` only when the hovered cell (or table) changes.
*
* @public
*/

export interface GripperHoverEventArgsModel {
    /** Path to the hovered table, or `null` when the pointer left the table. */
    tablePath: number[] | null;
    /** Logical (merge-aware) hovered row; `null` on leave. */
    row: number | null;
    /** Logical (merge-aware) hovered column; `null` on leave. */
    col: number | null;
}

/**
* Top-level configuration options consumed by the Table extension.
*/

export interface TableOptionsModel {
    /**
    * Enable or disable table column resizing via drag handles. Default `true`.
    *
    * When `true`, table columns can be resized by dragging the column separator
    * handles in the header row. When `false`, column resize handles are not rendered.
    */
    resize?: boolean;
    /**
    * Enable or disable hover grippers for row / column / table selection.
    * Default `true`.
    *
    * When `true`, hovering a table shows gripper handles beside the hovered
    * row and column and at the table's top-left corner. Clicking a gripper
    * selects that row / column / the whole table as a cell selection; clicking
    * the same gripper again toggles the selection back to a caret. Hover and
    * click activity is surfaced through the `gripperHover` and `gripperSelect`
    * public events. Requires a mounted view.
    */
    enableGrippers?: boolean;
    /**
    * Enable or disable hover quick-insert controls for row / column insertion.
    * Default `true`.
    *
    * When `true`, hovering a table shows boundary dots, preview lines and
    * insert buttons for adding a row or column at the hovered boundary.
    * When `false`, the quick-insert overlay plugin is not registered and no
    * insert controls are rendered. Has no effect on the grippers — see
    * `enableGrippers`.
    */
    enableQuickInsert?: boolean;
    /**
    * Classify the first row of every newly created table as a Header Row
    * (`isHeader: true`); other rows are body rows. Default `false`.
    * Only `insertTable` reads it: existing, imported, loaded or pasted
    * tables are never changed.
    */
    withHeaderRow?: boolean;
    /**
    * Classify the first logical column of every newly created table as a
    * Header Column (`headerColumns: [0]`). Default `false`. Only `insertTable`
    * reads it. The cell where a Header Row and Header Column meet stays a
    * header.
    */
    withHeaderColumn?: boolean;
    /**
    * How header rows behave when the table scrolls. Default `'none'`.
    * This is the default for every table; a table's own `freezeRowMode`
    * attribute (set with `setFreezeRowMode`) takes precedence.
    *
    * - `'none'`: all rows scroll normally.
    * - `'pushOff'`: the active Header Row (`tableRow.isHeader`) stays visible at
    *   the top of the scrollable container. The next Header Row to reach the top
    *   replaces it (never stacks), the bottom edge of the table pushes it out,
    *   and scrolling back restores the previous one. Body rows never freeze and
    *   every table is handled independently. Requires a mounted view.
    *
    * @default 'none'
    */
    freezeRowMode?: 'pushOff' | 'none';
    /**
    * Enables row numbers for tables. This is the default for every table; a
    * table's own `showRowNumbers` attribute (flipped with `toggleRowNumbers`)
    * takes precedence.
    *
    * Rows with `isHeader: true` are not numbered.
    * Numbering starts at 1 for the first non-header row.
    *
    * @default false
    */
    showRowNumbers?: boolean;
    /**
    * Static HTML attributes applied to the rendered `<table>` element
    * (e.g. `class`, `data-*`, `aria-*`). Default `{}`.
    */
    htmlAttributes?: Readonly<Record<string, string>>;
    /**
    * Callback fired when a gripper click applies (or toggles off) a row /
    * column / table cell selection. Delivered directly by the Table
    * extension; `editor.on('gripperSelect', ...)` is not required.
    * Never fires when `grippers` is `false`.
    */
    gripperSelect?: (args: GripperSelectEventArgs) => void;
    /**
    * Callback fired when the hovered row / column / table changes, and on
    * leaving the table (all-null payload). Delivered directly by the Table
    * extension; `editor.on('gripperHover', ...)` is not required.
    * Never fires when `grippers` is `false`.
    */
    gripperHover?: (args: GripperHoverEventArgs) => void;
}

