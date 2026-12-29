/**
 * table-row-numbers-plugin.ts — Sequential row-number labels beside tables.
 *
 * Labels live in the shared per-table control host, outside the editable DOM,
 * so they never enter the document, selection, clipboard or exported HTML and
 * no transaction is written. Numbers come from the rendered row order.
 *
 * @hidden
 */
import {
    PMPlugin, PMEditorView, PMEditorState, PMNode, PMCellSelection, PMTableMap, PMDecoration, PMDecorationSet
} from '../../../pm/pm-guard';
import {
    ROW_NUMBERS_CLASS, ROW_NUMBER_CLASS, TABLE_ROW_NUMBERS_ATTRIBUTE, ROW_NUMBER_WIDTH_PROPERTY,
    ROW_NUMBERS_ATTRIBUTE, ROW_NUMBER_SELECTED_CLASS, ROW_CONTROLS_GAP_PROPERTY, GRIPPER_SIZE
} from '../table-constants';
import { followFrozenRow, unfollowFrozenRow, isRowCoveredByFrozenHeader } from './table-freeze-plugin';
import { tableControlHost, isTableLeftEdgeVisible } from './table-control-host';
import {
    computeLabelBoxes, isLabelColumnVisible, clipLabel,
    RowExtent, LabelBox, VisibleBounds
} from './table-row-numbers';
import { readClassification } from '../adapters/table-header-helper';
import { effectiveShowRowNumbers } from '../commands/toggle-row-number';

/**
 * Creates the plugin that renders row-number labels.
 *
 * @param {boolean} defaultShow - Whether tables without their own `showRowNumbers` attribute are numbered.
 * @param {boolean} reserveControlsGap - Whether the row gripper or quick insert is enabled, so room is kept for them beside the numbers.
 * @returns {PMPlugin} Plugin whose view owns the labels.
 * @hidden
 */
export function createRowNumbersPlugin(defaultShow: boolean = true, reserveControlsGap: boolean = false): PMPlugin {
    return new PMPlugin({
        props: {
            // Marks each table that shows numbers, so layout can move that table alone.
            decorations(state: PMEditorState): PMDecorationSet {
                const marks: PMDecoration[] = [];
                state.doc.descendants((node: PMNode, pos: number): boolean => {
                    if (node.type.name === 'table' && effectiveShowRowNumbers(node, defaultShow)) {
                        marks.push(PMDecoration.node(pos, pos + node.nodeSize, { [TABLE_ROW_NUMBERS_ATTRIBUTE]: '' }));
                    }
                    return true;
                });
                return PMDecorationSet.create(state.doc, marks);
            }
        },
        view(view: PMEditorView): RowNumbersController {
            return new RowNumbersController(view, defaultShow, reserveControlsGap);
        }
    });
}

class RowNumbersController {
    private readonly view: PMEditorView;
    private readonly root: HTMLElement;
    private readonly containers: Map<HTMLTableElement, HTMLElement> = new Map();
    private columnWidth: number = 0;
    private measuredDigits: number = 0;
    private observer: ResizeObserver | null = null;
    private lastDoc: PMNode;
    private lastSelection: unknown;
    private frame: number = 0;
    private settle: boolean = false;
    private readonly onScroll: () => void;
    private readonly onResize: () => void;
    private readonly defaultShow: boolean;
    private readonly reserveControlsGap: boolean;
    /** Tables that currently show numbers, in the last rendered pass. */
    private numbered: Set<HTMLTableElement> = new Set();
    private listening: boolean = false;

    public constructor(view: PMEditorView, defaultShow: boolean, reserveControlsGap: boolean = false) {
        this.view = view;
        this.defaultShow = defaultShow;
        this.reserveControlsGap = reserveControlsGap;
        this.root = view.dom.parentElement || view.dom;
        this.lastDoc = view.state.doc;
        this.lastSelection = view.state.selection;
        this.sweepOrphans();
        this.onScroll = (): void => {
            this.settle = true;
            this.schedule();
        };
        this.onResize = (): void => { this.schedule(); };
        this.rowHeaderStates(Array.prototype.slice.call(view.dom.querySelectorAll('table')));
        this.syncRootAttribute();
        if (typeof ResizeObserver !== 'undefined') {
            this.observer = new ResizeObserver((): void => { this.schedule(); });
        }
        this.schedule();
    }

    public update(view: PMEditorView): void {
        // A selection change restyles labels (no re-measure needed, but it is
        // cheap and coalesced into the same frame).
        const selectionChanged: boolean = !view.state.selection.eq(this.lastSelection as typeof view.state.selection);
        if (view.state.doc.eq(this.lastDoc) && !selectionChanged) {
            return;
        }
        const docChanged: boolean = !view.state.doc.eq(this.lastDoc);
        this.lastDoc = view.state.doc;
        this.lastSelection = view.state.selection;
        if (docChanged) {
            // Labels follow Header Rows by row index; the freeze plugin has already re-measured them, so
            // re-binding now keeps every label on its own header in the same frame as the edit.
            this.render();
        }
        this.schedule();
    }

    public destroy(): void {
        if (this.frame) {
            cancelAnimationFrame(this.frame);
            this.frame = 0;
        }
        this.listening = true;
        this.numbered = new Set();
        this.syncListeners();
        if (this.observer) {
            this.observer.disconnect();
            this.observer = null;
        }
        this.containers.forEach((container: HTMLElement): void => {
            Array.prototype.forEach.call(container.children, (label: HTMLElement): void => { unfollowFrozenRow(label); });
            container.remove();
        });
        this.containers.clear();
        this.sweepOrphans();
        this.root.removeAttribute(ROW_NUMBERS_ATTRIBUTE);
        this.root.style.removeProperty(ROW_CONTROLS_GAP_PROPERTY);
        this.root.style.removeProperty(ROW_NUMBER_WIDTH_PROPERTY);
    }

    private sweepOrphans(): void {
        const stale: NodeListOf<Element> = this.root.querySelectorAll('.e-table-control-host > .' + ROW_NUMBERS_CLASS);
        stale.forEach((element: Element): void => { element.remove(); });
    }

    private schedule(): void {
        if (this.frame) {
            return;
        }
        this.frame = requestAnimationFrame((): void => {
            this.frame = 0;
            this.render();
            if (this.settle) {
                // One more pass after the last scroll event so labels land on
                // the final scroll position.
                this.settle = false;
                this.schedule();
            }
        });
    }

    private render(): void {
        const allTables: HTMLTableElement[] = Array.prototype.slice.call(this.view.dom.querySelectorAll('table'));
        const rowHeaders: Map<HTMLTableElement, boolean[]> = this.rowHeaderStates(allTables);
        // Only tables whose effective showRowNumbers is on are numbered; the rest lose their labels below.
        const tables: HTMLTableElement[] = allTables.filter((table: HTMLTableElement): boolean => this.numbered.has(table));
        this.syncRootAttribute();
        this.containers.forEach((container: HTMLElement, table: HTMLTableElement): void => {
            if (tables.indexOf(table) < 0) {
                Array.prototype.forEach.call(container.children, (label: HTMLElement): void => { unfollowFrozenRow(label); });
                container.remove();
                this.containers.delete(table);
                if (this.observer) {
                    this.observer.unobserve(table);
                }
            }
        });
        if (tables.length === 0) {
            this.root.style.removeProperty(ROW_NUMBER_WIDTH_PROPERTY);
            this.columnWidth = 0;
            this.measuredDigits = 0;
        }
        this.updateColumnWidth(tables, rowHeaders);
        for (const table of tables) {
            this.renderTable(table, rowHeaders.get(table) || []);
        }
    }

    /**
     * Marks the editor root so the theme can make room for the numbers; only set while at least one
     * table is numbered, so layouts without numbers are untouched.
     *
     * @returns {void}
     */
    private syncRootAttribute(): void {
        if (this.numbered.size > 0) {
            this.root.setAttribute(ROW_NUMBERS_ATTRIBUTE, '');
        } else {
            this.root.removeAttribute(ROW_NUMBERS_ATTRIBUTE);
        }
        // The strip is needed whenever the gripper or quick insert is enabled, numbered or not.
        if (this.reserveControlsGap) {
            this.root.style.setProperty(ROW_CONTROLS_GAP_PROPERTY, GRIPPER_SIZE + 'px');
        } else {
            this.root.style.removeProperty(ROW_CONTROLS_GAP_PROPERTY);
        }
        this.syncListeners();
    }

    /**
     * Listens to scroll and resize only while a table is numbered, so an editor without row numbers
     * pays nothing for the plugin.
     *
     * @returns {void}
     */
    private syncListeners(): void {
        const wanted: boolean = this.numbered.size > 0;
        if (wanted === this.listening) {
            return;
        }
        this.listening = wanted;
        const doc: Document = this.view.dom.ownerDocument;
        if (wanted) {
            doc.addEventListener('scroll', this.onScroll, true);
            window.addEventListener('resize', this.onResize);
        } else {
            doc.removeEventListener('scroll', this.onScroll, true);
            window.removeEventListener('resize', this.onResize);
        }
    }

    private rowHeaderStates(tables: HTMLTableElement[]): Map<HTMLTableElement, boolean[]> {
        this.numbered = new Set<HTMLTableElement>();
        const rowHeaders: Map<HTMLTableElement, boolean[]> = new Map<HTMLTableElement, boolean[]>();
        const targetTables: Set<HTMLTableElement> = new Set<HTMLTableElement>(tables);
        let tableOrdinal: number = 0;

        this.view.state.doc.descendants((node: PMNode, pos: number): void => {
            if (node.type.name !== 'table') {
                return;
            }

            // Document order equals DOM order, so the Nth table node renders as the Nth <table> when the
            // view cannot resolve the node's own element.
            const ordinal: number = tableOrdinal++;
            const nodeDOM: Node | null = this.view.nodeDOM(pos);
            const table: HTMLTableElement | undefined = !nodeDOM
                ? tables[ordinal as number]
                : (nodeDOM instanceof HTMLTableElement
                    ? nodeDOM
                    : Array.from(targetTables).find((candidate: HTMLTableElement): boolean =>
                        nodeDOM.contains(candidate)
                    ));
            if (!table || !targetTables.has(table)) {
                return;
            }

            const classification: ReturnType<typeof readClassification> =
                readClassification(node, PMTableMap.get(node));
            rowHeaders.set(table, classification.rows);
            if (effectiveShowRowNumbers(node, this.defaultShow)) {
                this.numbered.add(table);
            }
        });

        return rowHeaders;
    }

    private updateColumnWidth(tables: HTMLTableElement[], rowHeaders: Map<HTMLTableElement, boolean[]>): void {
        let digits: number = 0;
        for (const table of tables) {
            const headers: boolean[] = rowHeaders.get(table) || [];
            let numberCount: number = table.rows.length;
            for (let i: number = 0; i < headers.length; i++) {
                if (headers[i as number]) {
                    numberCount--;
                }
            }
            if (numberCount > 0) {
                digits = Math.max(digits, String(numberCount).length);
            }
        }
        if (digits === 0) {
            this.columnWidth = 0;
            this.measuredDigits = 0;
            this.root.style.removeProperty(ROW_NUMBER_WIDTH_PROPERTY);
            return;
        }
        if (digits === this.measuredDigits && this.columnWidth > 0) {
            return;
        }

        const probe: HTMLElement = this.root.ownerDocument.createElement('div');
        probe.className = ROW_NUMBER_CLASS;
        probe.textContent = '8'.repeat(digits);
        probe.style.position = 'absolute';
        probe.style.display = 'flex';
        probe.style.width = 'max-content';
        probe.style.whiteSpace = 'nowrap';
        probe.style.visibility = 'hidden';
        probe.style.boxSizing = 'border-box';
        this.root.appendChild(probe);
        let measuredWidth: number = probe.getBoundingClientRect().width;
        if (measuredWidth === 0) {
            const context: CanvasRenderingContext2D | null = this.root.ownerDocument.createElement('canvas').getContext('2d');
            if (context) {
                const style: CSSStyleDeclaration = getComputedStyle(probe);
                context.font = style.font;
                measuredWidth = context.measureText(probe.textContent || '').width +
                    (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0) +
                    (parseFloat(style.borderLeftWidth) || 0) + (parseFloat(style.borderRightWidth) || 0);
                measuredWidth = Math.max(measuredWidth, parseFloat(style.minWidth) || 0);
            }
        }
        probe.remove();
        if (measuredWidth > 0) {
            this.columnWidth = Math.ceil(measuredWidth);
            this.measuredDigits = digits;
            this.root.style.setProperty(ROW_NUMBER_WIDTH_PROPERTY, this.columnWidth + 'px');
        }
    }

    private renderTable(table: HTMLTableElement, headers: boolean[]): void {
        const rows: HTMLTableRowElement[] = Array.prototype.slice.call(table.rows);
        const tableRect: DOMRect = table.getBoundingClientRect();
        // The <tr> keeps its layout position even while a frozen row's cells are displaced;
        // the label of a frozen row is displaced by the freeze animation itself (see below).
        const extents: RowExtent[] = rows.map((row: HTMLTableRowElement): RowExtent => {
            const rect: DOMRect = row.getBoundingClientRect();
            return { top: rect.top, bottom: rect.bottom };
        });
        const boxes: LabelBox[] | null = computeLabelBoxes(extents);
        const bounds: VisibleBounds = this.visibleBounds(table);
        // The labels sit against the table; grippers and quick insert are
        // pushed outwards past them.
        const columnLeft: number = tableRect.left - this.columnWidth;
        if (!boxes || !isLabelColumnVisible(columnLeft, bounds) || !isTableLeftEdgeVisible(table)) {
            const existing: HTMLElement | undefined = this.containers.get(table);
            if (existing) {
                this.fit(existing, 0);
            }
            return;
        }
        const container: HTMLElement = this.containerFor(table);
        this.fit(container, boxes.length);
        const hostRect: DOMRect = (container.parentElement as HTMLElement).getBoundingClientRect();
        const labels: HTMLCollection = container.children;
        let bodyIndex: number = 0;
        for (let i: number = 0; i < boxes.length; i++) {
            const label: HTMLElement = labels[i as number] as HTMLElement;
            const isHeader: boolean = headers[i as number] === true;
            const text: string = isHeader ? '' : String(++bodyIndex);

            label.style.width = this.columnWidth + 'px';
            if (label.textContent !== text) {
                label.textContent = text;
            }
            label.style.left = (columnLeft - hostRect.left) + 'px';
            // Collapsed borders: the row rectangle runs between border
            // centres, so extend half a border each side (same as the gripper).
            label.style.top = (boxes[i as number].top - 0.5 - hostRect.top) + 'px';
            label.style.height = (boxes[i as number].height + 1) + 'px';
            this.markSelected(label, rows[i as number]);
            // A frozen Header Row's label runs the same scroll-linked animation as the row's cells,
            // so it is displaced with them in the same frame. It is therefore not clipped by its
            // layout position: it is visible wherever the header currently is.
            if (followFrozenRow(label, table, i)) {
                label.style.display = 'flex';
                label.style.clipPath = '';
                continue;
            }
            const clip: { top: number; bottom: number } | null = clipLabel(boxes[i as number], bounds);
            // A row that a frozen Header Row lies over is not visible, so its number must not be hoverable either.
            if (!clip || isRowCoveredByFrozenHeader(table, i)) {
                label.style.display = 'none';
                continue;
            }
            label.style.display = 'flex';
            label.style.clipPath = 'inset(' + clip.top + 'px 0 ' + clip.bottom + 'px 0)';
        }
    }
    /**
     * Marks a label only when every cell in its row is selected. The look
     * comes from the theme, which styles the label like the selected cells.
     *
     * @param {HTMLElement} label - Row-number label.
     * @param {HTMLTableRowElement} row - Row the label belongs to.
     * @returns {void}
     */
    private markSelected(label: HTMLElement, row: HTMLTableRowElement): void {
        const cells: HTMLTableCellElement[] = Array.prototype.slice.call(row.cells);
        const selection: unknown = this.view.state.selection;
        const rowSelection: boolean = selection instanceof PMCellSelection && selection.isRowSelection();
        const selected: boolean = rowSelection && cells.length > 0 &&
            cells.every((cell: HTMLTableCellElement): boolean => cell.classList.contains('selectedCell'));
        label.classList.toggle(ROW_NUMBER_SELECTED_CLASS, selected);
    }

    private containerFor(table: HTMLTableElement): HTMLElement {
        const host: HTMLElement = tableControlHost(table, this.root);
        let container: HTMLElement | undefined = this.containers.get(table);
        if (container && container.parentElement === host) {
            return container;
        }
        container = table.ownerDocument.createElement('div');
        container.className = ROW_NUMBERS_CLASS;
        container.setAttribute('aria-hidden', 'true');
        container.style.position = 'absolute';
        container.style.left = '0';
        container.style.top = '0';
        container.style.pointerEvents = 'none';
        container.style.userSelect = 'none';
        host.appendChild(container);
        this.containers.set(table, container);
        if (this.observer) {
            this.observer.observe(table);
        }
        return container;
    }

    /**
     * Adds or removes labels at the end until the count matches.
     *
     * @param {HTMLElement} container - Label container of one table.
     * @param {number} count - Wanted number of labels.
     * @returns {void}
     */
    private fit(container: HTMLElement, count: number): void {
        while (container.children.length > count) {
            const last: HTMLElement = container.lastElementChild as HTMLElement;
            unfollowFrozenRow(last);
            last.remove();
        }
        while (container.children.length < count) {
            const label: HTMLElement = container.ownerDocument.createElement('div');
            label.className = ROW_NUMBER_CLASS;
            label.setAttribute('contenteditable', 'false');
            label.setAttribute('aria-hidden', 'true');
            label.style.position = 'absolute';
            label.style.width = this.columnWidth + 'px';
            label.style.boxSizing = 'border-box';
            label.style.pointerEvents = 'auto';
            label.style.cursor = 'default';
            label.style.userSelect = 'none';
            container.appendChild(label);
        }
    }

    private visibleBounds(table: HTMLTableElement): VisibleBounds {
        const win: Window | null = table.ownerDocument.defaultView;
        const bounds: VisibleBounds = {
            top: 0,
            bottom: win ? win.innerHeight : Infinity,
            left: 0,
            right: win ? win.innerWidth : Infinity
        };
        let ancestor: HTMLElement | null = table.parentElement;
        while (ancestor) {
            const style: CSSStyleDeclaration = (win || window).getComputedStyle(ancestor);
            const rect: DOMRect = ancestor.getBoundingClientRect();
            if (/(auto|scroll|hidden|clip)/.test(style.overflowY)) {
                const clipTop: number = rect.top + ancestor.clientTop;
                bounds.top = Math.max(bounds.top, clipTop);
                bounds.bottom = Math.min(bounds.bottom, clipTop + ancestor.clientHeight);
            }
            // Labels live in the host outside the editable DOM, so scrollers
            // inside it (the table wrapper) only clip them vertically.
            if (ancestor !== this.view.dom && !this.view.dom.contains(ancestor) &&
                /(auto|scroll|hidden|clip)/.test(style.overflowX)) {
                const clipLeft: number = rect.left + ancestor.clientLeft;
                bounds.left = Math.max(bounds.left, clipLeft);
                bounds.right = Math.min(bounds.right, clipLeft + ancestor.clientWidth);
            }
            ancestor = ancestor.parentElement;
        }
        return bounds;
    }
}
