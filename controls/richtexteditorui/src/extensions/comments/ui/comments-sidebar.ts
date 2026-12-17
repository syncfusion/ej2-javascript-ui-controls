/**
 * Renderer for comment threads hosted by the shared editor sidebar.
 */

import { Browser, L10n, addClass, createElement, detach, removeClass } from '@syncfusion/ej2-base';
import { CheckBox, ChangeEventArgs as CheckBoxChangeEventArgs } from '@syncfusion/ej2-buttons';
import { DropDownButton } from '@syncfusion/ej2-splitbuttons';
import { Tooltip, TooltipEventArgs, createSpinner, hideSpinner, showSpinner } from '@syncfusion/ej2-popups';
import { SidebarPanelElements } from '../../../common/interface';
import { CommentFilterState, CommentThreadView } from '../interface';
import { CommentCard, CommentCardContext } from './comment-card';
import { threadDomId } from './highlight-styles';
import * as cls from '../classes';

/**
 * Callbacks the sidebar uses.
 *
 * @hidden
 */
export interface CommentsSidebarHost {
    l10n: L10n;
    enableRtl: boolean;
    cardContext: CommentCardContext;
    onFilterChange(filter: CommentFilterState): void;
}

/**
 * Comments sidebar.
 *
 * @hidden
 */
export class CommentsSidebar {
    public element: HTMLElement;
    private host: CommentsSidebarHost;
    private list: HTMLElement;
    private composerHost: HTMLElement;
    private status: HTMLElement;
    private cards: Map<string, CommentCard> = new Map<string, CommentCard>();
    private filterButton: DropDownButton;
    private filterPopup: HTMLElement;
    private actions: HTMLElement;
    private openBox: CheckBox;
    private resolvedBox: CheckBox;
    private tooltip: Tooltip;
    private filter: CommentFilterState = { open: true, resolved: true };
    private isDestroyed: boolean = false;

    /**
     * @param {SidebarPanelElements} elements - Shared sidebar slots.
     * @param {CommentsSidebarHost} host - Callbacks.
     */
    constructor(elements: SidebarPanelElements, host: CommentsSidebarHost) {
        this.host = host;
        this.render(elements);
    }

    /**
     * Sets the filter checkboxes.
     *
     * @param {CommentFilterState} filter - Statuses shown.
     * @returns {void}
     */
    public setFilter(filter: CommentFilterState): void {
        this.filter = { open: filter.open, resolved: filter.resolved };
        if (this.openBox) {
            this.openBox.checked = filter.open;
            this.openBox.dataBind();
            this.resolvedBox.checked = filter.resolved;
            this.resolvedBox.dataBind();
        }
        const filterButton: HTMLElement = this.actions.querySelector('.e-rte-comment-filter-btn') as HTMLElement;
        const filterElements: HTMLElement[] = [this.filterButton.element, filterButton];
        if (filter.open && filter.resolved) {
            removeClass(filterElements, 'e-active');
        } else {
            addClass(filterElements, 'e-active');
        }
    }

    /**
     * Renders the given threads, keeping the cards that did not change.
     *
     * @param {CommentThreadView[]} views - Threads to show, newest first.
     * @param {string | null} activeId - Selected thread.
     * @returns {void}
     */
    public renderThreads(views: CommentThreadView[], activeId: string | null): void {
        const keep: { [id: string]: boolean } = {};
        let previous: HTMLElement = null;
        for (let i: number = 0; i < views.length; i++) {
            const view: CommentThreadView = views[i as number];
            keep[view.id] = true;
            let card: CommentCard = this.cards.get(view.id);
            if (card) {
                card.update(view);
            } else {
                card = new CommentCard(view, this.host.cardContext, true);
                card.element.id = threadDomId(view.id);
                this.cards.set(view.id, card);
            }
            card.setSelected(view.id === activeId);
            const expected: Node = previous ? previous.nextSibling : this.list.firstChild;
            if (expected !== card.element) {
                this.list.insertBefore(card.element, expected);
            }
            previous = card.element;
        }
        this.cards.forEach((card: CommentCard, id: string): void => {
            if (!keep[id as string]) {
                card.destroy();
                this.cards.delete(id);
            }
        });
        this.status.textContent = views.length ? '' : this.host.l10n.getConstant('commentNoComments');
        if (views.length) {
            addClass([this.status], 'e-hidden');
        } else {
            removeClass([this.status], 'e-hidden');
            this.status.className = cls.CLS_COMMENT_EMPTY;
        }
    }

    /**
     * Re-renders every card, for permission or locale changes.
     *
     * @returns {void}
     */
    public refreshCards(): void {
        this.cards.forEach((card: CommentCard): void => {
            card.update(card.view, true);
        });
    }

    /**
     * Scrolls a card into view.
     *
     * @param {string} id - Thread id.
     * @returns {void}
     */
    public scrollToCard(id: string): void {
        const card: CommentCard = this.cards.get(id);
        if (card && card.element.scrollIntoView) {
            card.element.scrollIntoView({ block: 'nearest' });
        }
    }

    /**
     * Shows the provider loading spinner or the load error row.
     *
     * @param {string} status - `loading`, `error` or anything else to clear.
     * @param {string} message - Error message.
     * @returns {void}
     */
    public setSyncStatus(status: string, message: string): void {
        if (status === 'loading') {
            showSpinner(this.list);
        } else {
            hideSpinner(this.list);
        }
        let error: HTMLElement = this.element.querySelector('.' + cls.CLS_COMMENT_ERROR) as HTMLElement;
        if (status === 'error') {
            if (!error) {
                error = createElement('div', { className: cls.CLS_COMMENT_ERROR, attrs: { role: 'alert' } });
                this.list.parentNode.insertBefore(error, this.list);
            }
            error.textContent = this.host.l10n.getConstant('commentLoadError') + (message ? ' ' + message : '');
        } else if (error) {
            detach(error);
        }
    }

    /**
     * Returns the element that hosts the new-comment composer.
     *
     * @returns {HTMLElement} Composer host.
     */
    public getComposerHost(): HTMLElement {
        return this.composerHost;
    }

    /**
     * Destroys the panel and its cards.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isDestroyed = true;
        this.cards.forEach((card: CommentCard): void => {
            card.destroy();
        });
        this.cards.clear();
        if (this.openBox) {
            this.openBox.destroy();
            this.resolvedBox.destroy();
        }
        if (this.filterButton) {
            this.filterButton.destroy();
        }
        if (this.list) {
            hideSpinner(this.list);
        }
        if (this.tooltip) {
            this.tooltip.destroy();
        }
        if (this.filterPopup && this.filterPopup.parentNode) {
            detach(this.filterPopup);
        }
        if (this.element) {
            removeClass([this.element], cls.CLS_COMMENT_SIDEBAR);
            this.element.innerHTML = '';
        }
        if (this.composerHost) {
            removeClass([this.composerHost], cls.CLS_COMMENT_SIDEBAR_COMPOSER);
            this.composerHost.innerHTML = '';
        }
        if (this.actions) {
            this.actions.innerHTML = '';
        }
        if (Browser.isDevice) {
            removeClass([this.element, this.composerHost, this.actions], 'e-bigger');
        }
    }

    /**
     * Renders the comments panel with UI elements.
     *
     * @param {SidebarPanelElements} elements - The sidebar panel UI elements.
     * @returns {void}
     *
     * @hidden
     */
    private render(elements: SidebarPanelElements): void {
        this.element = elements.content;
        this.composerHost = elements.footer;
        this.actions = elements.actions;
        addClass([this.element], cls.CLS_COMMENT_SIDEBAR);
        addClass([this.composerHost], cls.CLS_COMMENT_SIDEBAR_COMPOSER);
        if (Browser.isDevice) {
            addClass([this.element, this.composerHost, this.actions], 'e-bigger');
        }
        this.actions.appendChild(this.renderFilter());
        this.list = createElement('div', { className: cls.CLS_COMMENT_SIDEBAR_LIST, attrs: { role: 'list' } });
        this.element.appendChild(this.list);
        this.status = createElement('div', { className: cls.CLS_COMMENT_EMPTY + ' e-hidden', attrs: { role: 'status' } });
        this.element.appendChild(this.status);
        createSpinner({ target: this.list });
        this.tooltip = new Tooltip({
            target: '[data-comment-date]',
            cssClass: 'e-rte-comment-tooltip',
            beforeRender: (args: TooltipEventArgs): void => {
                this.tooltip.content = (args.target as HTMLElement).getAttribute('data-comment-date');
            }
        });
        this.tooltip.appendTo(this.element);
    }

    private renderFilter(): HTMLElement {
        const l10n: L10n = this.host.l10n;
        const button: HTMLButtonElement = createElement('button', {
            attrs: { type: 'button', 'aria-label': l10n.getConstant('commentFilter'), title: l10n.getConstant('commentFilter') }
        }) as HTMLButtonElement;
        this.filterPopup = createElement('div', { className: cls.CLS_COMMENT_FILTER_POPUP, attrs: { role: 'group' } });
        const heading: HTMLElement = createElement('div', { className: 'e-rte-comment-filter-title' });
        heading.textContent = l10n.getConstant('commentFilterStatus');
        this.filterPopup.appendChild(heading);
        const openInput: HTMLInputElement = createElement('input', { attrs: { type: 'checkbox' } }) as HTMLInputElement;
        const resolvedInput: HTMLInputElement = createElement('input', { attrs: { type: 'checkbox' } }) as HTMLInputElement;
        const openRow: HTMLElement = createElement('div', { className: 'e-rte-comment-filter-item' });
        const resolvedRow: HTMLElement = createElement('div', { className: 'e-rte-comment-filter-item' });
        openRow.appendChild(openInput);
        resolvedRow.appendChild(resolvedInput);
        this.filterPopup.appendChild(openRow);
        this.filterPopup.appendChild(resolvedRow);
        document.body.appendChild(this.filterPopup);
        this.openBox = new CheckBox({
            label: l10n.getConstant('commentFilterOpen'),
            checked: true,
            enableRtl: this.host.enableRtl,
            change: (args: CheckBoxChangeEventArgs): void => {
                this.onFilterChanged({ open: args.checked, resolved: this.filter.resolved });
            }
        });
        this.openBox.appendTo(openInput);
        this.resolvedBox = new CheckBox({
            label: l10n.getConstant('commentFilterResolved'),
            checked: true,
            enableRtl: this.host.enableRtl,
            change: (args: CheckBoxChangeEventArgs): void => {
                this.onFilterChanged({ open: this.filter.open, resolved: args.checked });
            }
        });
        this.resolvedBox.appendTo(resolvedInput);
        this.filterButton = new DropDownButton({
            iconCss: 'e-icons e-filter',
            cssClass: 'e-caret-hide e-flat e-small e-rte-comment-filter-btn',
            target: this.filterPopup,
            enableRtl: this.host.enableRtl
        });
        this.filterButton.appendTo(button);
        return button;
    }

    private onFilterChanged(filter: CommentFilterState): void {
        this.filter = filter;
        this.setFilter(filter);
        this.host.onFilterChange(filter);
    }

}
