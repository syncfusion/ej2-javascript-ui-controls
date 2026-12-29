/**
 * History panel shell in the editor sidebar.
 *
 * Renders the filter menu in the header, the state messages (loading, empty,
 * error, not configured), a banner for background failures, the Timeline of
 * groups and "Load more". Store changes reach the DOM as row and group
 * operations; the list is rebuilt only by `renderAll`.
 */
import { Browser, L10n, addClass, createElement, detach } from '@syncfusion/ej2-base';
import { DropDownButton, ItemModel, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { SidebarPanelElements } from '../../../common/interface';
import { VersionView } from '../interface';
import { HistoryGroupModel } from '../store/grouping';
import { sectionLabel } from '../store/sections';
import { HistoryStore, StoreDiff } from '../store/history-store';
import { HistoryGroup, HistoryGroupHost } from './history-group';
import { HistoryRow, HistoryRowHost, HistoryRowState } from './history-row';
import { HistoryTimeline } from './history-timeline';
import * as cls from '../classes';

/**
 * Panel state.
 *
 * @hidden
 */
export type HistoryPanelState = 'loading' | 'empty' | 'error' | 'notConfigured' | 'sharedStorageRequired' | 'ready';

/**
 * Module members the panel uses.
 *
 * @hidden
 */
export interface HistoryPanelHost extends HistoryRowHost {
    /** The version view of an id. */
    viewOf(id: string): VersionView;
    /** Whether a version is listed for collaborators but its content is not in the storage yet. */
    isPending(id: string): boolean;
    /** Loads the next page. */
    onLoadMore(): void;
    /** Changes the filter. */
    onFilter(namedOnly: boolean): void;
    /** Retries the first load. */
    onRetry(): void;
    /** Returns focus to the editor. */
    onEscape(): void;
}

/** Filter menu ids. */
const FILTER_ALL: string = 'vh-filter-all';
const FILTER_NAMED: string = 'vh-filter-named';

/**
 * @hidden
 */
export class HistoryPanel {
    /** Panel content element. */
    public readonly element: HTMLElement;
    private host: HistoryPanelHost;
    private list: HTMLElement;
    private state: HTMLElement;
    private stateText: HTMLElement;
    private retry: HTMLElement;
    private banner: HTMLElement;
    private more: HTMLElement;
    private filter: DropDownButton;
    private timeline: HistoryTimeline;
    private rows: Map<string, HistoryRow> = new Map();
    private groups: Map<string, HistoryGroup> = new Map();
    private expanded: { [key: string]: boolean } = {};
    private selectedId: string | null = null;
    private namedOnly: boolean = false;
    private store: HistoryStore | null = null;
    private groupHost: HistoryGroupHost;

    /**
     * @param {SidebarPanelElements} elements - Sidebar slots.
     * @param {HistoryPanelHost} host - Module callbacks.
     */
    constructor(elements: SidebarPanelElements, host: HistoryPanelHost) {
        this.host = host;
        this.element = elements.content;
        const l10n: L10n = host.l10n;
        addClass([this.element], cls.CLS_VH_PANEL);
        if (Browser.isDevice) {
            addClass([this.element, elements.actions], 'e-bigger');
        }
        this.banner = createElement('div', { className: cls.CLS_VH_BANNER, attrs: { role: 'alert' } });
        this.banner.style.display = 'none';
        this.state = createElement('div', { className: cls.CLS_VH_STATE, attrs: { role: 'status' } });
        this.stateText = createElement('div', { className: 'e-vh-state-text' });
        this.retry = createElement('button', { className: 'e-btn e-small e-vh-retry', attrs: { type: 'button' } });
        this.retry.textContent = l10n.getConstant('versionRetry');
        this.retry.addEventListener('click', this.onRetryClick);
        this.state.appendChild(this.stateText);
        this.state.appendChild(this.retry);
        // A grid, not a listbox: an entry holds its own controls (menu, rename), which an option may not.
        this.list = createElement('div', {
            className: 'e-vh-list',
            attrs: { role: 'grid', tabindex: '0', 'aria-label': l10n.getConstant('versionHistoryPanelTitle') }
        });
        this.more = createElement('button', { className: 'e-btn e-flat e-small ' + cls.CLS_VH_MORE, attrs: { type: 'button' } });
        this.more.textContent = l10n.getConstant('versionLoadMore');
        this.more.addEventListener('click', this.onMoreClick);
        this.element.appendChild(this.banner);
        this.element.appendChild(this.state);
        this.element.appendChild(this.list);
        this.element.appendChild(this.more);
        this.groupHost = {
            l10n: l10n,
            rowOf: (id: string): HistoryRow => this.rowOf(id),
            onToggle: (key: string, expanded: boolean): void => {
                this.expanded[key as string] = expanded;
            },
            sectionLabel: (section: string): string => sectionLabel(section, l10n, host.locale)
        };
        this.timeline = new HistoryTimeline(this.list, {
            enableRtl: host.enableRtl,
            elementOf: (key: string): HTMLElement => this.groups.get(key).element
        });
        this.list.addEventListener('keydown', this.onKeyDown);
        this.list.addEventListener('focus', this.onListFocus);
        const button: HTMLElement = createElement('button', {
            className: 'e-vh-filter',
            attrs: { type: 'button', 'aria-label': l10n.getConstant('versionFilter'), title: l10n.getConstant('versionFilter') }
        });
        elements.actions.appendChild(button);
        this.filter = new DropDownButton({
            iconCss: 'e-icons e-filter',
            cssClass: 'e-caret-hide e-flat e-vh-filter',
            enableRtl: host.enableRtl,
            items: this.filterItems(),
            select: (args: MenuEventArgs): void => {
                const named: boolean = args.item.id === FILTER_NAMED;
                if (named !== this.namedOnly) {
                    this.namedOnly = named;
                    this.filter.items = this.filterItems();
                    this.filter.dataBind();
                    this.host.onFilter(named);
                }
            }
        });
        this.filter.appendTo(button);
        if (host.editorElement) {
            this.filter.dropDown.viewPortElement = host.editorElement;
        }
        this.setState('loading');
    }

    /**
     * Shows a state message instead of the list, or the list.
     *
     * @param {HistoryPanelState} state - State.
     * @returns {void}
     */
    public setState(state: HistoryPanelState): void {
        const l10n: L10n = this.host.l10n;
        const keys: { [state: string]: string } = {
            loading: 'versionLoading', empty: 'versionEmpty', error: 'versionLoadError', notConfigured: 'versionNotConfigured',
            sharedStorageRequired: 'versionSharedStorageRequired'
        };
        const showList: boolean = state === 'ready';
        this.state.style.display = showList ? 'none' : '';
        this.list.style.display = showList ? '' : 'none';
        this.retry.style.display = state === 'error' ? '' : 'none';
        this.state.setAttribute('data-vh-state', state);
        if (!showList) {
            this.stateText.textContent = l10n.getConstant(keys[state as string]);
        }
        this.updateMore();
    }

    /**
     * Shows a non-blocking message above the list, or hides it.
     *
     * @param {string | null} message - Message, or null to hide.
     * @returns {void}
     */
    public showBanner(message: string | null): void {
        this.banner.textContent = message || '';
        this.banner.style.display = message ? '' : 'none';
    }

    /**
     * Renders the whole list from the store. Used for the first render and after a filter,
     * document or storage change.
     *
     * @param {HistoryStore} store - Store.
     * @returns {void}
     */
    public renderAll(store: HistoryStore): void {
        this.store = store;
        this.groups.forEach((group: HistoryGroup): void => group.destroy());
        this.groups.clear();
        this.rows.forEach((row: HistoryRow): void => row.destroy());
        this.rows.clear();
        const models: HistoryGroupModel[] = store.getGroups();
        for (let i: number = 0; i < models.length; i++) {
            this.createGroup(models[i as number]);
        }
        this.timeline.setGroups(models.map((model: HistoryGroupModel): string => model.key));
        this.syncSelection();
        this.setState(store.size() ? 'ready' : 'empty');
        // Focus was put on the empty list while it loaded (for example from "Open version history"): move it to the entry.
        if (document.activeElement === this.list) {
            this.focusSelected();
        }
    }

    /**
     * Applies a store change: only the rows and groups it names change.
     *
     * @param {StoreDiff} diff - Store change.
     * @param {HistoryStore} store - Store after the change.
     * @returns {void}
     */
    public apply(diff: StoreDiff, store: HistoryStore): void {
        this.store = store;
        const focused: string | null = this.focusedId();
        const lost: boolean = !!focused && diff.removed.indexOf(focused) !== -1;
        const neighbor: string | null = lost ? this.neighborOf(focused, diff.removed) : null;
        for (let i: number = 0; i < diff.removed.length; i++) {
            const row: HistoryRow | undefined = this.rows.get(diff.removed[i as number]);
            if (row) {
                row.destroy();
                this.rows.delete(diff.removed[i as number]);
            }
        }
        for (let i: number = 0; i < diff.groupsRemoved.length; i++) {
            const key: string = diff.groupsRemoved[i as number];
            this.groups.get(key).destroy();
            this.groups.delete(key);
            delete this.expanded[key as string];
        }
        const models: HistoryGroupModel[] = store.getGroups();
        const byKey: { [key: string]: HistoryGroupModel } = {};
        for (let i: number = 0; i < models.length; i++) {
            byKey[models[i as number].key] = models[i as number];
        }
        for (let i: number = 0; i < diff.groupsAdded.length; i++) {
            this.createGroup(byKey[diff.groupsAdded[i as number]]);
        }
        for (let i: number = 0; i < diff.groupsChanged.length; i++) {
            this.groups.get(diff.groupsChanged[i as number]).update(byKey[diff.groupsChanged[i as number]]);
        }
        for (let i: number = 0; i < diff.patched.length; i++) {
            this.patchRow(diff.patched[i as number]);
        }
        if (diff.groupsAdded.length || diff.groupsRemoved.length) {
            this.timeline.setGroups(models.map((model: HistoryGroupModel): string => model.key));
        }
        if (diff.removed.indexOf(this.selectedId) !== -1) {
            this.selectedId = null;
        }
        this.syncSelection();
        if (lost) {
            this.focusRow(neighbor);
        } else if (focused && this.rows.get(focused) && document.activeElement !== this.rows.get(focused).element) {
            this.rows.get(focused).element.focus();
        }
        this.setState(store.size() ? 'ready' : 'empty');
    }

    /**
     * Patches every loaded row, for example after a permission or locale change.
     *
     * @returns {void}
     */
    public refreshRows(): void {
        this.rows.forEach((row: HistoryRow, id: string): void => this.patchRow(id));
    }

    /**
     * Marks a version selected and expands its group.
     *
     * @param {string | null} id - Version id, or null.
     * @returns {void}
     */
    public setSelected(id: string | null): void {
        const previous: string | null = this.selectedId;
        this.selectedId = id;
        if (previous && this.rows.get(previous)) {
            this.patchRow(previous);
        }
        this.syncSelection();
    }

    /**
     * Moves focus to the selected entry, or to the first one.
     *
     * @returns {void}
     */
    public focusSelected(): void {
        const row: HistoryRow | null = (this.selectedId && this.rows.get(this.selectedId)) || this.firstVisibleRow();
        if (row) {
            row.element.focus();
            this.list.setAttribute('aria-activedescendant', row.element.id);
        } else {
            this.list.focus();
        }
    }

    /**
     * The entry to focus after a version leaves the list: the next visible entry, or the previous one.
     *
     * @param {string} id - Version id.
     * @param {string[]} [skip] - Ids that leave the list too.
     * @returns {string | null} Neighbour id, or null when the version is the only entry or not shown.
     */
    public neighborOf(id: string, skip?: string[]): string | null {
        const rows: HTMLElement[] = this.visibleRows().filter((row: HTMLElement): boolean => {
            const rowId: string = row.getAttribute('data-vh-id');
            return rowId === id || !skip || skip.indexOf(rowId) === -1;
        });
        let index: number = -1;
        for (let i: number = 0; i < rows.length; i++) {
            if (rows[i as number].getAttribute('data-vh-id') === id) {
                index = i;
            }
        }
        const neighbor: HTMLElement | undefined = index < 0 ? undefined : rows[index + 1] || rows[index - 1];
        return neighbor ? neighbor.getAttribute('data-vh-id') : null;
    }

    /**
     * Moves focus to an entry, or to the selected or first entry when it is not shown.
     *
     * @param {string | null} id - Version id.
     * @returns {void}
     */
    public focusRow(id: string | null): void {
        const row: HistoryRow | undefined = id ? this.rows.get(id) : undefined;
        if (!row) {
            this.focusSelected();
            return;
        }
        row.element.focus();
        this.list.setAttribute('aria-activedescendant', row.element.id);
    }

    /**
     * Row of a loaded version, if it is rendered.
     *
     * @param {string} id - Version id.
     * @returns {HistoryRow | undefined} Row.
     */
    public getRow(id: string): HistoryRow | undefined {
        return this.rows.get(id);
    }

    /**
     * Releases the panel.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.list.removeEventListener('keydown', this.onKeyDown);
        this.list.removeEventListener('focus', this.onListFocus);
        this.retry.removeEventListener('click', this.onRetryClick);
        this.more.removeEventListener('click', this.onMoreClick);
        this.rows.forEach((row: HistoryRow): void => row.destroy());
        this.rows.clear();
        this.groups.forEach((group: HistoryGroup): void => group.destroy());
        this.groups.clear();
        this.timeline.destroy();
        this.filter.destroy();
        detach(this.banner);
        detach(this.state);
        detach(this.list);
        detach(this.more);
    }

    private createGroup(model: HistoryGroupModel): void {
        const group: HistoryGroup = new HistoryGroup(model, this.expanded[model.key] === true, this.groupHost);
        this.groups.set(model.key, group);
    }

    private rowOf(id: string): HistoryRow {
        let row: HistoryRow | undefined = this.rows.get(id);
        if (!row) {
            row = new HistoryRow(this.host.viewOf(id), this.stateOf(id), this.host);
            this.rows.set(id, row);
        }
        return row;
    }

    private patchRow(id: string): void {
        const row: HistoryRow | undefined = this.rows.get(id);
        if (row) {
            row.update(this.host.viewOf(id), this.stateOf(id));
        }
    }

    private stateOf(id: string): HistoryRowState {
        return { selected: id === this.selectedId, pending: this.host.isPending(id) };
    }

    private syncSelection(): void {
        const id: string | null = this.selectedId;
        const model: HistoryGroupModel | null = id && this.store ? this.store.groupOf(id) : null;
        if (model && model.ids[0] !== id && this.groups.get(model.key)) {
            this.groups.get(model.key).setExpanded(true);
        }
        if (id) {
            this.patchRow(id);
        }
        this.timeline.select(model ? model.key : null);
    }

    private focusedId(): string | null {
        const row: Element | null = this.list.querySelector('.' + cls.CLS_VH_ROW + ':focus');
        return row ? row.getAttribute('data-vh-id') : null;
    }

    private visibleRows(): HTMLElement[] {
        const all: NodeListOf<HTMLElement> = this.list.querySelectorAll('.' + cls.CLS_VH_ROW);
        const visible: HTMLElement[] = [];
        for (let i: number = 0; i < all.length; i++) {
            const children: HTMLElement | null = all[i as number].closest('.' + cls.CLS_VH_GROUP_CHILDREN) as HTMLElement;
            if (!children || children.style.display !== 'none') {
                visible.push(all[i as number]);
            }
        }
        return visible;
    }

    private firstVisibleRow(): HistoryRow | null {
        const first: HTMLElement | undefined = this.visibleRows()[0];
        return first ? this.rows.get(first.getAttribute('data-vh-id')) : null;
    }

    private updateMore(): void {
        const visible: boolean = !!this.store && this.store.hasMore() && this.list.style.display !== 'none';
        this.more.style.display = visible ? '' : 'none';
    }

    private filterItems(): ItemModel[] {
        const l10n: L10n = this.host.l10n;
        return [
            { id: FILTER_ALL, text: l10n.getConstant('versionFilterAll'), iconCss: this.namedOnly ? '' : 'e-icons e-check' },
            { id: FILTER_NAMED, text: l10n.getConstant('versionFilterNamed'), iconCss: this.namedOnly ? 'e-icons e-check' : '' }
        ];
    }

    /**
     * Handles keyboard navigation.
     *
     * @param {KeyboardEvent} e - Event.
     * @returns {void}
     */
    private readonly onKeyDown: (e: KeyboardEvent) => void = (e: KeyboardEvent): void => {
        const rows: HTMLElement[] = this.visibleRows();
        if (!rows.length) {
            return;
        }
        const current: number = rows.indexOf(document.activeElement as HTMLElement);
        let next: number = -1;
        switch (e.key) {
        case 'ArrowDown':
            next = current < 0 ? 0 : Math.min(rows.length - 1, current + 1);
            break;
        case 'ArrowUp':
            next = current < 0 ? 0 : Math.max(0, current - 1);
            break;
        case 'Home':
            next = 0;
            break;
        case 'End':
            next = rows.length - 1;
            break;
        case 'Escape':
            e.preventDefault();
            this.host.onEscape();
            return;
        default:
            return;
        }
        e.preventDefault();
        rows[next as number].focus();
        this.list.setAttribute('aria-activedescendant', rows[next as number].id);
    };

    /**
     * Moves focus from the list to the selected entry.
     *
     * @param {FocusEvent} e - Event.
     * @returns {void}
     */
    private readonly onListFocus: (e: FocusEvent) => void = (e: FocusEvent): void => {
        if (e.target === this.list) {
            this.focusSelected();
        }
    };

    /**
     * Retries the first load.
     *
     * @returns {void}
     */
    private readonly onRetryClick: () => void = (): void => {
        this.host.onRetry();
    };

    /**
     * Loads the next page.
     *
     * @returns {void}
     */
    private readonly onMoreClick: () => void = (): void => {
        this.host.onLoadMore();
    };
}
