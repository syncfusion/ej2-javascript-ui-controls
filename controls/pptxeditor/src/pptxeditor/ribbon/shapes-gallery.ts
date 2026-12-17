/**
 * The Shapes gallery of the ribbon (Home > Drawing and Insert > Shapes): a panel with a heading and a grid of small outline icons for
 * each section (the shapes used last, Lines, Rectangles, Basic Shapes, Block Arrows, Equation Shapes, Flowchart, Stars and Banners and
 * Callouts), as in PowerPoint.
 *
 * @module @syncfusion/ej2-pptxeditor/ribbon/shapes-gallery
 *
 * The icons are drawn from the same geometry the slide renderer paints (see `editing/shapes/preset-preview.ts`), so every one of the
 * predefined shapes has its icon without a hand-made image. The panel is the content of the ribbon drop-down: a pick calls back with the
 * preset id and closes the drop-down. Arrow keys move between the icons.
 */

import { DEFAULT_RECENT_PRESET_IDS, findPreset, SHAPE_CATEGORIES, SHAPE_PRESETS, ShapeCategory, ShapePreset } from '../editing/shapes/preset-list';
import { presetIconMarkup } from '../editing/shapes/preset-preview';
import { localize } from '../localization/localization';

/** How many shapes the first section keeps. */
const RECENT_LIMIT: number = 18;

/** Owner used for a host that has no element (only a test double). */
const NO_OWNER: HTMLElement = document.createElement('div');

/** Shapes used last, per editor (the element the ribbon belongs to). */
const RECENT: WeakMap<HTMLElement, string[]> = new WeakMap<HTMLElement, string[]>();

/**
 * What the gallery needs from the ribbon around it.
 *
 * @private
 */
export interface ShapesGalleryHost {
    /** Editor root element (keeps the list of shapes used last). */
    readonly element: HTMLElement;
    /** Locale of the ribbon text. */
    readonly locale?: string;
}

/**
 * The element a ribbon's list of used shapes belongs to.
 *
 * @param {ShapesGalleryHost} host - The ribbon owner
 * @returns {HTMLElement} The editor root element
 */
function ownerOf(host: ShapesGalleryHost): HTMLElement {
    return host.element instanceof HTMLElement ? host.element : NO_OWNER;
}

/**
 * The shapes of the first section, most recently used first, completed with the default shapes.
 *
 * @param {HTMLElement} owner - Editor root element
 * @returns {string[]} Preset ids
 */
function recentIds(owner: HTMLElement): string[] {
    const used: string[] = RECENT.get(owner) || [];
    const ids: string[] = used.slice();
    DEFAULT_RECENT_PRESET_IDS.forEach((id: string): void => {
        if (ids.indexOf(id) < 0) {
            ids.push(id);
        }
    });
    return ids.slice(0, RECENT_LIMIT);
}

/**
 * Builds the content of a Shapes drop-down.
 *
 * @param {ShapesGalleryHost} host - The ribbon owner
 * @param {Function} choose - Called with the id of the shape picked (the drop-down is closed by the caller)
 * @returns {HTMLElement} The gallery panel
 * @private
 */
export function buildShapesGallery(host: ShapesGalleryHost, choose: (presetId: string) => void): HTMLElement {
    const panel: HTMLElement = document.createElement('div');
    panel.className = 'ej2-pptx-shapes-gallery';
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', localize(host.locale, 'Shapes'));

    const addSection: (id: string, heading: string, ids: string[]) => HTMLElement =
        (id: string, heading: string, ids: string[]): HTMLElement => {
            const section: HTMLElement = document.createElement('div');
            section.className = 'ej2-pptx-shapes-gallery__section';
            section.setAttribute('role', 'group');
            const title: HTMLElement = document.createElement('div');
            title.className = 'ej2-pptx-shapes-gallery__heading';
            title.id = 'ej2-pptx-shapes-gallery-' + id + '-' + Math.floor(Math.random() * 1e9);
            title.textContent = heading;
            section.setAttribute('aria-labelledby', title.id);
            const grid: HTMLElement = document.createElement('div');
            grid.className = 'ej2-pptx-shapes-gallery__grid';
            ids.forEach((presetId: string): void => {
                const preset: ShapePreset | undefined = findPreset(presetId);
                if (preset) {
                    grid.appendChild(createItem(host, preset));
                }
            });
            section.appendChild(title);
            section.appendChild(grid);
            panel.appendChild(section);
            return grid;
        };

    const recentGrid: HTMLElement = addSection('recent', localize(host.locale, 'Shapes'), recentIds(ownerOf(host)));
    SHAPE_CATEGORIES.forEach((category: ShapeCategory): void => {
        addSection(category.id, localize(host.locale, category.labelKey),
                   SHAPE_PRESETS.filter((preset: ShapePreset): boolean => preset.category === category.id)
                       .map((preset: ShapePreset): string => preset.id));
    });

    // A used shape moves to the front of the first section.
    panel.addEventListener('click', (event: Event): void => {
        const target: Element | null = event.target instanceof Element ? event.target.closest('.ej2-pptx-shapes-gallery__item') : null;
        const presetId: string | null = target ? target.getAttribute('data-preset-id') : null;
        if (!presetId) {
            return;
        }
        const used: string[] = (RECENT.get(ownerOf(host)) || []).filter((id: string): boolean => id !== presetId);
        used.unshift(presetId);
        RECENT.set(ownerOf(host), used.slice(0, RECENT_LIMIT));
        choose(presetId);
        refreshRecent(host, recentGrid);
    });
    panel.addEventListener('keydown', (event: KeyboardEvent): void => onKeyDown(panel, event));
    setTabStop(panel, firstItem(panel));
    return panel;
}

/**
 * One icon button of the gallery.
 *
 * @param {ShapesGalleryHost} host - The ribbon owner
 * @param {ShapePreset} preset - The shape
 * @returns {HTMLElement} The button
 */
function createItem(host: ShapesGalleryHost, preset: ShapePreset): HTMLElement {
    const label: string = localize(host.locale, preset.labelKey);
    const button: HTMLButtonElement = document.createElement('button');
    button.type = 'button';
    button.className = 'ej2-pptx-shapes-gallery__item';
    button.setAttribute('data-preset-id', preset.id);
    button.setAttribute('aria-label', label);
    button.title = label;
    button.tabIndex = -1;
    button.innerHTML = presetIconMarkup(preset);
    return button;
}

/**
 * Redraws the first section after a shape was used.
 *
 * @param {ShapesGalleryHost} host - The ribbon owner
 * @param {HTMLElement} grid - Grid of the first section
 * @returns {void}
 */
function refreshRecent(host: ShapesGalleryHost, grid: HTMLElement): void {
    while (grid.firstChild) {
        grid.removeChild(grid.firstChild);
    }
    recentIds(ownerOf(host)).forEach((presetId: string): void => {
        const preset: ShapePreset | undefined = findPreset(presetId);
        if (preset) {
            grid.appendChild(createItem(host, preset));
        }
    });
}

/**
 * The icon buttons of the gallery, in order.
 *
 * @param {HTMLElement} panel - The gallery
 * @returns {HTMLElement[]} The buttons
 */
function items(panel: HTMLElement): HTMLElement[] {
    return Array.from(panel.querySelectorAll('.ej2-pptx-shapes-gallery__item')) as HTMLElement[];
}

/**
 * The first icon button.
 *
 * @param {HTMLElement} panel - The gallery
 * @returns {HTMLElement | undefined} The button
 */
function firstItem(panel: HTMLElement): HTMLElement | undefined {
    return items(panel)[0];
}

/**
 * Makes one icon the one the Tab key reaches (the others are reached with the arrow keys).
 *
 * @param {HTMLElement} panel - The gallery
 * @param {HTMLElement | undefined} item - The icon
 * @returns {void}
 */
function setTabStop(panel: HTMLElement, item: HTMLElement | undefined): void {
    items(panel).forEach((candidate: HTMLElement): void => {
        candidate.tabIndex = candidate === item ? 0 : -1;
    });
}

/**
 * Focuses the icon the Tab key reaches (called when the drop-down opens).
 *
 * @param {HTMLElement} panel - The gallery
 * @returns {void}
 * @private
 */
export function focusShapesGallery(panel: HTMLElement): void {
    const stop: HTMLElement | undefined = items(panel).filter((item: HTMLElement): boolean => item.tabIndex === 0)[0] || firstItem(panel);
    if (stop) {
        setTabStop(panel, stop);
        stop.focus();
    }
}

/**
 * Arrow keys, Home and End move between the icons; Up and Down go to the icon above or below in the grid.
 *
 * @param {HTMLElement} panel - The gallery
 * @param {KeyboardEvent} event - The key press
 * @returns {void}
 */
function onKeyDown(panel: HTMLElement, event: KeyboardEvent): void {
    const all: HTMLElement[] = items(panel);
    const current: number = all.indexOf(document.activeElement as HTMLElement);
    if (current < 0) {
        return;
    }
    let next: number = current;
    switch (event.key) {
    case 'ArrowRight':
        next = Math.min(all.length - 1, current + 1);
        break;
    case 'ArrowLeft':
        next = Math.max(0, current - 1);
        break;
    case 'Home':
        next = 0;
        break;
    case 'End':
        next = all.length - 1;
        break;
    case 'ArrowDown':
    case 'ArrowUp': {
        const here: ClientRect | DOMRect = all[current].getBoundingClientRect();
        const direction: number = event.key === 'ArrowDown' ? 1 : -1;
        let best: number = -1;
        let bestDistance: number = Number.MAX_VALUE;
        all.forEach((candidate: HTMLElement, index: number): void => {
            const box: ClientRect | DOMRect = candidate.getBoundingClientRect();
            if ((box.top - here.top) * direction > 4) {
                // The nearest row in that direction, then the nearest column in it.
                const distance: number = Math.abs(box.top - here.top) * 1000 + Math.abs(box.left - here.left);
                if (distance < bestDistance) {
                    bestDistance = distance;
                    best = index;
                }
            }
        });
        next = best >= 0 ? best : current;
        break;
    }
    default:
        return;
    }
    event.preventDefault();
    if (next !== current) {
        setTabStop(panel, all[next]);
        all[next].focus();
        if (typeof all[next].scrollIntoView === 'function') {
            all[next].scrollIntoView({ block: 'nearest' });
        }
    }
}

/** Space kept between the popup and the bottom of the editor, in CSS pixels. */
const POPUP_MARGIN_PX: number = 8;

/**
 * The tallest the Shapes popup may be: the editor's bottom edge minus the popup's top, or undefined when it cannot be measured.
 *
 * @param {DOMRect | ClientRect} editor - Editor bounds
 * @param {number} popupTop - Top of the popup in viewport coordinates
 * @returns {number | undefined} Height in CSS pixels
 * @private
 */
export function shapesPopupMaxHeight(editor: DOMRect | ClientRect, popupTop: number): number | undefined {
    const room: number = Math.floor(editor.bottom - popupTop - POPUP_MARGIN_PX);
    return editor.height > 0 && isFinite(room) ? Math.max(120, room) : undefined;
}

/**
 * Limits the popup's height to the editor viewport (the stylesheet's own limit applies when it cannot be measured) and scrolls
 * the focused icon into view.
 *
 * @param {HTMLElement} panel - The gallery
 * @param {HTMLElement} editor - Editor root element
 * @returns {void}
 * @private
 */
export function fitShapesPopup(panel: HTMLElement, editor: HTMLElement): void {
    const found: Element | null = panel.closest('.ej2-pptx-shapes-popup');
    if (!(found instanceof HTMLElement)) {
        return;
    }
    const popup: HTMLElement = found;
    const height: number | undefined = shapesPopupMaxHeight(editor.getBoundingClientRect(), popup.getBoundingClientRect().top);
    if (height !== undefined) {
        popup.style.maxHeight = height + 'px';
    }
    popup.style.overflowY = 'auto';
    if (!panel.hasAttribute('data-fit-bound')) {
        panel.setAttribute('data-fit-bound', 'true');
        window.addEventListener('resize', (): void => {
            if (popup.classList.contains('e-popup-open') && panel.isConnected) {
                fitShapesPopup(panel, editor);
            }
        });
    }
}
