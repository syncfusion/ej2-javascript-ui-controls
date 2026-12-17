/**
 * table-quick-insert-plugin.ts — Hover-driven row and column insertion.
 *
 * A plugin view (not a NodeView) so it composes with prosemirror-tables'
 * TableView, which already owns the `table` node view for column resizing.
 *
 * Internal to the table extension; ProseMirror types remain behind pm-guard.
 */
import { PMPlugin, PMEditorView, PMEditorState, PMTransaction, PMNode, PMResolvedPos, PMTableMap, PMCellSelection, PMFindTableResult, columnResizingPluginKey } from '../../../pm/pm-guard';
import { findTable as pmFindTable } from '../../../pm/pm-guard';
import { insertRowBefore, insertRowAfter, insertColumnBefore, insertColumnAfter } from '../adapters/table-command-adapter';
import {
    TABLE_COMMAND_META_KEY, DOT_CLASS, HIT_CLASS, LINE_CLASS, BUTTON_CLASS, FROZEN_ROW_CLASS, ROW_NUMBER_CLASS
} from '../table-constants';
import {
    tableControlHost, cellInRowGutter, getTableCellTarget, getTableControlHost, rowNumberShift,
    createRowNumbersResolver, RowNumbersResolver,
    isTableLeftEdgeVisible, visibleHorizontalRange
} from './table-control-host';
import type { TableCellTarget } from './table-control-host';

interface OverlayBag {
    rowDotTop: HTMLElement;
    rowDotBottom: HTMLElement;
    rowHitTop: HTMLElement;
    rowHitBottom: HTMLElement;
    rowLine: HTMLElement;
    rowButton: HTMLElement;
    colDotLeft: HTMLElement;
    colDotRight: HTMLElement;
    colHitLeft: HTMLElement;
    colHitRight: HTMLElement;
    colLine: HTMLElement;
    colButton: HTMLElement;
}

interface MergedCellSpan {
    cell: HTMLElement;
    start: number;
    end: number;
}

/**
 * Creates the quick row/column insertion plugin.
 *
 * @param {boolean} showRowNumbers - Whether horizontal visibility accounts for row numbers.
 * @returns {PMPlugin} Plugin whose view owns the hover overlays.
 * @hidden
 */
export function createQuickInsertPlugin(showRowNumbers: boolean = false): PMPlugin {
    return new PMPlugin({
        view(view: PMEditorView): QuickInsertController {
            return new QuickInsertController(view, showRowNumbers);
        }
    });
}

/**
 * Positions boundary dots, preview lines, and insert buttons for the hovered table.
 *
 * @hidden
 */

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
    const origin: HTMLElement | null = host ? host.offsetParent as HTMLElement | null : null;
    if (!origin) {
        return viewport;
    }
    const rect: DOMRect = origin.getBoundingClientRect();
    return viewport - (vertical ? rect.top : rect.left) + (vertical ? origin.scrollTop : origin.scrollLeft);
}

class QuickInsertController {
    private readonly view: PMEditorView;
    private readonly dom: HTMLElement;
    private overlays: OverlayBag | null = null;
    private overlayHost: HTMLElement | null = null;
    private hoveredTable: HTMLTableElement | null = null;
    private hoveredCell: HTMLElement | null = null;
    private hoveredRowIndex: number = -1;
    private hoveredColIndex: number = -1;
    private lastPointerX: number = -1;
    private lastPointerY: number = -1;
    private lastDoc: PMEditorState['doc'];
    private syncedAnchor: number = -1;
    private readonly showRowNumbers: boolean;
    private readonly shows: RowNumbersResolver;
    private readonly onMouseMove: (event: MouseEvent) => void;
    private readonly onRootMove: (event: MouseEvent) => void;
    private readonly onMouseLeave: (event: MouseEvent) => void;
    private readonly onInsertClick: (event: MouseEvent) => void;
    private readonly onScroll: () => void;
    private readonly scrollTargets: HTMLElement[] = [];

    public constructor(view: PMEditorView, showRowNumbers: boolean) {
        this.view = view;
        this.dom = view.dom;
        this.showRowNumbers = showRowNumbers;
        this.shows = createRowNumbersResolver(view, showRowNumbers);
        this.lastDoc = view.state.doc;
        this.onMouseMove = (event: MouseEvent): void => { this.handleMouseMove(event); };
        this.onMouseLeave = (event: MouseEvent): void => { this.handleMouseLeave(event); };
        this.onInsertClick = (event: MouseEvent): void => { this.handleInsertClick(event); };
        this.onScroll = (): void => { this.handleScroll(); };
        this.dom.addEventListener('mousemove', this.onMouseMove);
        this.dom.addEventListener('mouseleave', this.onMouseLeave);
        this.onRootMove = (event: MouseEvent): void => {
            const target: Element | null = event.target instanceof Element ? event.target : null;
            const rowNumber: Element | null = target ? target.closest('.' + ROW_NUMBER_CLASS) : null;
            if (target && !this.dom.contains(target) &&
                (!target.closest('.e-table-control-host') || rowNumber !== null) &&
                cellInRowGutter(this.dom, event.clientX, event.clientY, this.shows)) {
                this.handleMouseMove(event);
            }
        };
        getTableControlHost(this.dom).addEventListener('mousemove', this.onRootMove);
        this.registerScrollTargets();
    }

    /**
     * Hides overlays after any document transaction.
     *
     * @param {PMEditorView} view - Updated editor view.
     * @returns {void}
     */
    public update(view: PMEditorView): void {
        const docChanged: boolean = !view.state.doc.eq(this.lastDoc);
        this.lastDoc = view.state.doc;
        if (docChanged || (this.hoveredTable !== null && !this.hoveredTable.isConnected)) {
            this.syncedAnchor = -1;
            this.resetHover();
            return;
        }
        this.syncWithCellSelection();
    }

    /**
     * Shows the quick-insert dots for the row / column covered by an active
     * cell selection (e.g. a gripper selection), so the insert controls
     * appear immediately at the selection without waiting for a fresh hover.
     *
     * @returns {void}
     */
    private syncWithCellSelection(): void {
        const selection: PMEditorState['selection'] = this.view.state.selection;
        if (!(selection instanceof PMCellSelection)) {
            this.syncedAnchor = -1;
            return;
        }
        const anchor: number = selection.$anchorCell.pos;
        if (anchor === this.syncedAnchor && this.hoveredTable !== null) {
            return;
        }
        this.syncedAnchor = anchor;
        let dom: { node: Node; offset: number };
        try {
            dom = this.view.domAtPos(anchor + 1);
        } catch (_error) {
            return;
        }
        const element: HTMLElement | null = dom.node instanceof HTMLElement
            ? dom.node
            : (dom.node.parentElement as HTMLElement | null);
        const cell: HTMLElement | null = element
            ? (element.closest('td, th') as HTMLElement | null)
            : null;
        const table: HTMLTableElement | null = cell
            ? (cell.closest('table') as HTMLTableElement | null)
            : null;
        if (!cell || !table || !this.dom.contains(table)) {
            return;
        }
        this.updateHoveredCell(table, cell);
    }

    /**
     * Remove listeners and overlay elements.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.dom.removeEventListener('mousemove', this.onMouseMove);
        this.dom.removeEventListener('mouseleave', this.onMouseLeave);
        getTableControlHost(this.dom).removeEventListener('mousemove', this.onRootMove);
        for (const target of this.scrollTargets) {
            target.removeEventListener('scroll', this.onScroll, true);
        }
        this.scrollTargets.length = 0;
        window.removeEventListener('scroll', this.onScroll, true);
        this.removeOverlays();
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
        if (this.lastPointerX < 0 || this.lastPointerY < 0) {
            return;
        }
        this.hideAll();
        const target: Element | null = this.dom.ownerDocument.elementFromPoint(this.lastPointerX, this.lastPointerY);
        const targetInfo: TableCellTarget | null =
            getTableCellTarget(target, this.dom, this.lastPointerX, this.lastPointerY, this.shows);
        const cell: HTMLTableCellElement | null = targetInfo ? targetInfo.cell : null;
        const table: HTMLTableElement | null = targetInfo ? targetInfo.table : null;
        if (!cell || !table || !this.dom.contains(table)) {
            this.resetHover();
            return;
        }
        this.updateHoveredCell(table, cell);
    }

    private handleMouseLeave(event: MouseEvent): void {
        const related: EventTarget | null = event.relatedTarget;
        const movingToOverlay: boolean = related instanceof Element && !!related.closest(
            '.' + DOT_CLASS + ', .' + HIT_CLASS + ', .' + BUTTON_CLASS + ', .' + LINE_CLASS +
            ', .' + ROW_NUMBER_CLASS +
            ', .e-table-gripper'
        );
        if (!movingToOverlay) {
            this.resetHover();
        }
    }

    private resetHover(): void {
        this.hideAll();
        this.hoveredTable = null;
        this.hoveredCell = null;
        this.hoveredRowIndex = -1;
        this.hoveredColIndex = -1;
    }

    /**
     * True while a prosemirror-tables column-resize drag is in progress. The
     * resize plugin publishes this in its plugin state, so no extra DOM
     * listeners are needed to track the drag lifecycle.
     *
     * @returns {boolean} True while overlays must stay hidden.
     */
    private isResizeDragActive(): boolean {
        const resizeState: { activeHandle: number; dragging: unknown } | undefined =
            columnResizingPluginKey.getState(this.view.state);
        return !!resizeState && !!resizeState.dragging;
    }

    private handleMouseMove(event: MouseEvent): void {
        if (this.isResizeDragActive() || this.isSuppressed(event)) {
            this.hideAll();
            return;
        }
        const target: Element | null = event.target instanceof Element ? event.target : null;
        if (!target) {
            return;
        }
        this.lastPointerX = event.clientX;
        this.lastPointerY = event.clientY;
        if (target.closest('.' + DOT_CLASS + ', .' + HIT_CLASS + ', .' + BUTTON_CLASS + ', .' + LINE_CLASS)) {
            const table: HTMLTableElement | null = this.hoveredTable;
            if (table && event.clientY < table.getBoundingClientRect().top) {
                const boundary: { cell: HTMLElement; side: string } | null =
                    this.cellAtColumnBoundary(table, event.clientX);
                if (boundary) {
                    this.updateHoveredCell(table, boundary.cell);
                    this.showColLine(boundary.side, boundary.cell);
                    return;
                }
            }
            this.revealControlUnderPointer(event);
            return;
        }
        const targetInfo: TableCellTarget | null =
            getTableCellTarget(target, this.dom, event.clientX, event.clientY, this.shows);
        const cell: HTMLTableCellElement | null = targetInfo ? targetInfo.cell : null;
        const table: HTMLTableElement | null = targetInfo ? targetInfo.table : null;
        if (!cell || !table || !this.dom.contains(table)) {
            // Leaving a cell for the boundary control must not hide it. The hit
            // zone's own mouseleave hides the line when the pointer actually exits.
            if (!this.pointerNearActiveControl(event)) {
                this.hideAll();
            } else {
                this.revealControlUnderPointer(event);
            }
            // Keep the selection-anchored dots visible: re-sync to the active
            // cell selection so the selected row / column keeps its insert
            // controls even when the pointer is elsewhere in the document.
            this.syncWithCellSelection();
            return;
        }
        this.updateHoveredCell(table, cell);
        const bag: OverlayBag | null = this.overlays;
        if (bag) {
            bag.rowButton.style.display = 'none';
            bag.rowLine.style.display = 'none';
            bag.colButton.style.display = 'none';
            bag.colLine.style.display = 'none';
        }
    }

    private updateHoveredCell(table: HTMLTableElement, cell: HTMLElement): void {
        const row: HTMLTableRowElement | null = cell.parentElement as HTMLTableRowElement | null;
        if (!row) {
            return;
        }
        if (table !== this.hoveredTable) {
            this.hoveredTable = table;
            this.ensureOverlays(table);
        }
        const rowIndex: number = row.rowIndex;
        const colIndex: number = this.resolveLogicalColIndex(table, cell);
        this.hoveredCell = cell;
        this.hoveredRowIndex = rowIndex;
        this.hoveredColIndex = colIndex;
        this.positionRowDots(table, row, rowIndex);
        this.positionColDots(table, cell, colIndex);
    }

    private cellAtColumnBoundary(table: HTMLTableElement, x: number): { cell: HTMLElement; side: string } | null {
        const row: HTMLTableRowElement | null = table.rows.item(0);
        if (!row) {
            return null;
        }
        const firstCell: HTMLTableCellElement | null = row.cells.item(0);
        const lastCell: HTMLTableCellElement | null = row.cells.item(row.cells.length - 1);
        if (!firstCell || !lastCell ||
            x < firstCell.getBoundingClientRect().left ||
            x > lastCell.getBoundingClientRect().right) {
            return null;
        }
        let closest: { cell: HTMLElement; side: string; distance: number } | null = null;
        for (let cellIndex: number = 0; cellIndex < row.cells.length; cellIndex++) {
            const cell: HTMLTableCellElement | null = row.cells.item(cellIndex);
            if (!cell) {
                continue;
            }
            const rect: DOMRect = cell.getBoundingClientRect();
            const leftDistance: number = Math.abs(x - rect.left);
            if (!closest || leftDistance < closest.distance) {
                closest = { cell, side: 'left', distance: leftDistance };
            }
            const rightDistance: number = Math.abs(x - rect.right);
            if (rightDistance < closest.distance) {
                closest = { cell, side: 'right', distance: rightDistance };
            }
        }
        return closest ? { cell: closest.cell, side: closest.side } : null;
    }

    /**
     * Overlays are suppressed only while a cell-selection drag is in
     * progress (mouse button held during a multi-cell selection). A
     * gripper-produced selection keeps the quick-insert controls available
     * so the selected row / column shows its insert controls immediately.
     *
     * @param {MouseEvent} [event] - The current mouse move event, when available.
     * @returns {boolean} True when overlays must stay hidden.
     */
    private isSuppressed(event?: MouseEvent): boolean {
        if (!(this.view.state.selection instanceof PMCellSelection)) {
            return false;
        }
        // Custom or synthetic invocations may pass no event; treat them as
        // drag-free so gripper selections keep the controls visible.
        return !!event && event.buttons !== 0;
    }

    private ensureOverlays(table: HTMLTableElement): void {
        // Outside the editable DOM: ProseMirror strips nodes it owns on view
        // updates. The host is paired with this table and stays on the body.
        if (!this.dom.contains(table)) {
            return;
        }
        const host: HTMLElement = tableControlHost(table, getTableControlHost(this.dom));
        if (this.overlayHost !== host || !this.overlays) {
            this.removeOverlays();
            this.overlayHost = host;
            this.overlays = this.createOverlays(host);
        }
    }

    private createOverlays(host: HTMLElement): OverlayBag {
        const bag: OverlayBag = {
            rowDotTop: this.makeDot(),
            rowDotBottom: this.makeDot(),
            rowHitTop: this.makeHit('row', 'top'),
            rowHitBottom: this.makeHit('row', 'bottom'),
            rowLine: this.makeLine(true),
            rowButton: this.makeButton(),
            colDotLeft: this.makeDot(),
            colDotRight: this.makeDot(),
            colHitLeft: this.makeHit('col', 'left'),
            colHitRight: this.makeHit('col', 'right'),
            colLine: this.makeLine(false),
            colButton: this.makeButton()
        };
        this.overlayElements(bag).forEach((element: HTMLElement): void => { host.appendChild(element); });
        for (const element of [bag.rowHitTop, bag.rowHitBottom, bag.colHitLeft, bag.colHitRight, bag.rowButton, bag.colButton]) {
            element.addEventListener('mousemove', this.onMouseMove);
        }
        for (const element of [bag.rowButton, bag.colButton]) {
            element.addEventListener('click', this.onInsertClick);
        }
        this.bindHit(bag.rowHitTop, bag.rowDotTop, true, 'top');
        this.bindHit(bag.rowHitBottom, bag.rowDotBottom, true, 'bottom');
        this.bindHit(bag.colHitLeft, bag.colDotLeft, false, 'left');
        this.bindHit(bag.colHitRight, bag.colDotRight, false, 'right');
        return bag;
    }

    private overlayElements(bag: OverlayBag): HTMLElement[] {
        return [
            bag.rowDotTop, bag.rowDotBottom, bag.rowHitTop, bag.rowHitBottom, bag.rowLine, bag.rowButton,
            bag.colDotLeft, bag.colDotRight, bag.colHitLeft, bag.colHitRight, bag.colLine, bag.colButton
        ];
    }
    private bindHit(hit: HTMLElement, dot: HTMLElement, isRow: boolean, side: string): void {
        hit.addEventListener('mouseenter', (event: MouseEvent): void => {
            const related: EventTarget | null = event.relatedTarget;
            if (related instanceof Element && related.classList.contains(BUTTON_CLASS)) {
                return;
            }
            dot.style.visibility = 'hidden';
            if (isRow) {
                this.showRowLine(side);
            } else {
                this.showColLine(side);
            }
        });
        hit.addEventListener('mouseleave', (event: MouseEvent): void => {
            const related: EventTarget | null = event.relatedTarget;
            const movingOntoControl: boolean = related instanceof Element && (
                related.classList.contains(BUTTON_CLASS) ||
                related.classList.contains(HIT_CLASS) ||
                related.classList.contains(LINE_CLASS) ||
                related.closest('.' + ROW_NUMBER_CLASS) !== null
            );
            if (movingOntoControl) {
                return;
            }
            if (this.pointerNearActiveControl(event)) {
                return;
            }
            this.resetHover();
        });
    }

    private makeDot(): HTMLElement {
        const dot: HTMLElement = document.createElement('div');
        dot.className = DOT_CLASS;
        dot.setAttribute('aria-hidden', 'true');
        dot.setAttribute('contenteditable', 'false');
        this.applyBase(dot);
        dot.style.pointerEvents = 'none';
        return dot;
    }

    private makeHit(axis: string, side: string): HTMLElement {
        const hit: HTMLElement = document.createElement('div');
        hit.className = HIT_CLASS;
        hit.dataset.axis = axis;
        hit.dataset.side = side;
        hit.setAttribute('aria-hidden', 'true');
        hit.setAttribute('contenteditable', 'false');
        this.applyBase(hit);
        hit.style.pointerEvents = 'auto';
        return hit;
    }

    private makeLine(horizontal: boolean): HTMLElement {
        const line: HTMLElement = document.createElement('div');
        line.className = LINE_CLASS + (horizontal ? ' e-table-quick-insert-line-row' : ' e-table-quick-insert-line-col');
        line.setAttribute('aria-hidden', 'true');
        line.setAttribute('contenteditable', 'false');
        this.applyBase(line);
        line.style.display = 'none';
        line.style.pointerEvents = 'none';
        if (horizontal) {
            line.style.height = '2px';
        } else {
            line.style.width = '2px';
        }
        return line;
    }

    private makeButton(): HTMLElement {
        const button: HTMLButtonElement = document.createElement('button');
        button.type = 'button';
        button.className = BUTTON_CLASS + ' e-rte-table-resize';
        button.tabIndex = -1;
        button.setAttribute('contenteditable', 'false');
        this.applyBase(button);
        button.style.display = 'none';
        // Syncfusion circled-plus insert glyph (theme classes).
        const icon: HTMLElement = document.createElement('span');
        icon.className = 'e-icons e-table-quick-insert-icon';
        button.appendChild(icon);
        return button;
    }

    private applyBase(element: HTMLElement): void {
        // Fixed so coordinates are viewport deltas and no overflow ancestor clips them.
        element.style.position = 'absolute';
        // Above cell selection overlays (z-index 2) and column-resize handles (20).
        element.style.setProperty('z-index', '1000', 'important');
        element.style.boxSizing = 'border-box';
    }

    /**
     * True while the pointer is over, or traveling toward, a revealed control.
     *
     * @param {MouseEvent} event - Current pointer event.
     * @returns {boolean} Whether the pointer should keep the active control visible.
     */
    private pointerNearActiveControl(event: MouseEvent): boolean {
        const bag: OverlayBag | null = this.overlays;
        if (!bag) {
            return false;
        }
        const x: number = event.clientX;
        const y: number = event.clientY;
        for (const element of this.overlayElements(bag)) {
            if (element.style.display === 'none') {
                continue;
            }
            const rect: DOMRect = element.getBoundingClientRect();
            if (rect.width === 0 && rect.height === 0) {
                continue;
            }
            const pad: number = 12;
            if (x >= rect.left - pad && x <= rect.right + pad && y >= rect.top - pad && y <= rect.bottom + pad) {
                return true;
            }
        }
        return false;
    }

    /**
     * Rectangle the row controls attach to. A hovered cell that spans several
     * rows (or sits in a row left empty by a merge, which has no height) owns
     * the boundary, so its own rectangle is used instead of the row's.
     *
     * @param {HTMLTableRowElement} row - The hovered DOM row.
     * @returns {DOMRect} Rectangle for the row dots and the row insert line.
     */
    private hoveredRowSpan(row: HTMLTableRowElement): number {
        const cell: HTMLElement | null = this.hoveredCell;
        const span: number = cell && cell.parentElement === row ? (cell as HTMLTableCellElement).rowSpan : 1;
        return span > 0 ? span : 1;
    }

    private mergedCellAt(table: HTMLTableElement, axis: 'row' | 'col', index: number): MergedCellSpan | null {
        if (axis === 'row') {
            for (let r: number = 0; r < table.rows.length; r++) {
                const row: HTMLTableRowElement | null = table.rows.item(r);
                const cell: HTMLTableCellElement | null = row ? row.cells.item(0) : null;
                if (row && cell && cell.rowSpan > 1 && index >= row.rowIndex && index < row.rowIndex + cell.rowSpan) {
                    return { cell: cell, start: row.rowIndex, end: row.rowIndex + cell.rowSpan };
                }
            }
            return null;
        }
        const cell: HTMLElement | null = this.cellAt(table, 0, index);
        if (!cell || cellSpan(cell) <= 1) {
            return null;
        }
        const start: number = this.domColIndex(cell);
        return { cell: cell, start: start, end: start + cellSpan(cell) };
    }

    private rowRectOf(table: HTMLTableElement, row: HTMLTableRowElement): DOMRect {
        const rowSpan: MergedCellSpan | null = this.mergedCellAt(table, 'row', row.rowIndex);
        if (rowSpan) {
            return rowSpan.cell.getBoundingClientRect();
        }
        // A frozen row is displaced by a transform on its cells; the <tr> keeps its layout position.
        const frozenCell: HTMLTableCellElement | null = row.classList.contains(FROZEN_ROW_CLASS) ? row.cells.item(0) : null;
        const rowRect: DOMRect = (frozenCell || row).getBoundingClientRect();
        const cell: HTMLElement | null = this.hoveredCell;
        if (cell && cell.parentElement === row &&
            ((cell as HTMLTableCellElement).rowSpan > 1 || rowRect.height === 0)) {
            return cell.getBoundingClientRect();
        }
        return rowRect;
    }

    private positionRowDots(table: HTMLTableElement, row: HTMLTableRowElement, rowIndex: number): void {
        const bag: OverlayBag | null = this.overlays;
        const host: HTMLElement | null = this.overlayHost;
        if (!bag || !host) {
            return;
        }
        const rowSpan: MergedCellSpan | null = this.mergedCellAt(table, 'row', rowIndex);
        const rowRect: DOMRect = this.rowRectOf(table, row);
        const tableRect: DOMRect = table.getBoundingClientRect();
        const x: number = tableRect.left - 12 - rowNumberShift(getTableControlHost(this.dom), table, this.shows);
        const leftVisible: boolean = !this.shows(table) || isTableLeftEdgeVisible(table);
        const hideTop: boolean = this.isRowAboveHidden(table, rowSpan ? rowSpan.start : rowIndex);
        this.place(bag.rowDotTop, x, rowRect.top - 5, !hideTop && leftVisible);
        bag.rowDotTop.style.visibility = '';
        this.place(bag.rowHitTop, x - 6, rowRect.top - 9, !hideTop && leftVisible);
        this.place(bag.rowDotBottom, x, rowRect.bottom - 5, leftVisible);
        bag.rowDotBottom.style.visibility = '';
        this.place(bag.rowHitBottom, x - 6, rowRect.bottom - 9, leftVisible);
        bag.rowHitTop.dataset.rowIndex = String(rowSpan ? rowSpan.start : rowIndex);
        bag.rowHitBottom.dataset.rowIndex = String(rowSpan ? rowSpan.end : rowIndex + this.hoveredRowSpan(row));
        bag.rowButton.dataset.rowIndex = bag.rowHitBottom.dataset.rowIndex;
    }

    private positionColDots(table: HTMLTableElement, cell: HTMLElement, colIndex: number): void {
        const bag: OverlayBag | null = this.overlays;
        const host: HTMLElement | null = this.overlayHost;
        if (!bag || !host) {
            return;
        }
        const colSpan: MergedCellSpan | null = this.mergedCellAt(table, 'col', colIndex);
        const controlCell: HTMLElement = colSpan ? colSpan.cell : cell;
        const cellRect: DOMRect = controlCell.getBoundingClientRect();
        const tableRect: DOMRect = table.getBoundingClientRect();
        // Fully above the table, tucked close to the table's top edge.
        const y: number = tableRect.top - 12;
        const index: number = colSpan ? colSpan.start : (colIndex >= 0 ? colIndex : this.domColIndex(cell));
        const endIndex: number = colSpan ? colSpan.end : index + cellSpan(cell);
        const firstBoundary: boolean = index === 0;
        const rowNumbersEnabled: boolean = this.shows(table);
        let leftIn: boolean = true;
        let rightIn: boolean = true;
        if (rowNumbersEnabled) {
            const range: { left: number; right: number } = visibleHorizontalRange(table);
            leftIn = cellRect.left >= range.left && cellRect.left <= range.right;
            rightIn = cellRect.right >= range.left && cellRect.right <= range.right;
        }
        this.place(bag.colDotLeft, cellRect.left - 5, y, !firstBoundary && leftIn);
        this.place(bag.colHitLeft, cellRect.left - 9, y - 6, !firstBoundary && leftIn);
        this.place(bag.colDotRight, cellRect.right - 5, y, rightIn);
        this.place(bag.colHitRight, cellRect.right - 9, y - 6, rightIn);
        bag.colDotLeft.style.visibility = '';
        bag.colDotRight.style.visibility = '';
        bag.colHitLeft.dataset.colIndex = String(index);
        bag.colHitRight.dataset.colIndex = String(endIndex);
        bag.colButton.dataset.colIndex = bag.colHitRight.dataset.colIndex;
    }

    /**
     * Shows the (+) for a boundary the pointer is already over.
     *
     * @param {MouseEvent} [event] - Pointer event, or the last known position.
     * @returns {void}
     */
    private revealControlUnderPointer(event?: MouseEvent): void {
        const bag: OverlayBag | null = this.overlays;
        if (!bag) {
            return;
        }
        const x: number = event ? event.clientX : this.lastPointerX;
        const y: number = event ? event.clientY : this.lastPointerY;
        if (event) {
            this.lastPointerX = event.clientX;
            this.lastPointerY = event.clientY;
        }
        if (x < 0 || y < 0) {
            return;
        }
        const colSide: string | null = this.sideUnderPointer(x, y, [
            { element: bag.colHitLeft, side: 'left' },
            { element: bag.colHitRight, side: 'right' },
            { element: bag.colDotLeft, side: 'left' },
            { element: bag.colDotRight, side: 'right' }
        ]);
        if (colSide) {
            this.showColLine(colSide);
            return;
        }
        const rowSide: string | null = this.sideUnderPointer(x, y, [
            { element: bag.rowHitTop, side: 'top' },
            { element: bag.rowHitBottom, side: 'bottom' },
            { element: bag.rowDotTop, side: 'top' },
            { element: bag.rowDotBottom, side: 'bottom' }
        ]);
        if (rowSide) {
            this.showRowLine(rowSide);
        }
    }

    private sideUnderPointer(
        x: number,
        y: number,
        candidates: Array<{ element: HTMLElement; side: string }>
    ): string | null {
        for (const candidate of candidates) {
            if (candidate.element.style.display === 'none') {
                continue;
            }
            const rect: DOMRect = candidate.element.getBoundingClientRect();
            if (rect.width === 0 && rect.height === 0) {
                continue;
            }
            const pad: number = 4;
            if (x >= rect.left - pad && x <= rect.right + pad && y >= rect.top - pad && y <= rect.bottom + pad) {
                return candidate.side;
            }
        }
        return null;
    }
    /**
     * True when the "insert row above" control must be hidden at the first
     * row boundary or when every row is a header row.
     *
     * @param {HTMLTableElement} tableEl - Hovered table element.
     * @param {number} rowIndex - Index of the hovered row.
     * @returns {boolean} True when inserting above the hovered row is disallowed.
     */
    private isRowAboveHidden(tableEl: HTMLTableElement, rowIndex: number): boolean {
        const located: { table: PMNode; map: PMTableMap } | null = this.locateTable(tableEl);
        if (!located) {
            return false;
        }
        const map: PMTableMap = located.map;
        let headerRowCount: number = 0;
        for (let r: number = 0; r < located.table.childCount; r++) {
            const rowNode: PMNode = located.table.child(r);
            if (rowNode.childCount > 0 && rowNode.child(0).type.name === 'tableHeader') {
                headerRowCount++;
            } else {
                break;
            }
        }
        const headerOnly: boolean = headerRowCount === located.table.childCount;
        return headerOnly || (rowIndex === 0 && map.height > 0);
    }

    private showRowLine(side: string): void {
        const bag: OverlayBag | null = this.overlays;
        const table: HTMLTableElement | null = this.hoveredTable;
        const host: HTMLElement | null = this.overlayHost;
        if (!bag || !table || !host) {
            return;
        }
        const tableRect: DOMRect = table.getBoundingClientRect();
        const row: HTMLTableRowElement | null = table.rows[this.hoveredRowIndex] || null;
        if (!row) {
            return;
        }
        const rowSpan: MergedCellSpan | null = this.mergedCellAt(table, 'row', this.hoveredRowIndex);
        const index: number = side === 'top'
            ? (rowSpan ? rowSpan.start : this.hoveredRowIndex)
            : (rowSpan ? rowSpan.end : this.hoveredRowIndex + this.hoveredRowSpan(row));
        if (side === 'top' && this.isRowAboveHidden(table, rowSpan ? rowSpan.start : this.hoveredRowIndex)) {
            bag.rowLine.style.display = 'none';
            bag.rowButton.style.display = 'none';
            return;
        }
        const rowRect: DOMRect = this.rowRectOf(table, row);
        const rowNumbersWidth: number = rowNumberShift(getTableControlHost(this.dom), table, this.shows);
        const visibleBounds: { top: number; bottom: number; left: number; right: number } =
            this.visibleTableBounds(table, tableRect, rowNumbersWidth > 0);
        const lineLeft: number = Math.max(tableRect.left - rowNumbersWidth, visibleBounds.left);
        const lineRight: number = Math.min(tableRect.right, visibleBounds.right);
        if (lineRight <= lineLeft) {
            bag.rowLine.style.display = 'none';
            return;
        }
        const top: number = (side === 'top' ? rowRect.top : rowRect.bottom) - 1;
        const rowIndex: string = String(index);
        const hit: HTMLElement = side === 'top' ? bag.rowHitTop : bag.rowHitBottom;
        const hitRect: DOMRect = hit.getBoundingClientRect();
        bag.rowLine.style.display = 'block';
        bag.rowLine.style.left = hostOffset(bag.rowLine, lineLeft - 1, false) + 'px';
        bag.rowLine.style.top = hostOffset(bag.rowLine, top - 1, true) + 'px';
        bag.rowLine.style.width = (lineRight - lineLeft) + 'px';
        // Cover the boundary hit so the pointer stays on the control.
        bag.rowButton.style.display = 'block';
        bag.rowButton.style.left = hostOffset(bag.rowButton, hitRect.left - 3 , false) + 'px';
        bag.rowButton.style.top = hostOffset(bag.rowButton, hitRect.top - 1 , true) + 'px';
        bag.rowButton.dataset.axis = 'row';
        bag.rowButton.dataset.rowIndex = rowIndex;
        bag.rowButton.setAttribute('aria-label', side === 'top' ? 'Insert row above' : 'Insert row below');
    }

    private showColLine(side: string, hoveredCell?: HTMLElement): void {
        const bag: OverlayBag | null = this.overlays;
        const table: HTMLTableElement | null = this.hoveredTable;
        const host: HTMLElement | null = this.overlayHost;
        if (!bag || !table || !host) {
            return;
        }
        const rowEl: HTMLTableRowElement | undefined = table.rows[this.hoveredRowIndex];
        const colSpan: MergedCellSpan | null = this.mergedCellAt(table, 'col', this.hoveredColIndex);
        const cell: HTMLElement | null = colSpan ? colSpan.cell : hoveredCell
            || this.cellAt(table, this.hoveredRowIndex, Math.max(0, this.hoveredColIndex))
            || (rowEl ? rowEl.cells[0] : null);
        if (!cell) {
            return;
        }
        const cellRect: DOMRect = cell.getBoundingClientRect();
        const tableRect: DOMRect = table.getBoundingClientRect();
        const boundary: number = side === 'left' ? cellRect.left : cellRect.right;
        const hit: HTMLElement = side === 'left' ? bag.colHitLeft : bag.colHitRight;
        const dot: HTMLElement = side === 'left' ? bag.colDotLeft : bag.colDotRight;
        const index: string = hit.dataset.colIndex || String(this.hoveredColIndex);
        if (side === 'left' && Number(index) === 0) {
            bag.colLine.style.display = 'none';
            bag.colButton.style.display = 'none';
            dot.style.visibility = '';
            return;
        }
        const visibleBounds: { top: number; bottom: number; left: number; right: number } =
            this.visibleTableBounds(table, tableRect);
        const lineTop: number = Math.max(tableRect.top, visibleBounds.top);
        const lineBottom: number = Math.min(tableRect.bottom, visibleBounds.bottom);
        if (lineBottom <= lineTop) {
            bag.colLine.style.display = 'none';
            return;
        }
        dot.style.visibility = 'hidden';
        bag.colLine.style.display = 'block';
        bag.colLine.style.left = hostOffset(bag.colLine, boundary - 2, false) + 'px';
        bag.colLine.style.top = hostOffset(bag.colLine, lineTop, true) - 1 + 'px';
        bag.colLine.style.height = (lineBottom - lineTop) - 0.5 + 'px';
        bag.colLine.style.pointerEvents = 'none';
        // Keep the (+) at the table's top edge, aligned with the column boundary.
        const buttonSize: number = 16;
        bag.colButton.style.display = 'block';
        bag.colButton.style.setProperty('z-index', '2147483647', 'important');
        bag.colButton.style.left = hostOffset(bag.colButton, boundary - (buttonSize / 2) - 1, false) + 'px';
        bag.colButton.style.top = hostOffset(bag.colButton, tableRect.top - 20, true) + 'px';
        bag.colButton.dataset.axis = 'col';
        bag.colButton.dataset.colIndex = index;
        bag.colButton.setAttribute('aria-label', side === 'left' ? 'Insert column left' : 'Insert column right');
    }

    /**
     * Intersects the table rectangle with the viewport and overflow ancestors
     * so guides never extend outside the visible scroll area.
     *
     * @param {HTMLTableElement} table - Hovered table element.
     * @param {DOMRect} tableRect - Current table bounding rectangle.
     * @param {boolean} extendRowNumberGutter - Whether the guide extends left beyond the table wrapper.
     * @returns {Object} Visible bounds in viewport coordinates.
     */
    private visibleTableBounds(
        table: HTMLTableElement,
        tableRect: DOMRect,
        extendRowNumberGutter: boolean = false
    ): { top: number; bottom: number; left: number; right: number } {
        const view: Window | null = this.dom.ownerDocument.defaultView;
        let top: number = 0;
        let bottom: number = view ? view.innerHeight : tableRect.bottom;
        let left: number = 0;
        let right: number = view ? view.innerWidth : tableRect.right;
        let ancestor: HTMLElement | null = table.parentElement;
        while (ancestor) {
            const style: CSSStyleDeclaration = view
                ? view.getComputedStyle(ancestor)
                : getComputedStyle(ancestor);
            if (/(auto|scroll|hidden|clip)/.test(style.overflowY)) {
                const rect: DOMRect = ancestor.getBoundingClientRect();
                const clipTop: number = rect.top + ancestor.clientTop;
                top = Math.max(top, clipTop);
                bottom = Math.min(bottom, clipTop + ancestor.clientHeight);
            }
            if (/(auto|scroll|hidden|clip)/.test(style.overflowX)) {
                const rect: DOMRect = ancestor.getBoundingClientRect();
                const clipLeft: number = rect.left + ancestor.clientLeft;
                if (!extendRowNumberGutter || !this.dom.contains(ancestor)) {
                    left = Math.max(left, clipLeft);
                }
                right = Math.min(right, clipLeft + ancestor.clientWidth);
            }
            ancestor = ancestor.parentElement;
        }
        return { top, bottom, left, right };
    }

    /**
     * Resolve the document cell path for the hovered row/column so the
     * insertion can be anchored to the hovered cell — independent of the
     * editor cursor.
     *
     * @param {HTMLTableElement} tableEl - Hovered table element.
     * @param {number} rowIndex - Hovered DOM row index.
     * @param {number} colIndex - Hovered logical column index.
     * @returns {number[] | null} Cell path from the document root, or null.
     */
    private anchorCellPath(tableEl: HTMLTableElement, rowIndex: number, colIndex: number): number[] | null {
        const row: HTMLTableRowElement | undefined = tableEl.rows[rowIndex as number];
        const cell: HTMLElement | null = row
            ? this.cellAt(tableEl, rowIndex, Math.max(0, colIndex)) || (row.cells[0] as HTMLElement | undefined) || null
            : null;
        let cellPos: number;
        try {
            cellPos = cell ? this.view.posAtDOM(cell, 0) : this.gridCellPos(tableEl, rowIndex, colIndex);
        } catch (_error) {
            return null;
        }
        if (cellPos < 0) {
            return null;
        }
        const $pos: PMResolvedPos = this.view.state.doc.resolve(cellPos);
        // $pos is inside the cell: collect the child index at each level from
        // the document root down to the cell's row/column pair.
        const indices: number[] = [];
        for (let depth: number = 1; depth <= $pos.depth; depth++) {
            indices.push($pos.index(depth - 1));
        }
        return indices;
    }

    /**
     * Position just inside the cell that covers a grid slot. Used when the DOM
     * row holds no cell of its own because a merged cell above covers it.
     *
     * @param {HTMLTableElement} tableEl - Hovered table element.
     * @param {number} rowIndex - Grid row index.
     * @param {number} colIndex - Grid column index.
     * @returns {number} Document position inside the covering cell, or -1.
     */
    private gridCellPos(tableEl: HTMLTableElement, rowIndex: number, colIndex: number): number {
        const located: { pos: number; table: PMNode; map: PMTableMap } | null = this.locateTable(tableEl);
        if (!located) {
            return -1;
        }
        const col: number = Math.max(colIndex, 0);
        if (rowIndex < 0 || rowIndex >= located.map.height || col >= located.map.width) {
            return -1;
        }
        return located.pos + 1 + located.map.map[rowIndex * located.map.width + col] + 1;
    }

    private handleInsertClick(event: MouseEvent): void {
        const target: Element | null = event.target instanceof Element ? event.target : null;
        const button: HTMLElement | null = target ? target.closest('.' + BUTTON_CLASS) as HTMLElement | null : null;
        if (!button || !this.hoveredTable) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();

        const axis: string | undefined = button.dataset.axis;
        const index: number = axis === 'row'
            ? Number(button.dataset.rowIndex)
            : Number(button.dataset.colIndex);
        if (!Number.isInteger(index)) {
            return;
        }

        // Merged row/column controls use their merged cell as the insertion anchor.
        const rowSpan: MergedCellSpan | null =
            axis === 'row' ? this.mergedCellAt(this.hoveredTable, 'row', this.hoveredRowIndex) : null;
        const colSpan: MergedCellSpan | null =
            axis === 'col' ? this.mergedCellAt(this.hoveredTable, 'col', this.hoveredColIndex) : null;
        const anchorRow: number = rowSpan
            ? rowSpan.start
            : (colSpan ? 0 : Math.max(0, Math.min(this.hoveredRowIndex, this.hoveredTable.rows.length - 1)));
        const anchorCol: number = rowSpan ? 0 : (colSpan ? colSpan.start : Math.max(0, this.hoveredColIndex));

        const cellPath: number[] | null = this.anchorCellPath(this.hoveredTable, anchorRow, anchorCol);
        if (!cellPath) {
            return;
        }

        const state: PMEditorState = this.view.state;
        const collected: { tr: PMTransaction | null } = { tr: null };
        const dispatch: (tr: PMTransaction) => void = (tr: PMTransaction): void => {
            collected.tr = tr;
        };
        const anchor: { cellPath: number[] } = { cellPath: cellPath };
        const success: boolean = axis === 'row'
            ? (index <= this.hoveredRowIndex
                ? insertRowBefore(state, dispatch, anchor)
                : insertRowAfter(state, dispatch, anchor))
            : (index <= this.hoveredColIndex
                ? insertColumnBefore(state, dispatch, anchor)
                : insertColumnAfter(state, dispatch, anchor));
        if (success && collected.tr) {
            collected.tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
            collected.tr.scrollIntoView();
            this.view.dispatch(collected.tr);
            this.view.focus();
        }
        this.hideAll();
        const view: PMEditorView = this.view;
        requestAnimationFrame((): void => {
            if (view.dom.isConnected) {
                this.hideAll();
            }
        });
    }

    private locateTable(tableEl: HTMLTableElement): { pos: number; table: PMNode; map: PMTableMap } | null {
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
        return { pos: found.pos, table: found.node, map: PMTableMap.get(found.node) };
    }

    /**
     * Column index from the DOM row, used when the PM position cannot be resolved.
     *
     * @param {HTMLElement} cell - Hovered cell.
     * @returns {number} Zero-based column index, or 0.
     */
    private domColIndex(cell: HTMLElement): number {
        const row: HTMLTableRowElement | null = cell.parentElement as HTMLTableRowElement | null;
        if (!row) {
            return 0;
        }
        let index: number = 0;
        for (let i: number = 0; i < row.cells.length; i++) {
            const current: HTMLTableCellElement = row.cells[i as number];
            if (current === cell) {
                return index;
            }
            index += current.colSpan || 1;
        }
        return 0;
    }

    private resolveLogicalColIndex(tableEl: HTMLTableElement, cell: HTMLElement): number {
        const located: { pos: number; map: PMTableMap } | null = this.locateTable(tableEl);
        if (!located) {
            return -1;
        }
        let cellPos: number;
        try {
            cellPos = this.view.posAtDOM(cell, 0);
        } catch (_error) {
            return -1;
        }
        // posAtDOM resolves inside the cell, one past its opening token.
        const relative: number = cellPos - 1 - (located.pos + 1);
        try {
            return located.map.findCell(relative).left;
        } catch (_error) {
            return -1;
        }
    }

    private cellAt(table: HTMLTableElement, rowIndex: number, colIndex: number): HTMLElement | null {
        const row: HTMLTableRowElement | undefined = table.rows[rowIndex as number];
        if (!row) {
            return null;
        }
        let cursor: number = 0;
        for (let i: number = 0; i < row.cells.length; i++) {
            const cell: HTMLTableCellElement = row.cells[i as number];
            const span: number = cell.colSpan || 1;
            if (colIndex >= cursor && colIndex < cursor + span) {
                return cell;
            }
            cursor += span;
        }
        return null;
    }

    private place(element: HTMLElement, left: number, top: number, visible: boolean): void {
        element.style.left = hostOffset(element, left, false) + 'px';
        element.style.top = hostOffset(element, top, true) + 'px';
        element.style.display = visible ? 'block' : 'none';
    }

    private hideAll(): void {
        const bag: OverlayBag | null = this.overlays;
        if (!bag) {
            return;
        }
        const elements: HTMLElement[] = [
            bag.rowDotTop, bag.rowDotBottom, bag.rowHitTop, bag.rowHitBottom,
            bag.colDotLeft, bag.colDotRight, bag.colHitLeft, bag.colHitRight,
            bag.rowLine, bag.colLine, bag.rowButton, bag.colButton
        ];
        for (const element of elements) {
            element.style.display = 'none';
            element.style.visibility = '';
        }
    }

    private removeOverlays(): void {
        if (!this.overlays) {
            this.overlayHost = null;
            return;
        }
        for (const element of this.overlayElements(this.overlays)) {
            if (element.parentNode) {
                element.parentNode.removeChild(element);
            }
        }
        this.overlays = null;
        this.overlayHost = null;
    }
}

/**
 * Logical column span of a rendered cell.
 *
 * @param {HTMLElement} cell - Table cell element.
 * @returns {number} Column span, at least 1.
 */
function cellSpan(cell: HTMLElement): number {
    const span: number = (cell as HTMLTableCellElement).colSpan;
    return span > 0 ? span : 1;
}
