/**
 * Persistent content element of one Timeline item.
 *
 * Holds the header entry, the "Show history" toggle and, for a run of automatic
 * versions, the older entries. Rows come from the panel's row registry, so a
 * version that moves between groups keeps its element. Collapsed groups do not
 * create their child rows until they are first expanded. The first group of a
 * date section also shows the section heading.
 */
import { L10n, createElement, detach } from '@syncfusion/ej2-base';
import { HistoryGroupModel } from '../store/grouping';
import { HistoryRow } from './history-row';
import * as cls from '../classes';

/**
 * Panel members a group uses.
 *
 * @hidden
 */
export interface HistoryGroupHost {
    /** Localized strings. */
    l10n: L10n;
    /** Returns the row of a version, creating it when needed. */
    rowOf(id: string): HistoryRow;
    /** Called after the group was expanded or collapsed. */
    onToggle(key: string, expanded: boolean): void;
    /** Display text of a date section. */
    sectionLabel(section: string): string;
}

/**
 * @hidden
 */
export class HistoryGroup {
    /** Group element, returned by the Timeline item `content`. */
    public readonly element: HTMLElement;
    /** Group key: id of the oldest version. */
    public readonly key: string;
    private host: HistoryGroupHost;
    private model: HistoryGroupModel;
    private header: HTMLElement;
    private section: HTMLElement | null = null;
    private toggle: HTMLElement | null = null;
    private toggleRow: HTMLElement | null = null;
    private children: HTMLElement | null = null;
    private expanded: boolean = false;

    /**
     * @param {HistoryGroupModel} model - Group.
     * @param {boolean} expanded - Initial expanded state.
     * @param {HistoryGroupHost} host - Panel callbacks.
     */
    constructor(model: HistoryGroupModel, expanded: boolean, host: HistoryGroupHost) {
        this.host = host;
        this.key = model.key;
        this.model = model;
        this.expanded = expanded;
        this.element = createElement('div', { className: cls.CLS_VH_GROUP, attrs: { 'data-vh-group': model.key } });
        this.header = createElement('div', { className: 'e-vh-group-header' });
        this.element.appendChild(this.header);
        this.update(model);
    }

    /**
     * Ids of the group, newest first.
     *
     * @returns {string[]} Ids.
     */
    public ids(): string[] {
        return this.model.ids.slice();
    }

    /**
     * Whether the older versions are shown.
     *
     * @returns {boolean} `true` when expanded.
     */
    public isExpanded(): boolean {
        return this.expanded;
    }

    /**
     * Places the rows of the group. Rows already in place are not moved.
     *
     * @param {HistoryGroupModel} model - Group members after the change.
     * @returns {void}
     */
    public update(model: HistoryGroupModel): void {
        this.model = model;
        this.renderSection(model.sectionStart ? model.section : null);
        const head: HistoryRow = this.host.rowOf(model.ids[0]);
        if (this.header.firstChild !== head.element) {
            this.header.insertBefore(head.element, this.header.firstChild);
        }
        while (this.header.childNodes.length > 1) {
            this.header.removeChild(this.header.lastChild);
        }
        const older: string[] = model.ids.slice(1);
        this.renderToggle(older.length);
        if (this.children) {
            this.children.style.display = this.expanded ? '' : 'none';
        }
        if (this.expanded) {
            this.placeChildren(older);
        }
    }

    /**
     * Shows or hides the older versions.
     *
     * @param {boolean} expanded - Target state.
     * @returns {void}
     */
    public setExpanded(expanded: boolean): void {
        if (this.expanded === expanded) {
            return;
        }
        this.expanded = expanded;
        this.update(this.model);
        this.host.onToggle(this.key, expanded);
    }

    /**
     * Releases the group element. Rows are released by the panel.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.toggle) {
            this.toggle.removeEventListener('click', this.onToggleClick);
        }
        detach(this.element);
    }

    /**
     * Shows the date section heading above the group, or removes it.
     *
     * @param {string | null} section - Section key, or null for no heading.
     * @returns {void}
     */
    private renderSection(section: string | null): void {
        if (!section) {
            if (this.section) {
                detach(this.section);
                this.section = null;
            }
            return;
        }
        if (!this.section) {
            // The list is a grid; each entry's label already holds its date, so the heading is visual only.
            this.section = createElement('div', { className: cls.CLS_VH_SECTION, attrs: { 'aria-hidden': 'true' } });
            this.element.insertBefore(this.section, this.element.firstChild);
        }
        const text: string = this.host.sectionLabel(section);
        if (this.section.textContent !== text) {
            this.section.textContent = text;
        }
    }

    private renderToggle(count: number): void {
        if (count === 0) {
            if (this.toggle) {
                this.toggle.removeEventListener('click', this.onToggleClick);
                detach(this.toggleRow);
                this.toggle = null;
                this.toggleRow = null;
            }
            if (this.children) {
                detach(this.children);
                this.children = null;
            }
            return;
        }
        if (!this.toggle) {
            this.toggle = createElement('button', { className: cls.CLS_VH_TOGGLE, attrs: { type: 'button' } });
            this.toggle.appendChild(createElement('span', { className: 'e-vh-toggle-text' }));
            this.toggle.appendChild(createElement('span', { className: 'e-icons e-vh-chevron', attrs: { 'aria-hidden': 'true' } }));
            this.toggle.addEventListener('click', this.onToggleClick);
            // Everything in the grid sits in a row and a cell.
            this.toggleRow = createElement('div', { attrs: { role: 'row' } });
            const cell: HTMLElement = createElement('div', { attrs: { role: 'gridcell' } });
            cell.appendChild(this.toggle);
            this.toggleRow.appendChild(cell);
            this.element.appendChild(this.toggleRow);
        }
        const text: string = this.host.l10n.getConstant(this.expanded ? 'versionHideHistory' : 'versionShowHistory');
        const label: HTMLElement = this.toggle.firstChild as HTMLElement;
        if (label.textContent !== text) {
            label.textContent = text;
        }
        this.toggle.setAttribute('aria-expanded', String(this.expanded));
        this.element.classList.toggle(cls.CLS_VH_EXPANDED, this.expanded);
    }

    private placeChildren(ids: string[]): void {
        if (!this.children) {
            this.children = createElement('div', { className: cls.CLS_VH_GROUP_CHILDREN, attrs: { role: 'rowgroup' } });
            this.element.insertBefore(this.children, this.toggleRow);
        }
        for (let i: number = 0; i < ids.length; i++) {
            const row: HistoryRow = this.host.rowOf(ids[i as number]);
            const current: Node | null = this.children.childNodes[i as number] || null;
            if (current !== row.element) {
                this.children.insertBefore(row.element, current);
            }
        }
        while (this.children.childNodes.length > ids.length) {
            this.children.removeChild(this.children.lastChild);
        }
    }

    /**
     * Expands or collapses the group.
     *
     * @returns {void}
     */
    private readonly onToggleClick: () => void = (): void => {
        this.setExpanded(!this.expanded);
    };
}
