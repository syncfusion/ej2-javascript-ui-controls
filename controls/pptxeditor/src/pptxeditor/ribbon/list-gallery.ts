/**
 * The Bullets and Numbering galleries of the ribbon (Home > Paragraph): a grid of square preview cells, as in PowerPoint, with the
 * style in effect marked. The panel is the content of the ribbon drop-down; a pick calls back with the style id.
 *
 * @module @syncfusion/ej2-pptxeditor/ribbon/list-gallery
 */

import { localize } from '../localization/localization';

/**
 * One style of a list gallery: id, localization key of its name, and the glyph or marker text.
 *
 * @private
 */
export type ListChoice = [string, string, string];

/**
 * What the gallery needs from the ribbon around it.
 *
 * @private
 */
export interface ListGalleryOptions {
    /** Locale of the ribbon text. */
    readonly locale?: string;
    /** `bullet` draws one glyph per cell, `number` draws three numbered sample lines. */
    readonly kind: 'bullet' | 'number';
    /** Styles offered, the first being None. */
    readonly choices: ReadonlyArray<ListChoice>;
    /** Accessible name of the panel. */
    readonly label: string;
    /** Called with the id of the style picked (the caller closes the drop-down). */
    readonly choose: (styleId: string) => void;
}

/** Cells per row (the stylesheet lays the grid out in this many columns). */
const LIST_COLUMNS: number = 3;

/** Sample line markers of a numbering style, from its first marker (`1.` gives `1.`, `2.`, `3.`). */
const SAMPLE_ROWS: number = 3;

/**
 * The marker of a numbering sample line.
 *
 * @param {string} first - Marker of the first line (`1.`, `a.`, `A.`, `i.`, `I.`)
 * @param {number} index - Zero-based line
 * @returns {string} The marker
 * @private
 */
export function sampleMarker(first: string, index: number): string {
    const body: string = first.replace(/\.$/, '');
    const ROMAN_LOWER: string[] = ['i', 'ii', 'iii'];
    if (/^\d+$/.test(body)) {
        return (index + 1) + '.';
    }
    if (body === 'i') {
        return ROMAN_LOWER[index] + '.';
    }
    if (body === 'I') {
        return ROMAN_LOWER[index].toUpperCase() + '.';
    }
    return String.fromCharCode(body.charCodeAt(0) + index) + '.';
}

/**
 * Builds the content of a Bullets or Numbering drop-down.
 *
 * @param {ListGalleryOptions} options - Kind, styles and callbacks
 * @returns {HTMLElement} The gallery panel
 * @private
 */
export function buildListGallery(options: ListGalleryOptions): HTMLElement {
    const panel: HTMLElement = document.createElement('div');
    panel.className = 'ej2-pptx-list-gallery ej2-pptx-list-gallery--' + options.kind;
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', options.label);
    const grid: HTMLElement = document.createElement('div');
    grid.className = 'ej2-pptx-list-gallery__grid';
    options.choices.forEach((choice: ListChoice): void => {
        const cell: HTMLButtonElement = document.createElement('button');
        cell.type = 'button';
        cell.className = 'ej2-pptx-list-gallery__cell';
        cell.setAttribute('role', 'menuitemradio');
        cell.setAttribute('aria-checked', 'false');
        cell.setAttribute('data-style-id', choice[0]);
        const name: string = localize(options.locale, choice[1]);
        cell.setAttribute('aria-label', name);
        cell.title = name;
        cell.tabIndex = -1;
        if (choice[0] === 'none') {
            const none: HTMLElement = document.createElement('span');
            none.className = 'ej2-pptx-list-gallery__none';
            none.textContent = localize(options.locale, 'BulletNone');
            cell.appendChild(none);
        } else if (options.kind === 'bullet') {
            const glyph: HTMLElement = document.createElement('span');
            glyph.className = 'ej2-pptx-list-gallery__glyph';
            glyph.textContent = choice[2];
            cell.appendChild(glyph);
        } else {
            for (let row: number = 0; row < SAMPLE_ROWS; row++) {
                const line: HTMLElement = document.createElement('span');
                line.className = 'ej2-pptx-list-gallery__line';
                const marker: HTMLElement = document.createElement('span');
                marker.className = 'ej2-pptx-list-gallery__marker';
                marker.textContent = sampleMarker(choice[2], row);
                const rule: HTMLElement = document.createElement('span');
                rule.className = 'ej2-pptx-list-gallery__rule';
                line.appendChild(marker);
                line.appendChild(rule);
                cell.appendChild(line);
            }
        }
        grid.appendChild(cell);
    });
    panel.appendChild(grid);
    panel.addEventListener('click', (event: Event): void => {
        const cell: Element | null = event.target instanceof Element ? event.target.closest('.ej2-pptx-list-gallery__cell') : null;
        const id: string | null = cell ? cell.getAttribute('data-style-id') : null;
        if (id) {
            options.choose(id);
        }
    });
    panel.addEventListener('keydown', (event: KeyboardEvent): void => onKeyDown(panel, event));
    markSelected(panel, undefined);
    return panel;
}

/**
 * The cells of the gallery, in order.
 *
 * @param {HTMLElement} panel - The gallery
 * @returns {HTMLElement[]} The cells
 */
function cells(panel: HTMLElement): HTMLElement[] {
    return Array.from(panel.querySelectorAll('.ej2-pptx-list-gallery__cell')) as HTMLElement[];
}

/**
 * Marks the style in effect (none selected when the id is unknown) and makes it the cell Tab reaches.
 *
 * @param {HTMLElement} panel - The gallery
 * @param {string | undefined} styleId - Id of the style in effect, or undefined when it is mixed
 * @returns {void}
 * @private
 */
export function markSelected(panel: HTMLElement, styleId: string | undefined): void {
    const all: HTMLElement[] = cells(panel);
    let stop: HTMLElement | undefined;
    all.forEach((cell: HTMLElement): void => {
        const on: boolean = styleId !== undefined && cell.getAttribute('data-style-id') === styleId;
        cell.setAttribute('aria-checked', on ? 'true' : 'false');
        cell.classList.toggle('ej2-pptx-list-gallery__cell--selected', on);
        if (on) {
            stop = cell;
        }
    });
    const tab: HTMLElement | undefined = stop || all[0];
    all.forEach((cell: HTMLElement): void => { cell.tabIndex = cell === tab ? 0 : -1; });
}

/**
 * Focuses the cell Tab reaches (called when the drop-down opens).
 *
 * @param {HTMLElement} panel - The gallery
 * @returns {void}
 * @private
 */
export function focusListGallery(panel: HTMLElement): void {
    const stop: HTMLElement | undefined = cells(panel).filter((cell: HTMLElement): boolean => cell.tabIndex === 0)[0];
    if (stop) {
        stop.focus();
    }
}

/**
 * Arrow keys, Home and End move between the cells; Enter and Space pick (the button click does that).
 *
 * @param {HTMLElement} panel - The gallery
 * @param {KeyboardEvent} event - The key press
 * @returns {void}
 */
function onKeyDown(panel: HTMLElement, event: KeyboardEvent): void {
    const all: HTMLElement[] = cells(panel);
    const current: number = all.indexOf(document.activeElement as HTMLElement);
    if (current < 0) {
        return;
    }
    const columns: number = LIST_COLUMNS;
    let next: number = current;
    switch (event.key) {
    case 'ArrowRight': next = Math.min(all.length - 1, current + 1); break;
    case 'ArrowLeft': next = Math.max(0, current - 1); break;
    case 'ArrowDown': next = Math.min(all.length - 1, current + columns); break;
    case 'ArrowUp': next = Math.max(0, current - columns); break;
    case 'Home': next = 0; break;
    case 'End': next = all.length - 1; break;
    default: return;
    }
    event.preventDefault();
    if (next !== current) {
        all.forEach((cell: HTMLElement): void => { cell.tabIndex = -1; });
        all[next].tabIndex = 0;
        all[next].focus();
    }
}
