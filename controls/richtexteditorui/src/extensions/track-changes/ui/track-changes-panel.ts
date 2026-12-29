/**
 * Changes panel.
 *
 * Renders the pending changes into the shared editor sidebar: one card per
 * change in document order, an empty state, and a menu with Accept All and
 * Discard All. Cards are reused by change id, so a refresh only adds, updates
 * and removes the cards that changed.
 */

import { Browser, EventHandler, L10n, addClass, createElement, detach } from '@syncfusion/ej2-base';
import { DropDownButton, ItemModel, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { Tooltip, TooltipEventArgs } from '@syncfusion/ej2-popups';
import { SidebarPanelElements } from '../../../common/interface';
import { TrackedChangeView } from '../interface';
import { ChangeCard, ChangeCardContext, ChangeCardState } from './change-card';
import * as cls from '../classes';

/**
 * Panel members the module provides.
 *
 * @hidden
 */
export interface TrackChangesPanelHost extends ChangeCardContext {
    /** Right-to-left layout. */
    enableRtl: boolean;
    /** Whether Accept All / Discard All are allowed. */
    canResolveAll(): boolean;
    /** Accepts every pending change. */
    onAcceptAll(): void;
    /** Discards every pending change. */
    onRejectAll(): void;
    /** Returns focus to the editor. */
    onEscape(): void;
    /** Editor element that the header menu must stay within. */
    editorElement?: HTMLElement;
}

/**
 * Changes panel.
 *
 * @hidden
 */
export class TrackChangesPanel {
    private host: TrackChangesPanelHost;
    private element: HTMLElement;
    private list: HTMLElement;
    private empty: HTMLElement;
    private menuButton: DropDownButton;
    private tooltip: Tooltip;
    private cards: { [id: string]: ChangeCard } = {};
    private order: string[] = [];

    /**
     * @param {SidebarPanelElements} elements - Shared sidebar slots.
     * @param {TrackChangesPanelHost} host - Module callbacks.
     */
    constructor(elements: SidebarPanelElements, host: TrackChangesPanelHost) {
        this.host = host;
        this.render(elements);
    }

    private render(elements: SidebarPanelElements): void {
        const l10n: L10n = this.host.l10n;
        this.element = elements.content;
        addClass([this.element], cls.CLS_TC_PANEL);
        if (Browser.isDevice) {
            addClass([this.element, elements.actions], 'e-bigger');
        }
        this.list = createElement('div', { className: cls.CLS_TC_LIST, attrs: { role: 'list', 'aria-label': l10n.getConstant('trackChanges') } });
        this.empty = createElement('div', { className: cls.CLS_TC_EMPTY, attrs: { role: 'status' } });
        this.empty.textContent = l10n.getConstant('noPendingChanges');
        this.element.appendChild(this.list);
        this.element.appendChild(this.empty);
        EventHandler.add(this.list, 'keydown', this.onKeyDown, this);
        const button: HTMLButtonElement = createElement('button', {
            className: cls.CLS_TC_MENU_BTN,
            attrs: { type: 'button', 'aria-label': l10n.getConstant('trackChangesMoreOptions'), title: l10n.getConstant('trackChangesMoreOptions') }
        }) as HTMLButtonElement;
        elements.actions.appendChild(button);
        this.menuButton = new DropDownButton({
            iconCss: 'e-icons e-more-vertical-1',
            cssClass: 'e-caret-hide e-flat ' + cls.CLS_TC_MENU_BTN,
            enableRtl: this.host.enableRtl,
            items: this.menuItems(),
            beforeOpen: (): void => {
                // Re-render the items now: the state reflects the current changes and permissions.
                this.menuButton.items = this.menuItems();
                this.menuButton.dataBind();
            },
            select: (args: MenuEventArgs): void => {
                if (args.item.id === 'tc-accept-all') {
                    this.host.onAcceptAll();
                } else {
                    this.host.onRejectAll();
                }
            }
        });
        this.menuButton.appendTo(button);
        if (this.host.editorElement) {
            this.menuButton.dropDown.viewPortElement = this.host.editorElement;
        }
        this.tooltip = new Tooltip({
            target: '[data-tc-tooltip], [data-tc-date]',
            cssClass: cls.CLS_TC_TOOLTIP,
            beforeRender: (args: TooltipEventArgs): void => {
                const target: HTMLElement = args.target as HTMLElement;
                this.tooltip.content = target.getAttribute('data-tc-tooltip') || target.getAttribute('data-tc-date') || '';
            }
        });
        this.tooltip.appendTo(this.element);
    }

    private menuItems(): ItemModel[] {
        const l10n: L10n = this.host.l10n;
        const allowed: boolean = this.host.canResolveAll() && this.order.length > 0;
        return [
            { id: 'tc-accept-all', text: l10n.getConstant('acceptAllChanges'), iconCss: 'e-icons e-changes-accept', disabled: !allowed },
            { id: 'tc-discard-all', text: l10n.getConstant('discardAllChanges'), iconCss: 'e-icons e-changes-reject', disabled: !allowed }
        ];
    }

    /**
     * Shows the given changes. Cards are matched by id; new cards are created,
     * changed cards are updated and cards of resolved changes are removed.
     *
     * @param {TrackedChangeView[]} views - Pending changes in document order.
     * @param {Function} stateOf - Returns the card state of a change.
     * @returns {void}
     */
    public renderChanges(views: TrackedChangeView[], stateOf: (view: TrackedChangeView) => ChangeCardState): void {
        const next: { [id: string]: ChangeCard } = {};
        const order: string[] = [];
        for (let i: number = 0; i < views.length; i++) {
            const view: TrackedChangeView = views[i as number];
            let card: ChangeCard = this.cards[view.id];
            if (card) {
                card.update(view, stateOf(view));
                delete this.cards[view.id];
            } else {
                card = new ChangeCard(view, stateOf(view), this.host);
            }
            next[view.id] = card;
            order.push(view.id);
            // Keep the DOM in document order without moving cards that are already in place.
            const current: Element | null = this.list.children[i as number] || null;
            if (current !== card.element) {
                this.list.insertBefore(card.element, current);
            }
        }
        const stale: string[] = Object.keys(this.cards);
        for (let i: number = 0; i < stale.length; i++) {
            this.cards[stale[i as number]].destroy();
        }
        this.cards = next;
        this.order = order;
        this.empty.hidden = order.length > 0;
        this.list.hidden = order.length === 0;
    }

    /**
     * Scrolls the list to a card without moving focus.
     *
     * @param {string} id - Change id.
     * @returns {void}
     */
    public reveal(id: string): void {
        const card: ChangeCard = id ? this.cards[id as string] : null;
        if (card && card.element && typeof card.element.scrollIntoView === 'function') {
            card.element.scrollIntoView({ block: 'nearest' });
        }
    }

    /**
     * Returns the card element of a change, for tests.
     *
     * @param {string} id - Change id.
     * @returns {HTMLElement | null} Card element.
     * @hidden
     */
    public getCardElement(id: string): HTMLElement | null {
        const card: ChangeCard = this.cards[id as string];
        return card ? card.element : null;
    }

    private onKeyDown(e: KeyboardEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        const cardElement: HTMLElement | null = target.closest('.' + cls.CLS_TC_CARD) as HTMLElement;
        const id: string = cardElement ? cardElement.getAttribute('data-change-id') : '';
        const index: number = this.order.indexOf(id);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            const nextIndex: number = index + (e.key === 'ArrowDown' ? 1 : -1);
            const nextId: string = this.order[nextIndex as number];
            if (nextId && this.cards[nextId as string]) {
                e.preventDefault();
                this.cards[nextId as string].focus();
            }
        } else if (e.key === 'Enter' && cardElement === target && id) {
            e.preventDefault();
            this.host.onSelect(id);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            this.host.onEscape();
        }
    }

    /**
     * Removes the panel content and its controls.
     *
     * @returns {void}
     */
    public destroy(): void {
        const ids: string[] = Object.keys(this.cards);
        for (let i: number = 0; i < ids.length; i++) {
            this.cards[ids[i as number]].destroy();
        }
        this.cards = {};
        this.order = [];
        if (this.list) {
            EventHandler.clearEvents(this.list);
            detach(this.list);
            detach(this.empty);
            this.list = null;
            this.empty = null;
        }
        if (this.tooltip) {
            this.tooltip.destroy();
            this.tooltip = null;
        }
        if (this.menuButton) {
            const button: HTMLElement = this.menuButton.element;
            this.menuButton.destroy();
            this.menuButton = null;
            detach(button);
        }
    }
}
