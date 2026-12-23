/**
 * table-gripper-plugin.ts — Hover-driven row / column / table grippers.
 *
 * A plugin view (not a NodeView) so it composes with prosemirror-tables'
 * TableView, which already owns the `table` node view for column resizing.
 *
 * Each gripper is a handle rendered beside the hovered table. Clicking a
 * gripper selects the corresponding row / column / whole table as a PM
 * CellSelection; clicking the same gripper again toggles the selection back
 * to a caret. Public events `gripperSelect` and `gripperHover` are published
 * through the editor's event bus so products can render their own UX on top.
 *
 * Internal to the table extension; ProseMirror types remain behind pm-guard.
 */
import { PMPlugin, PMEditorView, PMEditorState, PMNode, PMResolvedPos, PMTableMap, PMCellSelection, PMFindTableResult, TextSelection, columnResizingPluginKey, findTable as pmFindTable } from '../../../pm/pm-guard';
import { SelectionAdapter } from '../../../pm/adapters/selection-adapter';
import { Selection, SelectionType, SelectedCell } from '../../../core/model/selection';
import { GRIPPER_SELECT, GRIPPER_HOVER } from '../../../core/events/event-names';
import type { GripperSelectEventArgs, GripperHoverEventArgs } from '../table';
import {
    ROW_GRIPPER_CLASS, COL_GRIPPER_CLASS, TABLE_GRIPPER_CLASS, GRIPPER_SIZE, ROW_NUMBER_CLASS
} from '../table-constants';
import {
    tableControlHost, getTableCellTarget, getTableControlHost, rowNumberShift, createRowNumbersResolver, RowNumbersResolver,
    isTableLeftEdgeVisible, clipHorizontalSpan
} from './table-control-host';
import type { TableCellTarget } from './table-control-host';
import { followFrozenRow, unfollowFrozenRow, hasFrozenShift, tableHasFrozenRows, isRowCoveredByFrozenHeader } from './table-freeze-plugin';

/** Vertical extent of a row for the row gripper; `frozenRow` is set when the row moves with the freeze animation. */
interface RowRect {
    top: number;
    height: number;
    frozenRow: number | null;
}

/**
 * Converts a viewport coordinate into the control host's coordinate space so
 * absolutely positioned controls scroll with the editor root.
 *
 * @param {HTMLElement} element - Control hosted inside the table control host.
 * @param {number} viewport - Viewport coordinate.
 * @param {boolean} vertical - True for the top axis, false for the left axis.
 * @returns {number} Coordinate relative to the host's offset parent.
 * @hidden
 */
function hostOffset(element: HTMLElement, viewport: number, vertical: boolean): number {
    const host: HTMLElement | null = element.parentElement;

    if (!host) {
        return viewport;
    }

    const rect: DOMRect = host.getBoundingClientRect();

    return viewport - (vertical ? rect.top : rect.left);
}

/** @hidden */
export type EditorSurface = {
    eventBus?: { publish<T>(event: { type: string; payload: T }): void };
    getSelectedCells?: () => SelectedCell[];
    /** Configure-time callbacks forwarded by the Table extension. */
    tableCallbacks?: {
        gripperSelect?: (args: GripperSelectEventArgs) => void;
        gripperHover?: (args: GripperHoverEventArgs) => void;
    };
};

/** @hidden */
export interface GripperRange {
    anchor: number;
    head: number;
}

/** @hidden */
export interface LocatedTable {
    pos: number;
    table: PMNode;
    map: PMTableMap;
    tablePath: number[];
}

/**
 * Computes the PM-absolute node-start position of the cell at grid
 * coordinates (row, col). Points at the cell node itself —
 * `CellSelection.create` resolves these and does `$pos.node(-1)` to find the
 * table, so the position must not be advanced into the cell content.
 *
 * @param {LocatedTable} located - The located table carrying the grid map.
 * @param {number} row - Zero-based logical row.
 * @param {number} col - Zero-based logical column.
 * @returns {number | null} The PM-absolute cell node position, or null when out of bounds.
 * @hidden
 */
function cellNodePos(located: LocatedTable, row: number, col: number): number | null {
    const map: PMTableMap = located.map;
    if (row < 0 || col < 0 || row >= map.height || col >= map.width) {
        return null;
    }
    const tableStart: number = located.pos + 1;
    // The grid map contains the owning cell position even for slots covered by spans.
    return tableStart + map.map[row * map.width + col];
}

/**
 * Range covering one logical row.
 *
 * @param {LocatedTable} located - The located table carrying the grid map.
 * @param {number} row - Zero-based logical row to select.
 * @returns {GripperRange | null} Anchor/head cell positions, or null when out of bounds.
 * @hidden
 */
export function rowSelectionRange(located: LocatedTable, row: number): GripperRange | null {
    const anchor: number | null = cellNodePos(located, row, 0);
    const head: number | null = cellNodePos(located, row, located.map.width - 1);
    if (anchor === null || head === null) {
        return null;
    }
    return { anchor, head };
}

/**
 * Range covering one logical column from the header row to the last row.
 *
 * @param {LocatedTable} located - The located table carrying the grid map.
 * @param {number} col - Zero-based logical column to select.
 * @returns {GripperRange | null} Anchor/head cell positions, or null when out of bounds.
 * @hidden
 */
export function columnSelectionRange(located: LocatedTable, col: number): GripperRange | null {
    const anchor: number | null = cellNodePos(located, 0, col);
    const head: number | null = cellNodePos(located, located.map.height - 1, col);
    if (anchor === null || head === null) {
        return null;
    }
    return { anchor, head };
}

/**
 * Range covering the whole logical table rectangle, header row included.
 *
 * @param {LocatedTable} located - The located table carrying the grid map.
 * @returns {GripperRange | null} Anchor/head cell positions of the full rectangle, or null.
 * @hidden
 */
export function tableSelectionRange(located: LocatedTable): GripperRange | null {
    const anchor: number | null = cellNodePos(located, 0, 0);
    const head: number | null = cellNodePos(located, located.map.height - 1, located.map.width - 1);
    if (anchor === null || head === null) {
        return null;
    }
    return { anchor, head };
}

/**
 * True when the current selection is exactly the cell range a gripper
 * produced (used for toggle-off).
 *
 * @param {PMEditorState} state - The PM editor state to inspect.
 * @param {GripperRange} range - The gripper-produced anchor/head range.
 * @returns {boolean} Whether the current selection matches the range exactly.
 * @hidden
 */
export function selectionMatches(state: PMEditorState, range: GripperRange): boolean {
    const selection: PMEditorState['selection'] = state.selection;
    if (!(selection instanceof PMCellSelection)) {
        return false;
    }
    return selection.$anchorCell.pos === range.anchor && selection.$headCell.pos === range.head;
}

/**
 * Creates the table gripper plugin.
 *
 * @param {Function} getEditor - Lazy editor accessor returning the
 * {EditorSurface}. The editor is bound after plugin compilation, so the
 * surface is resolved at event time, not at plugin construction.
 * @param {boolean} showRowNumbers - Whether horizontal clipping accounts for row numbers.
 * @returns {PMPlugin} Plugin whose view owns the gripper overlays.
 * @hidden
 */
export function createGripperPlugin(
    getEditor: () => EditorSurface | undefined,
    showRowNumbers: boolean = false
): PMPlugin {
    return new PMPlugin({
        view(view: PMEditorView): GripperController {
            return new GripperController(view, getEditor, showRowNumbers);
        }
    });
}

/**
 * Renders and positions the row / column / table grippers for the hovered table.
 *
 * @hidden
 */
class GripperController {
    private readonly view: PMEditorView;
    private readonly dom: HTMLElement;
    private readonly getEditor: () => EditorSurface | undefined;
    private readonly adapter: SelectionAdapter = new SelectionAdapter();
    private rowGripper: HTMLElement | null = null;
    private colGripper: HTMLElement | null = null;
    private tableGripper: HTMLElement | null = null;
    private hoveredTable: HTMLTableElement | null = null;
    private hoveredRow: number = -1;
    private hoveredCol: number = -1;
    private lastPointerX: number = -1;
    private lastPointerY: number = -1;
    private lastHoverKey: string = '';
    private lastDoc: PMEditorState['doc'];
    private pinnedGripper: HTMLElement | null = null;
    private pinnedTable: HTMLTableElement | null = null;
    private pinnedKind: string = '';
    private pinnedRow: number | undefined;
    /** `showRowNumbers` of every table in document order, to notice runtime changes. */
    private rowNumberStates: boolean[] = [];
    /** Whether the last pointer position was over a table cell (or its row-number gutter). */
    private pointerOverTable: boolean = false;
    private pinnedCol: number | undefined;
    private controlHost: HTMLElement | null = null;
    private readonly showRowNumbers: boolean;
    private readonly shows: RowNumbersResolver;
    private readonly onMouseMove: (event: MouseEvent) => void;
    private readonly onMouseDown: (event: MouseEvent) => void;
    private readonly onWheel: (event: WheelEvent) => void;
    private readonly onGripperClick: (event: MouseEvent) => void;
    private readonly onScroll: () => void;
    private readonly scrollTargets: HTMLElement[] = [];
    private rehoverFrame: number = 0;

    public constructor(
        view: PMEditorView,
        getEditor: () => EditorSurface | undefined,
        showRowNumbers: boolean
    ) {
        this.view = view;
        this.dom = view.dom;
        this.getEditor = getEditor;
        this.showRowNumbers = showRowNumbers;
        this.shows = createRowNumbersResolver(view, showRowNumbers);
        this.lastDoc = view.state.doc;
        this.rowNumbersChanged(view);
        this.onMouseMove = (event: MouseEvent): void => { this.handleMouseMove(event); };
        this.onMouseDown = (event: MouseEvent): void => { this.handleOutsideInteraction(event); };
        this.onWheel = (event: WheelEvent): void => { this.handleOutsideInteraction(event); };
        this.onGripperClick = (event: MouseEvent): void => { this.handleGripperClick(event); };
        this.onScroll = (): void => { this.handleScroll(); };
        this.dom.ownerDocument.addEventListener('mousemove', this.onMouseMove, true);
        this.dom.ownerDocument.addEventListener('mousedown', this.onMouseDown, true);
        this.dom.ownerDocument.addEventListener('wheel', this.onWheel, true);
        this.registerScrollTargets();
    }

    public update(view: PMEditorView): void {
        const docChanged: boolean = !view.state.doc.eq(this.lastDoc);
        this.lastDoc = view.state.doc;

        if (docChanged) {
            const rowNumbersChanged: boolean = this.rowNumbersChanged(view);
            // Document-changing actions can be triggered from a gripper popup.
            // Hide transient hover handles, but preserve the active gripper
            // while its table and cell selection still exist.
            this.hideAll();
            this.hoveredTable = null;

            if (this.pinnedGripper && this.pinnedTable && this.pinnedTable.isConnected &&
                view.state.selection instanceof PMCellSelection) {
                const located: LocatedTable | null = this.locateTable(this.pinnedTable);
                if (located) {
                    this.repinSelectionGripper(
                        this.pinnedTable,
                        located,
                        this.pinnedKind,
                        this.pinnedRow,
                        this.pinnedCol
                    );
                } else {
                    this.unpinSelectionGripper();
                }
            } else {
                this.unpinSelectionGripper();
            }
            if (rowNumbersChanged) {
                this.scheduleRowNumbersRefresh();
            }
            return;
        }

        if (this.hoveredTable !== null && !this.hoveredTable.isConnected) {
            this.hideAll();
            this.hoveredTable = null;
        }

        // Keep the pinned selection gripper only while a cell selection is
        // active. Returning to a caret removes it immediately.
        if (this.pinnedGripper && !(view.state.selection instanceof PMCellSelection)) {
            this.unpinSelectionGripper();
        }
    }

    public destroy(): void {
        if (this.rehoverFrame) {
            cancelAnimationFrame(this.rehoverFrame);
            this.rehoverFrame = 0;
        }
        this.dom.ownerDocument.removeEventListener('mousemove', this.onMouseMove, true);
        this.dom.ownerDocument.removeEventListener('mousedown', this.onMouseDown, true);
        this.dom.ownerDocument.removeEventListener('wheel', this.onWheel, true);
        for (const target of this.scrollTargets) {
            target.removeEventListener('scroll', this.onScroll, true);
        }
        this.scrollTargets.length = 0;
        window.removeEventListener('scroll', this.onScroll, true);
        this.removeGrippers();
        if (this.controlHost) {
            this.controlHost.remove();
            this.controlHost = null;
        }
    }

    private publish<T>(type: string, payload: T): void {
        const editor: EditorSurface | undefined = this.getEditor();
        const bus: EditorSurface['eventBus'] | undefined = editor?.eventBus;
        if (bus) {
            bus.publish({ type, payload });
        }
        const callbacks: EditorSurface['tableCallbacks'] | undefined = editor?.tableCallbacks;
        if (!callbacks) {
            return;
        }
        if (type === GRIPPER_SELECT && callbacks.gripperSelect) {
            callbacks.gripperSelect(payload as GripperSelectEventArgs);
        } else if (type === GRIPPER_HOVER && callbacks.gripperHover) {
            callbacks.gripperHover(payload as GripperHoverEventArgs);
        }
    }

    private publishHover(tablePath: number[] | null, row: number | null, col: number | null): void {
        this.publish(GRIPPER_HOVER, { tablePath, row, col });
    }

    private registerScrollTargets(): void {
        let target: HTMLElement | null = this.dom;
        while (target) {
            const style: CSSStyleDeclaration = getComputedStyle(target);
            const overflow: string = style.overflow + style.overflowX + style.overflowY;
            if (target === this.dom || /(auto|scroll|overlay)/.test(overflow)) {
                target.addEventListener('scroll', this.onScroll, true);
                this.scrollTargets.push(target);
            }
            target = target.parentElement;
        }
        window.addEventListener('scroll', this.onScroll, true);
    }

    private handleScroll(): void {
        // Reposition the pinned gripper on every scroll so it stays attached
        // to its selected row, column, or table instead of remaining at stale
        // viewport coordinates.
        if (this.pinnedGripper && this.pinnedTable && this.pinnedTable.isConnected) {
            const located: LocatedTable | null = this.locateTable(this.pinnedTable);
            if (located) {
                this.repinSelectionGripper(
                    this.pinnedTable, located, this.pinnedKind, this.pinnedRow, this.pinnedCol
                );
            } else {
                this.unpinSelectionGripper();
            }
        }
        if (this.lastPointerX < 0 || this.lastPointerY < 0) {
            return;
        }
        if (this.hoveredTable && tableHasFrozenRows(this.hoveredTable)) {
            // The browser applies scroll-driven animations after the scroll event, and hit-testing sees
            // them one frame later: resolving the cell under the pointer earlier would still find a frozen
            // header at its old position and could leave a wrong row hovered once scrolling stops. The
            // hover gripper keeps following its header's animation in the meantime.
            if (!this.rehoverFrame) {
                this.rehoverFrame = requestAnimationFrame((): void => {
                    this.rehoverFrame = requestAnimationFrame((): void => {
                        this.rehoverFrame = 0;
                        this.rehoverAtPointer();
                    });
                });
            }
            return;
        }
        this.rehoverAtPointer();
    }

    /**
     * Whether a runtime change flipped `showRowNumbers` of a table while a gripper is shown. ProseMirror
     * re-renders a table whose attributes change, so the rendered table cannot be compared: the states are
     * read from the document instead. Adding or removing tables is not a row-number change.
     *
     * @param {PMEditorView} view - The editor view.
     * @returns {boolean} True when a gripper may sit at the wrong side of the row-number gutter.
     */
    private rowNumbersChanged(view: PMEditorView): boolean {
        const previous: boolean[] = this.rowNumberStates;
        const states: boolean[] = [];
        view.state.doc.descendants((node: PMNode): void => {
            if (node.type.name === 'table') {
                const value: unknown = node.attrs['showRowNumbers'];
                states.push(typeof value === 'boolean' ? value : this.showRowNumbers);
            }
        });
        this.rowNumberStates = states;
        const gripperShown: boolean = this.pointerOverTable || this.pinnedGripper !== null;
        return gripperShown && states.length === previous.length &&
            states.some((state: boolean, index: number): boolean => state !== previous[index as number]);
    }

    /**
     * Places the grippers again once the row-number labels have been rendered: the gutter width and the
     * editor marker that the gripper offset reads are written by the row-number plugin after this view updates.
     *
     * @returns {void}
     */
    private scheduleRowNumbersRefresh(): void {
        if (this.rehoverFrame) {
            return;
        }
        this.rehoverFrame = requestAnimationFrame((): void => {
            this.rehoverFrame = 0;
            if (this.pinnedGripper && this.pinnedTable && this.pinnedTable.isConnected) {
                const located: LocatedTable | null = this.locateTable(this.pinnedTable);
                if (located) {
                    this.repinSelectionGripper(this.pinnedTable, located, this.pinnedKind, this.pinnedRow, this.pinnedCol);
                }
            }
            this.rehoverAtPointer();
        });
    }

    private rehoverAtPointer(): void {
        this.hideAll();
        const target: Element | null = this.dom.ownerDocument.elementFromPoint(this.lastPointerX, this.lastPointerY);
        const targetInfo: TableCellTarget | null =
            getTableCellTarget(target, this.dom, this.lastPointerX, this.lastPointerY, this.shows);
        const cell: HTMLTableCellElement | null = targetInfo ? targetInfo.cell : null;
        const table: HTMLTableElement | null = targetInfo ? targetInfo.table : null;
        if (!cell || !table || !this.dom.contains(table)) {
            this.pointerOverTable = false;
            this.hoveredTable = null;
            this.hoveredRow = -1;
            this.hoveredCol = -1;
            return;
        }
        this.updateHoveredCell(table, cell);
    }

    /**
     * True while a prosemirror-tables column-resize drag is in progress. The
     * resize plugin publishes this in its plugin state, so no extra DOM
     * listeners are needed to track the drag lifecycle.
     *
     * @returns {boolean} True while the resize handle is being dragged.
     */
    private isResizeDragActive(): boolean {
        const resizeState: { activeHandle: number; dragging: unknown } | undefined =
            columnResizingPluginKey.getState(this.view.state);
        return !!resizeState && !!resizeState.dragging;
    }

    private handleOutsideInteraction(event: MouseEvent | WheelEvent): void {
        if (event instanceof WheelEvent &&
            (event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL || event.deltaX === 0)) {
            return;
        }
        const target: Element | null = event.target instanceof Element ? event.target : null;
        // Keep ROW_NUMBER_CLASS excluded: labels receive pointer events and must not clear gripper selections.
        if (target && target.closest('#gripper-popup, .e-table-gripper, .' + ROW_NUMBER_CLASS)) {
            return;
        }
        if (!this.pinnedGripper || !(this.view.state.selection instanceof PMCellSelection) ||
            !this.pinnedTable || !this.pinnedTable.isConnected) {
            return;
        }
        const located: LocatedTable | null = this.locateTable(this.pinnedTable);
        if (!located) {
            this.unpinSelectionGripper();
            return;
        }
        const selection: PMCellSelection = this.view.state.selection;
        const range: GripperRange = {
            anchor: selection.$anchorCell.pos,
            head: selection.$headCell.pos
        };
        const kind: string = this.pinnedKind;
        const row: number | undefined = this.pinnedRow;
        const col: number | undefined = this.pinnedCol;
        this.unpinSelectionGripper();
        this.toggleOff(range, located, kind, row, col);
    }

    private handleMouseMove(event: MouseEvent): void {
        if (this.isResizeDragActive()) {
            this.hideAll();
            return;
        }
        const target: Element | null = event.target instanceof Element ? event.target : null;
        if (!target) {
            return;
        }
        this.lastPointerX = event.clientX;
        this.lastPointerY = event.clientY;
        if (target.closest('.e-table-gripper') || this.pointerNearGripper(event)) {
            return;
        }
        const targetInfo: TableCellTarget | null =
            getTableCellTarget(target, this.dom, event.clientX, event.clientY, this.shows);
        const cell: HTMLTableCellElement | null = targetInfo ? targetInfo.cell : null;
        const table: HTMLTableElement | null = targetInfo ? targetInfo.table : null;
        if (!cell || !table || !this.dom.contains(table)) {
            // Hover grippers follow the pointer: leaving the table or the
            // document always hides them. The pinned selection gripper is a
            // separate element and stays anchored to the active selection.
            this.hideAll();
            this.pointerOverTable = false;
            this.hoveredTable = null;
            this.hoveredRow = -1;
            this.hoveredCol = -1;
            if (this.lastHoverKey !== '') {
                this.lastHoverKey = '';
                this.publishHover(null, null, null);
            }
            return;
        }
        this.updateHoveredCell(table, cell);
    }

    private pointerNearGripper(event: MouseEvent): boolean {
        for (const gripper of [this.rowGripper, this.colGripper, this.tableGripper]) {
            if (!gripper || gripper.style.display === 'none') {
                continue;
            }
            const rect: DOMRect = gripper.getBoundingClientRect();
            if (rect.width === 0 && rect.height === 0) {
                continue;
            }
            const pad: number = 10;
            if (event.clientX >= rect.left - pad && event.clientX <= rect.right + pad &&
                event.clientY >= rect.top - pad && event.clientY <= rect.bottom + pad) {
                return true;
            }
        }
        return false;
    }

    private updateHoveredCell(table: HTMLTableElement, cell: HTMLElement): void {
        const located: LocatedTable | null = this.locateTable(table);
        if (!located) {
            return;
        }
        this.pointerOverTable = true;
        if (table !== this.hoveredTable) {
            this.hoveredTable = table;
            this.ensureGrippers(table);
        }
        let row: number = this.hoveredRow;
        let col: number = this.hoveredCol;
        try {
            // posAtDOM resolves inside the cell content, one past the cell's
            // opening token: back it out before consulting the grid map.
            const cellPos: number = this.view.posAtDOM(cell, 0);
            const relative: number = cellPos - 1 - (located.pos + 1);
            const rect: { top: number; left: number } = located.map.findCell(relative);
            row = rect.top;
            col = rect.left;
        } catch (_error) {
            return;
        }
        if (row < 0 || col < 0) {
            return;
        }
        this.hoveredRow = row;
        this.hoveredCol = col;
        this.positionGrippers(table, cell, located);
        this.maybePublishHover(located);
    }

    private maybePublishHover(located: LocatedTable): void {
        const key: string = located.tablePath.join('/') + ':' + this.hoveredRow + ':' + this.hoveredCol;
        if (key === this.lastHoverKey) {
            return;
        }
        this.lastHoverKey = key;
        this.publishHover(located.tablePath, this.hoveredRow, this.hoveredCol);
    }

    private ensureGrippers(table?: HTMLTableElement): void {
        if (!table) {
            return;
        }
        const host: HTMLElement = tableControlHost(table, getTableControlHost(this.dom));
        if (this.rowGripper && this.rowGripper.parentElement === host) {
            return;
        }
        // Sweep grippers orphaned by a previous controller instance (e.g.
        // after an editor re-mount) so duplicates never accumulate. The
        // live pinned selection gripper is spared.
        const orphans: NodeListOf<Element> = this.dom.ownerDocument.querySelectorAll('.e-table-gripper');
        for (const orphan of Array.from(orphans)) {
            if (orphan === this.pinnedGripper) {
                continue;
            }
            orphan.remove();
        }
        this.removeGrippers();
        this.controlHost = host;
        this.rowGripper = this.makeGripper(ROW_GRIPPER_CLASS, 'row', 'Select row');
        this.colGripper = this.makeGripper(COL_GRIPPER_CLASS, 'column', 'Select column');
        this.tableGripper = this.makeGripper(TABLE_GRIPPER_CLASS, 'table', 'Select table');
        // Outside the editable DOM: ProseMirror strips nodes it owns on view
        // updates. The host is paired with this table and stays on the body.
        host.appendChild(this.rowGripper);
        host.appendChild(this.colGripper);
        host.appendChild(this.tableGripper);
    }

    private makeGripper(className: string, kind: string, label: string): HTMLElement {
        // A div (not a focusable button): the browser warning "Blocked
        // aria-hidden on an element because its descendant retained focus"
        // fires when a focused <button> carries aria-hidden.
        const gripper: HTMLElement = document.createElement('div');
        gripper.className = className;
        gripper.setAttribute('aria-hidden', 'true');
        gripper.setAttribute('contenteditable', 'false');
        gripper.setAttribute('aria-label', label);
        gripper.dataset.gripper = kind;
        gripper.style.position = 'absolute';
        gripper.style.zIndex = '30';
        gripper.style.boxSizing = 'border-box';
        gripper.style.width = GRIPPER_SIZE + 'px';
        gripper.style.height = GRIPPER_SIZE + 'px';
        gripper.style.padding = '0';
        gripper.style.display = 'none';
        if (kind === 'row' || kind === 'column') {
            gripper.style.display = 'flex';
            gripper.style.alignItems = 'center';
            gripper.style.justifyContent = 'center';
        }

        const icon: HTMLElement = document.createElement('span');
        icon.className = kind === 'table' ? 'e-icons e-move' : 'e-icons e-table-gripper-icon';
        icon.style.display = 'block';
        icon.style.margin = 'auto';

        if (kind === 'column') {
            icon.style.transform = 'rotate(90deg)';
        }
        gripper.appendChild(icon);
        gripper.addEventListener('mouseenter', (): void => {
            if (!gripper.classList.contains('e-table-gripper-selected')) {
                gripper.classList.add('e-table-gripper-hover');
            }
        });
        gripper.addEventListener('mouseleave', (): void => {
            gripper.classList.remove('e-table-gripper-hover');
        });
        gripper.addEventListener('click', this.onGripperClick);
        return gripper;
    }

    private removeGrippers(): void {
        for (const gripper of [this.rowGripper, this.colGripper, this.tableGripper]) {
            if (gripper) {
                unfollowFrozenRow(gripper);
                gripper.remove();
            }
        }
        this.rowGripper = null;
        this.colGripper = null;
        this.tableGripper = null;
    }

    private hideAll(): void {
        for (const gripper of [this.rowGripper, this.colGripper, this.tableGripper]) {
            if (gripper) {
                gripper.style.display = 'none';
            }
        }
    }

    private positionGrippers(table: HTMLTableElement, cell: HTMLElement, located: LocatedTable): void {
        if (!this.rowGripper || !this.colGripper || !this.tableGripper) {
            return;
        }
        const tableRect: DOMRect = table.getBoundingClientRect();
        const rowEl: HTMLTableRowElement | null = this.domRowForLogicalRow(table, located);
        if (!rowEl) {
            this.hideAll();
            return;
        }
        const rowRect: RowRect = this.rowRectFor(table, located, this.hoveredRow, rowEl);

        // Keep the hover gripper's highlight the same size as the row/cell,
        // matching the dimensions used by the pinned active gripper.
        const shift: number = rowNumberShift(getTableControlHost(this.dom), table, this.shows);
        const rowNumbersEnabled: boolean = this.shows(table);
        const leftEdgeVisible: boolean = !rowNumbersEnabled || isTableLeftEdgeVisible(table);
        // A row hidden behind a frozen Header Row gets no gripper: it would show over the header.
        const rowCovered: boolean = isRowCoveredByFrozenHeader(table, rowEl.rowIndex);
        this.rowGripper.style.display = leftEdgeVisible && !rowCovered ? 'flex' : 'none';
        this.rowGripper.style.width = GRIPPER_SIZE + 'px';
        this.rowGripper.style.height = (rowRect.height + 1) + 'px';
        this.rowGripper.style.left = hostOffset(this.rowGripper, tableRect.left - GRIPPER_SIZE - shift, false) + 'px';
        this.rowGripper.style.top = hostOffset(this.rowGripper, rowRect.top - 0.5, true) + 'px';
        this.followRow(this.rowGripper, table, rowRect);

        const columnCell: HTMLElement = this.cellInLogicalColumn(table, located, this.hoveredCol) || cell;
        const columnRect: DOMRect = columnCell.getBoundingClientRect();
        let colClip: { left: number; right: number } = { left: 0, right: 0 };
        if (rowNumbersEnabled) {
            const visibleSpan: { left: number; right: number } | null =
                clipHorizontalSpan(table, columnRect.left, columnRect.right);
            this.colGripper.style.display = visibleSpan ? 'flex' : 'none';
            colClip = visibleSpan || colClip;
        } else {
            this.colGripper.style.display = 'flex';
        }
        this.colGripper.style.height = GRIPPER_SIZE + 'px';
        this.colGripper.style.width = (columnRect.width + 1 - colClip.left - colClip.right) + 'px';
        this.colGripper.style.left = hostOffset(this.colGripper, columnRect.left - 0.5 + colClip.left, false) + 'px';
        this.colGripper.style.top = hostOffset(this.colGripper, tableRect.top - GRIPPER_SIZE, true) + 'px';

        this.tableGripper.style.display = leftEdgeVisible ? 'flex' : 'none';
        this.tableGripper.style.left = hostOffset(this.tableGripper, tableRect.left - GRIPPER_SIZE - shift, false) + 'px';
        this.tableGripper.style.top = hostOffset(this.tableGripper, tableRect.top - GRIPPER_SIZE - 1, true) + 'px';
    }

    /**
     * DOM row element for a logical (merge-aware) row index: walks the table's
     * rows and maps through the grid so a rowspan cell anchored above still
     * resolves to the row the gripper acts on.
     *
     * @param {HTMLTableElement} table - Hovered table element.
     * @param {LocatedTable} located - Located PM table.
     * @param {number} rowIndex - Logical row index to locate. Defaults to the hovered row.
     * @returns {HTMLTableRowElement | null} Row element, or null.
     */
    private domRowForLogicalRow(
        table: HTMLTableElement,
        located: LocatedTable,
        rowIndex: number = this.hoveredRow
    ): HTMLTableRowElement | null {
        const row: number = rowIndex;
        if (row < 0) {
            return null;
        }
        for (let r: number = 0; r < table.rows.length; r++) {
            const rowEl: HTMLTableRowElement | null = table.rows.item(r);
            if (!rowEl || rowEl.cells.length === 0) {
                continue;
            }
            const firstCell: HTMLElement = rowEl.cells[0] as HTMLElement;
            try {
                const cellPos: number = this.view.posAtDOM(firstCell, 0);
                const rect: { top: number } = located.map.findCell(cellPos - 1 - (located.pos + 1));
                if (rect.top === row) {
                    return rowEl;
                }
            } catch (_error) {
                continue;
            }
        }
        const cell: HTMLElement | null = this.cellInLogicalRow(table, located, row);
        return cell ? (cell.closest('tr') as HTMLTableRowElement | null) : null;
    }

    /**
     * Viewport bounds of a logical row, expanded for a rowspan in the first column.
     *
     * @param {HTMLTableElement} table - Hovered table element.
     * @param {LocatedTable} located - Located PM table.
     * @param {number} row - Logical row index.
     * @param {HTMLTableRowElement} rowEl - DOM row resolved for the logical row.
     * @returns {RowRect} The bounds the row gripper should cover. For a Header Row that moves with the
     * freeze animation these are the row's layout bounds (the `<tr>` is not transformed) and `frozenRow`
     * names the row, so the gripper can run the same animation instead of being repositioned per frame.
     */
    private rowRectFor(
        table: HTMLTableElement,
        located: LocatedTable,
        row: number,
        rowEl: HTMLTableRowElement
    ): RowRect {
        for (let r: number = 0; r < table.rows.length; r++) {
            const currentRow: HTMLTableRowElement | null = table.rows.item(r);
            const cell: HTMLTableCellElement | null = currentRow ? currentRow.cells.item(0) : null;
            if (currentRow && cell && cell.rowSpan > 1 &&
                row >= currentRow.rowIndex && row < currentRow.rowIndex + cell.rowSpan) {
                const rect: DOMRect = cell.getBoundingClientRect();
                if (hasFrozenShift(table, currentRow.rowIndex)) {
                    // The spanning cell is itself displaced; its row's own top is the layout position.
                    return { top: currentRow.getBoundingClientRect().top, height: rect.height, frozenRow: currentRow.rowIndex };
                }
                return { top: rect.top, height: rect.height, frozenRow: null };
            }
        }

        const rect: DOMRect = rowEl.getBoundingClientRect();
        if (rect.height > 0) {
            return { top: rect.top, height: rect.height, frozenRow: hasFrozenShift(table, rowEl.rowIndex) ? rowEl.rowIndex : null };
        }
        const cell: HTMLElement | null = this.cellInLogicalRow(table, located, row);
        const cellRect: DOMRect | null = cell ? cell.getBoundingClientRect() : null;
        const fallback: DOMRect = cellRect || rect;
        return { top: fallback.top, height: fallback.height, frozenRow: null };
    }

    /**
     * Makes the row gripper run the freeze animation of its row, or stop running one.
     *
     * @param {HTMLElement} gripper - The row gripper.
     * @param {HTMLTableElement} table - Table of the row.
     * @param {RowRect} rowRect - Extent of the row.
     * @returns {void}
     */
    private followRow(gripper: HTMLElement, table: HTMLTableElement, rowRect: RowRect): void {
        if (rowRect.frozenRow === null) {
            unfollowFrozenRow(gripper);
        } else {
            followFrozenRow(gripper, table, rowRect.frozenRow);
        }
    }

    private cellInLogicalRow(table: HTMLTableElement, located: LocatedTable, row: number): HTMLElement | null {
        for (let r: number = 0; r < table.rows.length; r++) {
            const rowEl: HTMLTableRowElement | null = table.rows.item(r);
            if (!rowEl) {
                continue;
            }
            for (let c: number = 0; c < rowEl.cells.length; c++) {
                const cellEl: HTMLElement = rowEl.cells.item(c) as HTMLElement;
                try {
                    const cellPos: number = this.view.posAtDOM(cellEl, 0);
                    const rect: { top: number; bottom: number } =
                        located.map.findCell(cellPos - 1 - (located.pos + 1));
                    if (row >= rect.top && row < rect.bottom) {
                        return cellEl;
                    }
                } catch (_error) {
                    continue;
                }
            }
        }
        return null;
    }

    private handleGripperClick(event: MouseEvent): void {
        const target: Element | null = event.target instanceof Element ? event.target : null;
        const gripper: HTMLElement | null =
            target ? target.closest('.e-table-gripper') as HTMLElement | null : null;
        const table: HTMLTableElement | null = this.hoveredTable;
        if (!gripper || !table || !this.dom.contains(table)) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();

        const located: LocatedTable | null = this.locateTable(table);
        if (!located) {
            return;
        }
        const kind: string = gripper.dataset.gripper || '';
        let range: GripperRange | null = null;
        let row: number | undefined;
        let col: number | undefined;
        if (kind === 'row') {
            row = this.hoveredRow;
            range = rowSelectionRange(located, row);
        } else if (kind === 'column') {
            col = this.hoveredCol;
            range = columnSelectionRange(located, col);
        } else if (kind === 'table') {
            range = tableSelectionRange(located);
        }
        if (!range || row === -1 || col === -1) {
            return;
        }

        const state: PMEditorState = this.view.state;
        if (selectionMatches(state, range)) {
            this.unpinSelectionGripper();
            this.toggleOff(range, located, kind, row, col);
            return;
        }

        // Pin all grippers so the active background remains visible.
        this.pinSelectionGripper(gripper, table, located, kind, row, col);
        this.select(range, located, kind, row, col);
    }

    /**
     * Renders a persistent copy of the clicked gripper anchored to the
     * selected row / column / table, so the selection indicator stays
     * visible while the pointer hovers other cells (whose hover grippers
     * follow the pointer instead).
     *
     * @param {HTMLElement} source - The gripper element that was clicked.
     * @param {HTMLTableElement} table - The table the selection belongs to.
     * @param {LocatedTable} located - The located PM table.
     * @param {string} kind - Gripper kind (`row`, `column` or `table`).
     * @param {number | undefined} row - Logical row for a row gripper.
     * @param {number | undefined} col - Logical column for a column gripper.
     * @returns {void}
     */
    private pinSelectionGripper(
        source: HTMLElement,
        table: HTMLTableElement,
        located: LocatedTable,
        kind: string,
        row?: number,
        col?: number
    ): void {
        const host: HTMLElement = tableControlHost(table, getTableControlHost(this.dom));

        // Remove the previous active gripper.
        const stale: NodeListOf<Element> =
            this.dom.ownerDocument.querySelectorAll('.e-table-gripper-selected');

        for (const element of Array.from(stale)) {
            element.remove();
        }
        this.pinnedGripper = null;
        // Remove hover styling from the original gripper.
        source.classList.remove('e-table-gripper-hover');
        // Create the persistent active gripper.
        const pinned: HTMLElement = source.cloneNode(true) as HTMLElement;
        pinned.classList.remove('e-table-gripper-hover');
        pinned.classList.add('e-table-gripper-selected');
        // Prevent the selected clone from receiving hover events.
        pinned.style.pointerEvents = 'none';
        // Preserve the table gripper's circular appearance.
        if (kind === 'table') {
            pinned.style.width = GRIPPER_SIZE + 'px';
            pinned.style.height = GRIPPER_SIZE + 'px';
        }

        pinned.style.position = 'absolute';
        pinned.style.zIndex = '31';
        pinned.style.display = 'flex';
        pinned.style.alignItems = 'center';
        pinned.style.justifyContent = 'center';
        host.appendChild(pinned);
        this.pinnedGripper = pinned;
        this.pinnedTable = table;
        this.pinnedKind = kind;
        this.pinnedRow = row;
        this.pinnedCol = col;
        this.repinSelectionGripper(table, located, kind, row, col);
    }

    /**
     * Re-anchors the pinned selection gripper against current table and
     * selection geometry.
     *
     * @param {HTMLTableElement} table - The table the selection belongs to.
     * @param {LocatedTable} located - The located PM table.
     * @param {string} kind - Gripper kind (`row`, `column` or `table`).
     * @param {number | undefined} row - Logical row for a row gripper.
     * @param {number | undefined} col - Logical column for a column gripper.
     * @returns {void}
     */
    private repinSelectionGripper(table: HTMLTableElement, located: LocatedTable, kind: string, row?: number, col?: number): void {
        const pinned: HTMLElement | null = this.pinnedGripper;
        if (!pinned) {
            return;
        }
        const tableRect: DOMRect = table.getBoundingClientRect();
        const shift: number = rowNumberShift(getTableControlHost(this.dom), table, this.shows);
        const rowNumbersEnabled: boolean = this.shows(table);

        const leftEdgeVisible: boolean = !rowNumbersEnabled || isTableLeftEdgeVisible(table);
        if (kind === 'row' && typeof row === 'number' && row >= 0) {
            const rowEl: HTMLTableRowElement | null =
                this.domRowForLogicalRow(table, located, row);
            if (!rowEl) {
                pinned.style.display = 'none';
                return;
            }
            const rowRect: RowRect = this.rowRectFor(table, located, row, rowEl);
            pinned.style.display = leftEdgeVisible && !isRowCoveredByFrozenHeader(table, rowEl.rowIndex) ? 'flex' : 'none';
            pinned.style.width = GRIPPER_SIZE + 'px';
            pinned.style.height = rowRect.height + 1 + 'px';
            pinned.style.left = hostOffset(pinned, tableRect.left - GRIPPER_SIZE - shift, false) + 'px';
            pinned.style.top = hostOffset(pinned, rowRect.top - 0.5, true) + 'px';
            this.followRow(pinned, table, rowRect);
        } else if (kind === 'column' && typeof col === 'number' && col >= 0) {
            const target: HTMLElement | null = this.cellInLogicalColumn(table, located, col) ||
            (table.rows[0] ? table.rows[0].cells[0] as HTMLElement : null);
            if (!target) {
                pinned.style.display = 'none';
                return;
            }
            const cellRect: DOMRect = target.getBoundingClientRect();
            let pinClip: { left: number; right: number } = { left: 0, right: 0 };
            if (rowNumbersEnabled) {
                const visibleSpan: { left: number; right: number } | null =
                    clipHorizontalSpan(table, cellRect.left, cellRect.right);
                pinned.style.display = visibleSpan ? 'flex' : 'none';
                pinClip = visibleSpan || pinClip;
            } else {
                pinned.style.display = 'flex';
            }
            pinned.style.height = GRIPPER_SIZE + 'px';
            pinned.style.width = (cellRect.width + 1 - pinClip.left - pinClip.right) + 'px';
            pinned.style.left = hostOffset(pinned, cellRect.left - 0.5 + pinClip.left, false) + 'px';
            pinned.style.top = hostOffset(pinned, tableRect.top - GRIPPER_SIZE, true) + 'px';
        } else if (kind === 'table') {
            // Keep the table gripper circular, like its original appearance.
            pinned.style.width = GRIPPER_SIZE + 'px';
            pinned.style.display = leftEdgeVisible ? 'flex' : 'none';
            pinned.style.height = GRIPPER_SIZE + 'px';
            pinned.style.left = hostOffset(pinned, tableRect.left - GRIPPER_SIZE - shift, false) + 'px';
            pinned.style.top = hostOffset(pinned, tableRect.top - GRIPPER_SIZE - 1, true) + 'px';
        }
    }
    /**
     * Removes the pinned selection gripper and clears the pin state.
     *
     * @returns {void}
     */
    private unpinSelectionGripper(): void {
        if (this.pinnedGripper) {
            unfollowFrozenRow(this.pinnedGripper);
            this.pinnedGripper.remove();
            this.pinnedGripper = null;
        }
        this.pinnedTable = null;
        this.pinnedKind = '';
        this.pinnedRow = undefined;
        this.pinnedCol = undefined;
    }

    /**
     * DOM cell element for a logical (merge-aware) column index in the first
     * table row.
     *
     * @param {HTMLTableElement} table - The table element.
     * @param {LocatedTable} located - The located PM table.
     * @param {number} col - Zero-based logical column.
     * @returns {HTMLElement | null} Cell element, or null.
     */
    private cellInLogicalColumn(table: HTMLTableElement, located: LocatedTable, col: number): HTMLElement | null {
        const rowEl: HTMLTableRowElement | null = table.rows.item(0);
        if (!rowEl) {
            return null;
        }
        for (let c: number = 0; c < rowEl.cells.length; c++) {
            const cellEl: HTMLElement = rowEl.cells.item(c) as HTMLElement;
            try {
                const cellPos: number = this.view.posAtDOM(cellEl, 0);
                const rect: { left: number; right: number } =
                    located.map.findCell(cellPos - 1 - (located.pos + 1));
                if (col >= rect.left && col < rect.right) {
                    return cellEl;
                }
            } catch (_error) {
                continue;
            }
        }
        return null;
    }

    private select(range: GripperRange, located: LocatedTable, kind: string, row: number | undefined, col: number | undefined): void {
        const state: PMEditorState = this.view.state;
        const selection: PMCellSelection = PMCellSelection.create(state.doc, range.anchor, range.head);
        this.view.dispatch(state.tr.setSelection(selection).scrollIntoView());
        this.view.focus();
        this.publishSelect(located, kind, row, col, true);
    }

    private toggleOff(range: GripperRange, located: LocatedTable, kind: string, row: number | undefined, col: number | undefined): void {
        const state: PMEditorState = this.view.state;
        const caretPos: PMResolvedPos = state.doc.resolve(range.anchor + 1);
        this.view.dispatch(
            state.tr.setSelection(TextSelection.near(caretPos, 1)).setMeta('addToHistory', false)
        );
        this.view.focus();
        this.publishSelect(located, kind, row, col, false);
    }

    private publishSelect(
        located: LocatedTable,
        kind: string,
        row: number | undefined,
        col: number | undefined,
        selected: boolean
    ): void {
        const state: PMEditorState = this.view.state;
        const selection: Selection | null = this.adapter.fromPMSelection(state.selection, state.doc);
        const editor: EditorSurface | undefined = this.getEditor();
        const cells: readonly SelectedCell[] =
            selected && editor?.getSelectedCells ? editor.getSelectedCells() : [];
        this.publish(GRIPPER_SELECT, {
            gripper: kind,
            tablePath: located.tablePath,
            row: kind === 'table' ? undefined : row,
            col: kind === 'row' ? undefined : col,
            selected,
            selection: selection ?? { type: SelectionType.Text },
            cells
        });
    }

    private locateTable(tableEl: HTMLTableElement): LocatedTable | null {
        let pos: number;
        try {
            pos = this.view.posAtDOM(tableEl, 0);
        } catch (_error) {
            return null;
        }
        const found: PMFindTableResult | null = pmFindTable(this.view.state.doc.resolve(pos));
        if (!found) {
            return null;
        }
        const $pos: PMResolvedPos = this.view.state.doc.resolve(found.pos);
        const tablePath: number[] = [];
        for (let d: number = 0; d <= $pos.depth; d++) {
            tablePath.push($pos.index(d));
        }
        return { pos: found.pos, table: found.node, map: PMTableMap.get(found.node), tablePath };
    }
}
