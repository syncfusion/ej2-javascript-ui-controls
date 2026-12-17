/**
 * The Table size grid of the ribbon (Insert > Table): ten columns by eight rows of cells with a heading that reads the size under the
 * pointer or the focus, as in PowerPoint. A click or Enter inserts a table of the highlighted size.
 *
 * @module @syncfusion/ej2-pptxeditor/ribbon/table-grid
 */

import { localize } from '../localization/localization';

/**
 * Columns of the grid.
 *
 * @private
 */
export const TABLE_GRID_COLUMNS: number = 10;
/**
 * Rows of the grid.
 *
 * @private
 */
export const TABLE_GRID_ROWS: number = 8;

/**
 * What the grid needs from the ribbon around it.
 *
 * @private
 */
export interface TableGridOptions {
    /** Locale of the ribbon text. */
    readonly locale?: string;
    /** Called with the rows and columns picked (the caller closes the drop-down). */
    readonly choose: (rows: number, columns: number) => void;
}

/**
 * The heading text for a size, such as `6x4 Table`.
 *
 * @param {string | undefined} locale - Ribbon locale
 * @param {number} columns - Columns highlighted
 * @param {number} rows - Rows highlighted
 * @returns {string} Heading
 * @private
 */
export function tableGridHeading(locale: string | undefined, columns: number, rows: number): string {
    return localize(locale, 'TableGridHeading').replace('{0}', String(columns)).replace('{1}', String(rows));
}

/**
 * Builds the content of the Table drop-down.
 *
 * @param {TableGridOptions} options - Locale and callback
 * @returns {HTMLElement} The grid panel
 * @private
 */
export function buildTableGrid(options: TableGridOptions): HTMLElement {
    const panel: HTMLElement = document.createElement('div');
    panel.className = 'ej2-pptx-table-grid';
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', localize(options.locale, 'Table'));
    const heading: HTMLElement = document.createElement('div');
    heading.className = 'ej2-pptx-table-grid__heading';
    heading.setAttribute('aria-live', 'polite');
    const grid: HTMLElement = document.createElement('div');
    grid.className = 'ej2-pptx-table-grid__grid';
    grid.setAttribute('role', 'grid');
    const cells: HTMLElement[] = [];
    const name: string = localize(options.locale, 'TableGridCell');
    for (let row: number = 1; row <= TABLE_GRID_ROWS; row++) {
        const line: HTMLElement = document.createElement('div');
        line.setAttribute('role', 'row');
        line.className = 'ej2-pptx-table-grid__row';
        for (let column: number = 1; column <= TABLE_GRID_COLUMNS; column++) {
            const cell: HTMLButtonElement = document.createElement('button');
            cell.type = 'button';
            cell.className = 'ej2-pptx-table-grid__cell';
            cell.setAttribute('role', 'gridcell');
            cell.setAttribute('data-columns', String(column));
            cell.setAttribute('data-rows', String(row));
            cell.setAttribute('aria-label', name.replace('{0}', String(column)).replace('{1}', String(row)));
            cell.tabIndex = row === 1 && column === 1 ? 0 : -1;
            cells.push(cell);
            line.appendChild(cell);
        }
        grid.appendChild(line);
    }
    const highlight: (columns: number, rows: number) => void = (columns: number, rows: number): void => {
        cells.forEach((cell: HTMLElement): void => {
            const on: boolean = Number(cell.getAttribute('data-columns')) <= columns && Number(cell.getAttribute('data-rows')) <= rows;
            cell.classList.toggle('ej2-pptx-table-grid__cell--on', on);
        });
        heading.textContent = columns > 0 ? tableGridHeading(options.locale, columns, rows) : localize(options.locale, 'Table');
    };
    highlight(0, 0);
    type Size = [number, number] | undefined;
    const sizeOf: (target: EventTarget | null) => Size = (target: EventTarget | null): Size => {
        const cell: Element | null = target instanceof Element ? target.closest('.ej2-pptx-table-grid__cell') : null;
        return cell ? [Number(cell.getAttribute('data-columns')), Number(cell.getAttribute('data-rows'))] : undefined;
    };
    grid.addEventListener('mouseover', (event: Event): void => {
        const size: [number, number] | undefined = sizeOf(event.target);
        if (size) { highlight(size[0], size[1]); }
    });
    grid.addEventListener('mouseleave', (): void => highlight(0, 0));
    grid.addEventListener('focusin', (event: Event): void => {
        const size: [number, number] | undefined = sizeOf(event.target);
        if (size) { highlight(size[0], size[1]); }
    });
    grid.addEventListener('click', (event: Event): void => {
        const size: [number, number] | undefined = sizeOf(event.target);
        if (size) { options.choose(size[1], size[0]); }
    });
    grid.addEventListener('keydown', (event: KeyboardEvent): void => {
        const size: [number, number] | undefined = sizeOf(event.target);
        if (!size) { return; }
        let column: number = size[0];
        let row: number = size[1];
        switch (event.key) {
        case 'ArrowRight': column = Math.min(TABLE_GRID_COLUMNS, column + 1); break;
        case 'ArrowLeft': column = Math.max(1, column - 1); break;
        case 'ArrowDown': row = Math.min(TABLE_GRID_ROWS, row + 1); break;
        case 'ArrowUp': row = Math.max(1, row - 1); break;
        default: return;
        }
        event.preventDefault();
        const next: HTMLElement = cells[(row - 1) * TABLE_GRID_COLUMNS + column - 1];
        cells.forEach((cell: HTMLElement): void => { cell.tabIndex = -1; });
        next.tabIndex = 0;
        next.focus();
    });
    panel.appendChild(heading);
    panel.appendChild(grid);
    return panel;
}

/**
 * Focuses the grid cell Tab reaches (called when the drop-down opens).
 *
 * @param {HTMLElement} panel - The grid panel
 * @returns {void}
 * @private
 */
export function focusTableGrid(panel: HTMLElement): void {
    const stop: HTMLElement | null = panel.querySelector('.ej2-pptx-table-grid__cell[tabindex="0"]');
    if (stop) {
        stop.focus();
    }
}
