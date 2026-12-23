/**
 * Main table extension definition.
 *
 * Assembles all table capabilities: schema nodes, commands, keyboard bindings,
 * PM plugins, DOM specs.
 *
 */
import { defineExtension } from '../../core/extensions/define-extension';
import type { ExtensionDefinition, ExtensionDOMSpecs, ExtensionScope, DOMOutputDescriptor, InternalNodeDOMDescriptor, ReadyContext } from '../../core/extensions/types';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { Command } from '../../core/commands/types';
import type { HeadlessEditor } from '../../headless-editor';
import type { IDisposable } from '../../core/events/types';
import { FOCUS_ACQUIRED, FOCUS_LOST } from '../../core/events/event-names';
import type { SelectedCell, Selection } from '../../core/model/selection';
import type { EditorSurface } from './plugins/table-gripper-plugin';

// ── Event payload types ───────────────────────────────────────────────────────

/**
 * Which gripper produced the event.
 *
 * @public
 */
export type GripperKind = 'row' | 'column' | 'table';

/**
 * Arguments supplied when a table gripper is clicked.
 *
 * Published on `gripperSelect` **after** the selection has been applied, so
 * `editor.getSelectedCells()` already reflects the new selection.
 *
 * @public
 */
export interface GripperSelectEventArgs {
    /** The gripper that was clicked. */
    readonly gripper: GripperKind;
    /** Path from the document root to the gripper's table node. */
    readonly tablePath: number[];
    /** Logical (merge-aware) row the gripper acted on; `undefined` for the table gripper. */
    readonly row?: number;
    /** Logical (merge-aware) column the gripper acted on; `undefined` for the row gripper. */
    readonly col?: number;
    /** `true` when a cell selection was applied; `false` when toggled back to a caret. */
    readonly selected: boolean;
    /** Resulting public selection: a `CellSelection` when selected, a `TextSelection` when toggled off. */
    readonly selection: Selection;
    /** Span-aware cells in the selection; empty when deselected. */
    readonly cells: readonly SelectedCell[];
}

/**
 * Arguments supplied while the pointer moves over (or leaves) a table.
 *
 * Published on `gripperHover` only when the hovered cell (or table) changes.
 *
 * @public
 */
export interface GripperHoverEventArgs {
    /** Path to the hovered table, or `null` when the pointer left the table. */
    readonly tablePath: number[] | null;
    /** Logical (merge-aware) hovered row; `null` on leave. */
    readonly row: number | null;
    /** Logical (merge-aware) hovered column; `null` on leave. */
    readonly col: number | null;
}

// ── Options ───────────────────────────────────────────────────────────────────

/**
 * Top-level configuration options consumed by the Table extension.
 */
export interface TableOptions {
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
    readonly htmlAttributes?: Readonly<Record<string, string>>;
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

function getTableHTMLAttributes(attrs: Readonly<Record<string, string>>): Readonly<Record<string, string>> {
    return { ...attrs };
}

// ── Schema ────────────────────────────────────────────────────────────────────
import { createTableNodeDef } from './schema/table-node';
import { tableRowNodeDef } from './schema/row-node';
import { tableCellNodeDef } from './schema/cell-node';
import { tableHeaderNodeDef } from './schema/header-cell-node';

// ── Commands ──────────────────────────────────────────────────────────────────
import {
    createInsertTableCommand,
    deleteTableCommand,
    insertRowBeforeCommand,
    insertRowAfterCommand,
    deleteRowCommand,
    insertColumnBeforeCommand,
    insertColumnAfterCommand,
    deleteColumnCommand,
    insertParagraphInCellCommand,
    toggleHeaderRowCommand,
    toggleHeaderColumnCommand,
    mergeCellsCommand,
    splitCellCommand,
    setCellAttributesCommand,
    setTableAttributesCommand,
    moveToNextCellCommand,
    moveToPreviousCellCommand,
    setFreezeRowModeCommand,
    toggleRowNumbersCommand
} from '../table/commands';
import { initTableSelectionTracker, TableSelectionTracker } from './adapters/table-command-adapter';
import { selectTableCommand } from '../table/commands/select-all-in-table';
// ── Plugins ───────────────────────────────────────────────────────────────────
import { createTableEditingPlugin, createColumnResizePlugin, createCellFocusPlugin, createCellFocusTransaction } from './adapters/table-plugin-adapter';
import { createTableCellPaddingPlugin } from './adapters/table-cell-padding-plugin';
import { createQuickInsertPlugin } from './plugins/table-quick-insert-plugin';
import { createGripperPlugin } from './plugins/table-gripper-plugin';
import { createTableFreezePlugin } from './plugins/table-freeze-plugin';
import { createRowNumbersPlugin } from './plugins/table-row-numbers-plugin';

// ── DOM specs ─────────────────────────────────────────────────────────────────
import { tableDOMSpecs } from '../table/dom';

/** EventBus subscriptions that drive the cell focus class, per editor instance. */
const cellFocusSubscriptions: WeakMap<HeadlessEditor, IDisposable[]> = new WeakMap();

// ── Extension ─────────────────────────────────────────────────────────────────

/**
 * Table extension for the Syncfusion Headless Editor.
 *
 * Full table editing capability for the headless editor. Assembles all table
 * capabilities: schema nodes (table, tableRow, tableCell, tableHeader), structural
 * commands, cell navigation keymaps, PM editing plugins, and DOM serialization.
 *
 * **Contributes:**
 * - `table` node — table container with `tableRow+` content
 * - `tableRow` node — row container with `tableCell+` content
 * - `tableCell` node — body cell with `block+` content
 * - `tableHeader` node — header cell with `block+` content
 * - Structural commands: insertTable, deleteTable, insertRowBefore/After, deleteRow,
 *   insertColumnBefore/After, deleteColumn, toggleHeaderRow, toggleHeaderColumn
 * - Merge commands: mergeCells (selection or direction/neighborCount/mergeAll), splitCell (merged cell, or a body cell with a direction)
 * - Cell commands: setCellAttributes (one attribute or a map of attributes),
 *   insertParagraphInCell
 * - Navigation commands: moveToNextCell, moveToPreviousCell
 * - Tab navigation between cells (auto row-extension at table end)
 * - Column resize drag handles (when `resize` is true)
 * - Hover grippers for row / column / table selection with `gripperSelect`
 *   / `gripperHover` public events (when `grippers` is true, default)
 *
 * **Nested tables:**
 * Both cell types accept `block+` content, enabling nested tables and
 * rich block content inside cells.
 *
 * **Legacy note:**
 * Use this extension instead of the legacy `tableExtension` stub from
 * `src/extensions/builtins/table.ts`. The legacy stub is preserved for
 * backwards compatibility but contributes no commands.
 *
 * @type {ExtensionDefinition<TableOptions>}
 *
 * @example
 * ```typescript
 * // Create editor with table support
 * const editor = HeadlessEditor.create({
 *   extensions: [basicExtensions, tableExtension]
 * });
 *
 * // Insert a 3x3 table (configure({ withHeaderRow: true }) adds a Header Row)
 * editor.commands.insertTable({ rows: 3, columns: 3 });
 *
 * // Structural operations
 * editor.commands.insertRowAfter();
 * editor.commands.deleteColumn();
 * editor.commands.toggleHeaderRow();
 *
 * // Navigate cells with Tab / Shift+Tab
 * // Tab auto-extends the table when at the last cell
 * ```
 *
 * @see TableOptions for configuration options
 * @see insertTableCommand for direct command usage
 */
export const tableExtension: ExtensionDefinition<TableOptions> = defineExtension({
    /**
     * Unique extension identifier used to register and reference this extension.
     *
     * @type {string}
     */
    name: 'table',

    /**
     * Tier 3 — all four table nodes (`table`, `tableRow`, `tableCell`, `tableHeader`)
     * are recursive structural containers. `table` is in the `block` group with
     * `tableRow+` content; `tableCell`/`tableHeader` have `block+` content
     * (enabling nested tables). Both cell types are required so that
     * toggleHeaderRow / toggleHeaderColumn can swap node types.
     * Must be registered after Tier 1 primary fillers to prevent `fillBefore`
     * infinite recursion when auto-filling block+ content.
     */
    priority: 10,

    /**
     * Provides default {@link TableOptions} when the host doesn't supply them.
     *
     * @returns {TableOptions} Default table extension options.
     */
    defineOptions(): TableOptions {
        return {
            resize: true,
            enableGrippers: true,
            enableQuickInsert: true,
            withHeaderRow: false,
            withHeaderColumn: false,
            freezeRowMode: 'none',
            showRowNumbers: false,
            htmlAttributes: {}
        };
    },

    // ── Nodes ─────────────────────────────────────────────────────────────────

    nodes(this: ExtensionScope<TableOptions>): NodeDefinition[] {
        return [
            createTableNodeDef(this?.options?.freezeRowMode, this?.options?.showRowNumbers),
            tableRowNodeDef, tableCellNodeDef, tableHeaderNodeDef
        ];
    },

    // ── Commands ──────────────────────────────────────────────────────────────

    /**
     * Contributes all table commands, including the progressive Ctrl+A
     * `selectTable` command bound to a per-editor stage tracker.
     *
     * @param {ExtensionScope<TableOptions>} this - Extension scope carrying the configured options.
     * @returns {Command[]} The table command definitions.
     */
    commands(this: ExtensionScope<TableOptions>): Command[] {
        // The progressive Ctrl+A stage tracker is created per editor here;
        // the command closure keeps it alive for the editor's lifetime.
        const tracker: TableSelectionTracker = initTableSelectionTracker();
        return [
            createInsertTableCommand({
                withHeaderRow: this.options?.withHeaderRow === true,
                withHeaderColumn: this.options?.withHeaderColumn === true
            }) as unknown as Command,
            deleteTableCommand as unknown as Command,
            insertRowBeforeCommand as unknown as Command,
            insertRowAfterCommand as unknown as Command,
            deleteRowCommand as unknown as Command,
            insertColumnBeforeCommand as unknown as Command,
            insertColumnAfterCommand as unknown as Command,
            deleteColumnCommand as unknown as Command,
            insertParagraphInCellCommand as unknown as Command,
            toggleHeaderRowCommand as unknown as Command,
            toggleHeaderColumnCommand as unknown as Command,
            mergeCellsCommand as unknown as Command,
            splitCellCommand as unknown as Command,
            setCellAttributesCommand as unknown as Command,
            setTableAttributesCommand as unknown as Command,
            moveToNextCellCommand as unknown as Command,
            moveToPreviousCellCommand as unknown as Command,
            setFreezeRowModeCommand as unknown as Command,
            toggleRowNumbersCommand as unknown as Command,
            selectTableCommand(tracker) as unknown as Command
        ];
    },

    // ── Keyboard shortcuts ───────────────────────────────────────────────────

    /**
     * Registers the progressive Ctrl+A selection for tables.
     *
     * When the selection is inside a table cell the handler advances the
     * five-stage sequence (cell content → cell → row → table → document)
     * and consumes the key. Outside tables it returns `false` so the base
     * `selectAll` keymap behavior applies unchanged.
     *
     * The `selectTable` command is internal: it is registered in the
     * command registry so the keymap can dispatch it through the plain
     * `editor.execute` path, but it is intentionally not exposed on the
     * public typed command surface.
     *
     * @returns {Object} The Mod-a keymap entry.
     */
    keyboardShortcuts(): Record<string, () => boolean> {
        return {
            'Mod-a': (): boolean => {
                const editor: ExtensionScope<TableOptions>['editor'] = this.editor;
                if (!editor) { return false; }
                return editor.execute('selectTable');
            }
        };
    },

    // ── Plugins ───────────────────────────────────────────────────────────────

    plugins(ctx: Record<string, unknown>): readonly unknown[] {
        // The column-resize plugin MUST be registered before the table-editing
        // plugin — the same order Tiptap uses in @tiptap/extension-table
        // `addProseMirrorPlugins()`. ProseMirror dispatches handleDOMEvents to
        // plugins in registration order and stops at the first handler that
        // prevents the event: the resize plugin's mousedown handler claims a
        // boundary drag (preventDefault + true), so tableEditing's mousedown
        // handler never attaches the CellSelection drag listeners that
        // otherwise select entire rows/cells while resizing. This ordering is
        // the complete fix — no additional selection guard is needed.
        const htmlAttributes: Readonly<Record<string, string>> = getTableHTMLAttributes(this.options.htmlAttributes ?? {});
        const plugins: unknown[] = [];

        // Conditionally include resize plugin based on options
        if (this.options.resize) {
            plugins.push(createColumnResizePlugin(htmlAttributes));
        }
        // Quick-insert hover indicators (boundary dots, preview lines and
        // + buttons). The plugin's view dispatches the existing cellPath-
        // anchored insertion commands directly against the PM state.
        if (this.options.enableQuickInsert !== false) {
            plugins.push(createQuickInsertPlugin(this.options.showRowNumbers === true));
        }

        plugins.push(createTableEditingPlugin(), createCellFocusPlugin(), createTableCellPaddingPlugin());
        // Freezing and row numbers are decided per table at runtime, so both plugins are always
        // installed; the options only supply the default for tables without their own attribute.
        plugins.push(createTableFreezePlugin(this.options.freezeRowMode === 'pushOff' ? 'pushOff' : 'none'));
        // Row / column / table grippers with selection hooks. The editor
        // surface is resolved lazily at event time — `scope.editor` is bound
        // after plugins are compiled but before plugin views are constructed
        // at mount().
        if (this.options.enableGrippers !== false) {
            plugins.push(createGripperPlugin(
                (): EditorSurface | undefined => {
                    const scope: ExtensionScope<TableOptions> = this as ExtensionScope<TableOptions>;
                    const editor: EditorSurface | undefined = scope.editor as unknown as EditorSurface | undefined;
                    if (!editor) {
                        return undefined;
                    }
                    // Spread loses prototype-bound methods (getSelectedCells),
                    // so the surface references them explicitly.
                    return {
                        eventBus: editor.eventBus,
                        getSelectedCells: editor.getSelectedCells
                            ? editor.getSelectedCells.bind(editor)
                            : undefined,
                        tableCallbacks: {
                            gripperSelect: this.options.gripperSelect,
                            gripperHover: this.options.gripperHover
                        }
                    };
                },
                this.options.showRowNumbers === true
            ));
        }

        plugins.push(createRowNumbersPlugin(
            this.options.showRowNumbers === true,
            this.options.enableGrippers !== false || this.options.enableQuickInsert !== false
        ));

        return plugins;
    },

    // ── Lifecycle ─────────────────────────────────────────────────────────────

    onReady(this: ExtensionScope<TableOptions>, context?: ReadyContext): void {
        const editor: HeadlessEditor | undefined = context?.editor;
        if (!editor) {
            return;
        }
        // Reuse the focus/blur events already bridged by focusBlurPlugin.
        const setFocused: (focused: boolean) => void = (focused: boolean): void => {
            editor.integration.dispatch(createCellFocusTransaction(editor.integration.getState(), focused));
        };
        cellFocusSubscriptions.set(editor, [
            editor.eventBus.subscribe(FOCUS_ACQUIRED, (): void => setFocused(true)),
            editor.eventBus.subscribe(FOCUS_LOST, (): void => setFocused(false))
        ]);
    },

    onDestroy(this: ExtensionScope<TableOptions>): void {
        const editor: HeadlessEditor | undefined = this.editor;
        const subscriptions: IDisposable[] | undefined = editor ? cellFocusSubscriptions.get(editor) : undefined;
        if (editor && subscriptions) {
            subscriptions.forEach((d: IDisposable): void => d.dispose());
            cellFocusSubscriptions.delete(editor);
        }
    },

    // ── DOM specs ─────────────────────────────────────────────────────────────

    domSpecs(this: ExtensionScope<TableOptions>): ExtensionDOMSpecs {
        const attrs: Readonly<Record<string, string>> = getTableHTMLAttributes(this.options?.htmlAttributes ?? {});
        const baseTable: InternalNodeDOMDescriptor = tableDOMSpecs.nodes!.table!;
        const baseToDOM: (a: Record<string, unknown>) => DOMOutputDescriptor =
            baseTable.toDOM ?? ((a: Record<string, unknown>): DOMOutputDescriptor => ['table', a, 0]);
        const tableDescriptor: InternalNodeDOMDescriptor = {
            parseDOM: baseTable.parseDOM,
            clipboardAttributes: baseTable.clipboardAttributes,
            toDOM: (a: Record<string, unknown>): DOMOutputDescriptor => {
                const base: DOMOutputDescriptor = baseToDOM(a);
                if (Object.keys(attrs).length === 0) { return base; }
                if (Array.isArray(base) && base.length >= 2 && typeof base[1] === 'object' && base[1] !== null) {
                    const existing: Record<string, string> = base[1] as Record<string, string>;
                    // Merge the user-supplied `attrs` (htmlAttributes +
                    // block-spacing style) into the base descriptor's
                    // attribute bag without overwriting the table's own
                    // `style` declarations. The base already carries the
                    // table's `width`, `background-color`, `border-*` and
                    // similar inline declarations — these must survive.
                    const merged: Record<string, string> = { ...existing, ...attrs };
                    const baseStyle: string | undefined = existing['style'];
                    const userStyle: string | undefined = attrs['style'];
                    if (baseStyle !== undefined && userStyle !== undefined) {
                        merged['style'] = `${userStyle}; ${baseStyle}`;
                    }
                    return ['table', merged, 0];
                }
                return ['table', { ...attrs }, 0];
            }
        };
        return {
            nodes: {
                ...tableDOMSpecs.nodes,
                table: tableDescriptor
            }
        };
    }
});

export default tableExtension;

// Legacy payload type aliases preserved for API compatibility.
export type { InsertTablePayload } from '../table/commands/insert-table';
export type { ToggleHeaderOptions } from '../table/commands/toggle-header-row';
export type { InsertRowPayload } from '../table/commands/insert-row';
export type { MergeCellsPayload } from '../table/commands/merge-cells';
export type { SplitCellPayload } from '../table/commands/split-cell';
export type { InsertColumnPayload } from '../table/commands/insert-column';
export type { SetCellAttributesPayload } from '../table/commands/set-cell-attribute';
export type { SetTableAttributesPayload, TableAttributeMap } from '../table/commands/set-table-attributes';
