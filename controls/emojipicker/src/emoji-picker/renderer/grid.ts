import { append, closest, isNullOrUndefined, KeyboardEventArgs, SanitizeHtmlHelper } from '@syncfusion/ej2-base';
import { EMOJI_GRID_COLUMNS, emojiPickerClassNames as CLS } from '../common/config';
import { EmojiPickerItemModel } from '../models/models-model';
import { EmojiCategory } from '../base/interface';

/**
 * Renders the emoji grid and handles the grid keyboard navigation.
 *
 * @hidden
 */
export class EmojiGrid {
    /**
     * Grid element.
     */
    public element: HTMLElement;
    /**
     * Items that are currently rendered.
     */
    public items: EmojiPickerItemModel[] = [];
    /**
     * Index of the item that owns the roving tab stop.
     */
    public focusIndex: number = 0;
    private idPrefix: string;
    private createElement: (tag: string, prop?: Object) => HTMLElement;
    private template: Function;
    private rowStarts: number[] = [];
    private selectedValue: string = null;

    /**
     * Creates the emoji grid.
     *
     * @param {HTMLElement} element - Specifies the grid element.
     * @param {string} idPrefix - Specifies the prefix of the item ids.
     * @param {Function} createElement - Specifies the element creation function of the component.
     */
    constructor(element: HTMLElement, idPrefix: string, createElement: (tag: string, prop?: Object) => HTMLElement) {
        this.element = element;
        this.idPrefix = idPrefix;
        this.createElement = createElement;
        this.element.setAttribute('role', 'grid');
    }

    /**
     * Sets the compiled item template.
     *
     * @param {Function} template - Specifies the compiled template, or `null` to render the item value.
     * @returns {void}
     */
    public setTemplate(template: Function): void {
        this.template = template;
    }

    /**
     * Renders the items in rows.
     *
     * @param {EmojiPickerItemModel[]} items - Specifies the items to render.
     * @param {string} label - Specifies the accessible name of the grid.
     * @returns {void}
     */
    public render(items: EmojiPickerItemModel[], label: string): void {
        this.element.innerHTML = '';
        this.items = items;
        this.focusIndex = 0;
        this.element.setAttribute('aria-label', label);
        this.rowStarts = [];
        let row: HTMLElement;
        for (let i: number = 0; i < items.length; i++) {
            if (i % EMOJI_GRID_COLUMNS === 0) {
                row = this.createElement('div', { className: CLS.ROW, attrs: { role: 'row' } });
                this.element.appendChild(row);
                this.rowStarts.push(i);
            }
            row.appendChild(this.createCell(items[i as number], i));
        }
        this.setTabStop(0);
        this.setSelected(this.selectedValue);
    }

    /**
     * Renders the items grouped by category. Each group has a header with the
     * category name and the rows of its items. Item indices are global across
     * all groups, so keyboard navigation and selection keep working unchanged.
     *
     * @param {EmojiCategory[]} groups - Specifies the groups to render.
     * @param {string} label - Specifies the accessible name of the grid.
     * @returns {void}
     */
    public renderGroups(groups: EmojiCategory[], label: string): void {
        this.element.innerHTML = '';
        this.items = [];
        for (let i: number = 0; i < groups.length; i++) {
            this.items = this.items.concat(groups[i as number].items);
        }
        this.focusIndex = 0;
        this.element.setAttribute('aria-label', label);
        this.rowStarts = [];
        let index: number = 0;
        for (let i: number = 0; i < groups.length; i++) {
            const group: EmojiCategory = groups[i as number];
            if (!group.items.length) {
                continue;
            }
            const section: HTMLElement = this.createElement('div', {
                className: CLS.GROUP, attrs: { role: 'rowgroup', 'aria-label': group.name }
            });
            section.setAttribute('data-category', group.id);
            const header: HTMLElement = this.createElement('div', {
                className: CLS.GROUP_HEADER, attrs: { 'role': 'presentation', 'aria-hidden': 'true' }
            });
            header.textContent = group.name;
            section.appendChild(header);
            let row: HTMLElement;
            for (let j: number = 0; j < group.items.length; j++) {
                if (j % EMOJI_GRID_COLUMNS === 0) {
                    row = this.createElement('div', { className: CLS.ROW, attrs: { role: 'row' } });
                    section.appendChild(row);
                    this.rowStarts.push(index);
                }
                row.appendChild(this.createCell(group.items[j as number], index));
                index++;
            }
            this.element.appendChild(section);
        }
        this.setTabStop(0);
        this.setSelected(this.selectedValue);
    }

    /**
     * Updates the visual selection without changing the selected item data.
     *
     * @param {string} value - Specifies the accepted item value, or null to clear selection.
     * @returns {void}
     */
    public setSelected(value: string): void {
        this.selectedValue = value;
        for (let i: number = 0; i < this.items.length; i++) {
            const cell: HTMLElement = this.getCell(i);
            const selected: boolean = this.items[i as number].value === value;
            cell.classList.toggle(CLS.SELECTED, selected);
            cell.setAttribute('aria-selected', selected.toString());
        }
    }

    /**
     * Returns the group section that belongs to a category.
     *
     * @param {string} category - Specifies the category identifier.
     * @returns {HTMLElement} - Group section, or `null` when not found.
     */
    public getGroup(category: string): HTMLElement {
        return this.element.querySelector('[data-category="' + category + '"]') as HTMLElement;
    }

    /**
     * Returns the category of the first group that is in view at the given scroll offset.
     *
     * @param {number} scrollTop - Specifies the scroll offset of the scroll container.
     * @returns {string} - Category identifier, or `null` when no group is in view.
     */
    public getVisibleCategory(scrollTop: number): string {
        const sections: HTMLElement[] = Array.prototype.slice.call(
            this.element.querySelectorAll('.' + CLS.GROUP)
        );
        let current: string = null;
        for (let i: number = 0; i < sections.length; i++) {
            if (sections[i as number].getBoundingClientRect().top - this.element.getBoundingClientRect().top <= scrollTop + 1) {
                current = sections[i as number].getAttribute('data-category');
            }
        }
        return current;
    }

    /**
     * Returns the cell element of an item.
     *
     * @param {number} index - Specifies the item index.
     * @returns {HTMLElement} - Cell element, or `null` when the index is out of range.
     */
    public getCell(index: number): HTMLElement {
        return this.element.querySelector('[data-index="' + index + '"]') as HTMLElement;
    }

    /**
     * Returns the item index of a cell, or -1 when the element is not a cell.
     *
     * @param {Element} element - Specifies the element inside a cell.
     * @returns {number} - Item index.
     */
    public getIndex(element: Element): number {
        const cell: Element = element ? closest(element, '.' + CLS.ITEM) : null;
        return cell && this.element.contains(cell) ? parseInt(cell.getAttribute('data-index'), 10) : -1;
    }

    /**
     * Moves the roving tab stop to an item and optionally focuses it.
     *
     * @param {number} index - Specifies the item index.
     * @param {boolean} focus - Specifies whether to move the browser focus.
     * @param {boolean} isKeyboard - Specifies whether the focus is moved by the keyboard, which shows the focus indicator.
     * @returns {void}
     */
    public setTabStop(index: number, focus?: boolean, isKeyboard?: boolean): void {
        const previous: HTMLElement = this.getCell(this.focusIndex);
        if (previous) {
            previous.setAttribute('tabindex', '-1');
            previous.classList.remove(CLS.FOCUSED);
        }
        const cell: HTMLElement = this.getCell(index);
        if (!cell) {
            return;
        }
        this.focusIndex = index;
        cell.setAttribute('tabindex', '0');
        if (isKeyboard) {
            cell.classList.add(CLS.FOCUSED);
        }
        if (focus) {
            cell.focus();
        }
    }

    /**
     * Returns the cell that receives focus when tabbing into the grid.
     *
     * @returns {HTMLElement} - Focusable cell, or `null` when the grid is empty.
     */
    public getFocusableElement(): HTMLElement {
        return this.getCell(this.focusIndex);
    }

    /**
     * Handles the arrow, Home and End keys.
     *
     * @param {KeyboardEventArgs} e - Specifies the keyboard event.
     * @param {boolean} enableRtl - Specifies the RTL state.
     * @returns {boolean} - `true` when the key moved the focus.
     */
    public navigate(e: KeyboardEventArgs, enableRtl: boolean): boolean {
        const count: number = this.items.length;
        if (!count) {
            return false;
        }
        const current: number = this.focusIndex;
        let rowIndex: number = 0;
        while (rowIndex + 1 < this.rowStarts.length && this.rowStarts[rowIndex + 1] <= current) {
            rowIndex++;
        }
        const rowStart: number = this.rowStarts[rowIndex as number];
        const rowEnd: number = this.rowStarts[rowIndex + 1] || count;
        let next: number;
        switch (e.keyCode) {
        case 37:
            next = enableRtl ? current + 1 : current - 1;
            break;
        case 39:
            next = enableRtl ? current - 1 : current + 1;
            break;
        case 38:
            rowIndex = Math.max(0, rowIndex - 1);
            next = this.rowStarts[rowIndex as number];
            break;
        case 40:
            rowIndex = Math.min(this.rowStarts.length - 1, rowIndex + 1);
            next = this.rowStarts[rowIndex as number];
            break;
        case 36:
            next = e.ctrlKey ? 0 : rowStart;
            break;
        case 35:
            next = e.ctrlKey ? count - 1 : rowEnd - 1;
            break;
        default:
            return false;
        }
        if (next < 0 || next >= count) {
            return true;
        }
        if (e.keyCode === 38 || e.keyCode === 40) {
            // Keep the column when the target row is shorter, e.g. the last row of a category.
            const column: number = current - rowStart;
            next = Math.min(next + column, (this.rowStarts[rowIndex + 1] || count) - 1);
        }
        this.setTabStop(next, true, true);
        return true;
    }

    /**
     * Removes the rendered items.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.element.innerHTML = '';
        this.items = [];
        this.focusIndex = 0;
        this.rowStarts = [];
        this.template = null;
        this.selectedValue = null;
    }

    private createCell(item: EmojiPickerItemModel, index: number): HTMLElement {
        const hasName: boolean = !isNullOrUndefined(item.name) && item.name !== '';
        const name: string = hasName ? item.name : item.value;
        const cell: HTMLElement = this.createElement('div', {
            className: CLS.ITEM,
            id: this.idPrefix + '-item-' + index,
            attrs: { 'role': 'gridcell', 'tabindex': '-1', 'aria-label': name, 'title': name, 'data-index': index.toString() }
        });
        if (this.template) {
            const nodes: HTMLElement[] = this.template(item, null, 'itemTemplate', null, false, null, cell);
            if (nodes.length) {
                append(nodes, cell);
            }
        } else {
            cell.innerHTML = SanitizeHtmlHelper.sanitize(item.value);
            if (!hasName) {
                cell.setAttribute('aria-label', cell.textContent);
                cell.setAttribute('title', cell.textContent);
            }
        }
        return cell;
    }
}
