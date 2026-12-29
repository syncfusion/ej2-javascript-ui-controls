/**
 * table-control-host.ts — Shared body-level control host for table overlays.
 *
 * The controls cannot live inside the editable DOM — ProseMirror removes
 * nodes it does not own on every view update — so each table gets its own
 * host appended to the editor root instead.
 *
 * @hidden
 */
import { ROW_NUMBERS_ATTRIBUTE, ROW_NUMBER_WIDTH_PROPERTY, GRIPPER_SIZE } from '../table-constants';
import { PMEditorView, PMNode, PMResolvedPos } from '../../../pm/pm-guard';
import { frozenRowRect, isRowCoveredByFrozenHeader } from './table-freeze-plugin';

/** @hidden */
export interface TableCellTarget {
    cell: HTMLTableCellElement;
    table: HTMLTableElement;
}

/**
 * Resolves the shared editor root used to host table controls.
 *
 * @param {HTMLElement} dom - Editable DOM of the editor.
 * @returns {HTMLElement} The control host root.
 * @hidden
 */
export function getTableControlHost(dom: HTMLElement): HTMLElement {
    return dom.parentElement || dom;
}

/**
 * Body-level host paired with one table.
 *
 * @param {HTMLTableElement} table - Table the controls belong to.
 * @param {HTMLElement} root - Editor root the host is appended to.
 * @returns {HTMLElement} The host for that table's controls.
 * @hidden
 */
export function tableControlHost(table: HTMLTableElement, root: HTMLElement): HTMLElement {
    const doc: Document = table.ownerDocument;
    let key: string | null = table.getAttribute('data-e-control-host');
    if (!key) {
        key = 'e-host-' + Math.random().toString(36).slice(2);
        table.setAttribute('data-e-control-host', key);
    }
    let host: HTMLElement | null = doc.querySelector('.e-table-control-host[data-e-control-host="' + key + '"]');
    if (!host) {
        host = doc.createElement('div');
        host.className = 'e-table-control-host';
        host.setAttribute('data-e-control-host', key);
        host.setAttribute('contenteditable', 'false');
        // Zero-size anchor at the editor root's origin. Children stay
        // position:fixed in viewport coordinates, and the root's overflow
        // clips them so they scroll with the editor instead of the page.
        host.style.position = 'absolute';
        host.style.left = '0';
        host.style.top = '0';
        host.style.width = '0';
        host.style.height = '0';
        host.style.overflow = 'visible';
        host.style.zIndex = '30';
    }
    if (getComputedStyle(root).position === 'static') {
        root.style.position = 'relative';
    }
    if (host.parentElement !== root) {
        root.appendChild(host);
    }
    return host;
}

/**
 * Horizontal room taken by row-number labels between the controls and the
 * table. Zero unless `showRowNumbers` is active, so controls only move when
 * numbering is on.
 *
 * @param {HTMLElement} root - Editor root the hosts are appended to.
 * @param {HTMLTableElement} table - When given, the shift applies only if this table shows row numbers.
 * @param {RowNumbersResolver} shows - Tells whether a given table shows row numbers.
 * @returns {number} Pixels the left-side controls shift outwards.
 * @hidden
 */
export function rowNumberShift(root: HTMLElement, table?: HTMLTableElement, shows?: RowNumbersResolver): number {
    if (!root.hasAttribute(ROW_NUMBERS_ATTRIBUTE) || (table && shows && !shows(table))) {
        return 0;
    }
    const width: number = parseFloat(root.style.getPropertyValue(ROW_NUMBER_WIDTH_PROPERTY));
    return Number.isFinite(width) ? width : 0;
}

/**
 * Horizontal range of the table that is actually visible: the intersection of
 * the viewport and every scrolling or clipping ancestor, including the
 * table's own horizontal scroller.
 *
 * @param {HTMLElement} table - Table element.
 * @returns {Object} Visible left and right edges in viewport coordinates.
 * @hidden
 */
export function visibleHorizontalRange(table: HTMLElement): { left: number; right: number } {
    const win: Window | null = table.ownerDocument.defaultView;
    let left: number = 0;
    let right: number = win ? win.innerWidth : Infinity;
    let ancestor: HTMLElement | null = table.parentElement;
    while (ancestor) {
        const style: CSSStyleDeclaration = (win || window).getComputedStyle(ancestor);
        if (/(auto|scroll|hidden|clip)/.test(style.overflowX)) {
            const rect: DOMRect = ancestor.getBoundingClientRect();
            left = Math.max(left, rect.left + ancestor.clientLeft);
            right = Math.min(right, rect.left + ancestor.clientLeft + ancestor.clientWidth);
        }
        ancestor = ancestor.parentElement;
    }
    return { left, right };
}

/**
 * Whether the table's left edge is inside the visible area. Controls that sit
 * left of the table (row grippers, row dots, row numbers) belong to that edge
 * and must be hidden once horizontal scrolling moves it out of view.
 *
 * @param {HTMLElement} table - Table element.
 * @returns {boolean} True when the left edge is visible.
 * @hidden
 */
export function isTableLeftEdgeVisible(table: HTMLElement): boolean {
    const range: { left: number; right: number } = visibleHorizontalRange(table);
    const left: number = table.getBoundingClientRect().left;
    return left >= range.left - 3 && left <= range.right;
}

/**
 * How much of a horizontal span is cut off by the visible area.
 *
 * @param {HTMLElement} table - Table the span belongs to.
 * @param {number} left - Span left edge (viewport).
 * @param {number} right - Span right edge (viewport).
 * @returns {Object | null} Amounts clipped on each side, or null when fully outside.
 * @hidden
 */
export function clipHorizontalSpan(table: HTMLElement, left: number, right: number): { left: number; right: number } | null {
    const range: { left: number; right: number } = visibleHorizontalRange(table);
    if (right <= range.left || left >= range.right) {
        return null;
    }
    return { left: Math.max(0, range.left - left), right: Math.max(0, right - range.right) };
}

/**
 * Row cell under a point in the row-number gutter: the strip left of a table
 * that holds the row numbers and the row grippers. Hovering it must behave
 * like hovering the row itself. Only active while `showRowNumbers` is on.
 *
 * @param {HTMLElement} dom - Editable DOM of the editor.
 * @param {number} x - Pointer x in viewport coordinates.
 * @param {number} y - Pointer y in viewport coordinates.
 * @param {RowNumbersResolver} shows - Tells whether a table shows row numbers; every table counts when omitted.
 * @returns {Object | null} The table and the row's first cell, or null outside any gutter.
 * @hidden
 */
export function cellInRowGutter(
    dom: HTMLElement,
    x: number,
    y: number,
    shows?: RowNumbersResolver
): { table: HTMLTableElement; cell: HTMLTableCellElement } | null {
    const root: HTMLElement = getTableControlHost(dom);
    const shift: number = rowNumberShift(root);
    if (!shift) {
        return null;
    }
    const tables: HTMLTableElement[] = Array.prototype.slice.call(dom.querySelectorAll('table'));
    for (const table of tables) {
        if (shows && !shows(table)) {
            continue;
        }
        const tableLeft: number = table.getBoundingClientRect().left;
        // Labels plus the 20px gripper strip beside them.
        if (x >= tableLeft || x < tableLeft - shift - GRIPPER_SIZE || !isTableLeftEdgeVisible(table)) {
            continue;
        }
        const rows: HTMLTableRowElement[] = Array.prototype.slice.call(table.rows);
        // A frozen Header Row is painted away from its <tr>, so it is matched by where it is painted.
        for (let i: number = 0; i < rows.length; i++) {
            const painted: { top: number; bottom: number } | null = frozenRowRect(table, i);
            if (painted && rows[i as number].cells[0] && y >= painted.top && y < painted.bottom) {
                return { table, cell: rows[i as number].cells[0] };
            }
        }
        for (let i: number = 0; i < rows.length; i++) {
            const rect: DOMRect = rows[i as number].getBoundingClientRect();
            const cell: HTMLTableCellElement | undefined = rows[i as number].cells[0];
            // A row hidden behind a frozen Header Row has no number to hover.
            if (cell && rect.height > 0 && y >= rect.top && y < rect.bottom && !isRowCoveredByFrozenHeader(table, i)) {
                return { table, cell };
            }
        }
    }
    return null;
}

/**
 * Resolves a table cell from the event target or the row-number gutter.
 *
 * @param {EventTarget | null} target - Event target to resolve.
 * @param {HTMLElement} dom - Editable DOM of the editor.
 * @param {number} x - Pointer x in viewport coordinates.
 * @param {number} y - Pointer y in viewport coordinates.
 * @param {RowNumbersResolver} shows - Tells whether a table shows row numbers; every table counts when omitted.
 * @returns {TableCellTarget | null} The resolved cell and table, if any.
 * @hidden
 */
export function getTableCellTarget(
    target: EventTarget | null,
    dom: HTMLElement,
    x: number,
    y: number,
    shows?: RowNumbersResolver
): TableCellTarget | null {
    const cell: HTMLTableCellElement | null = target instanceof Element
        ? target.closest('td, th') as HTMLTableCellElement | null
        : null;
    const table: HTMLTableElement | null = cell
        ? cell.closest('table') as HTMLTableElement | null
        : null;
    if (cell && table) {
        return { cell, table };
    }

    const gutter: { table: HTMLTableElement; cell: HTMLTableCellElement } | null =
        cellInRowGutter(dom, x, y, shows);
    return gutter ? { cell: gutter.cell, table: gutter.table } : null;
}

/** Tells whether a rendered table shows row numbers.
 * @hidden
 */
export type RowNumbersResolver = (table: HTMLTableElement) => boolean;

/**
 * Resolves, from the document, whether a rendered table shows row numbers: the table node's
 * `showRowNumbers` attribute, or `fallback` when the attribute is unset or the node cannot be found.
 *
 * @param {PMEditorView} view - Editor view that renders the table.
 * @param {boolean} fallback - Extension-level default.
 * @returns {RowNumbersResolver} The resolver.
 * @hidden
 */
export function createRowNumbersResolver(view: PMEditorView, fallback: boolean): RowNumbersResolver {
    return (table: HTMLTableElement): boolean => {
        try {
            const $pos: PMResolvedPos = view.state.doc.resolve(view.posAtDOM(table, 0));
            for (let depth: number = $pos.depth; depth >= 0; depth--) {
                const node: PMNode = $pos.node(depth);
                if (node.type.name === 'table') {
                    const value: unknown = node.attrs['showRowNumbers'];
                    return typeof value === 'boolean' ? value : fallback;
                }
            }
        } catch (_error) {
            // The table is not (or no longer) part of the document.
        }
        return fallback;
    };
}
