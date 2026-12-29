/**
 * Change card.
 *
 * One card per pending change in the Changes panel: avatar, author name, day
 * and time, the change label, and the Discard and Accept buttons. Author names
 * and quoted text are rendered as text, never as HTML.
 */

import { EventHandler, Internationalization, L10n, createElement, detach } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { createCollaboratorAvatar } from '../../collaboration/collaborator-avatar';
import { TrackedChangeView } from '../interface';
import * as cls from '../classes';

/**
 * Panel members the card uses.
 *
 * @hidden
 */
export interface ChangeCardContext {
    /** Localized strings. */
    l10n: L10n;
    /** Editor locale, for the date and time. */
    locale: string;
    /** Accepts one change. */
    onAccept(id: string): void;
    /** Discards one change. */
    onReject(id: string): void;
    /** Moves the editor selection to the change. */
    onSelect(id: string): void;
    /** Highlights the change while the pointer is over the card. */
    onHover(id: string | null): void;
}

/**
 * Card state that is not part of the change.
 *
 * @hidden
 */
export interface ChangeCardState {
    /** The card is the active change. */
    selected: boolean;
    /** A resolution was sent and is waiting (collaboration settle). */
    pending: boolean;
    /** The last resolution was refused, with the reason. */
    conflict: string;
}

/**
 * Formats the card time: `Today 12:38 PM`, `Yesterday 4:05 PM`, else a short date and time.
 *
 * @param {number} time - Epoch milliseconds.
 * @param {L10n} l10n - Localized strings.
 * @param {string} locale - Editor locale.
 * @param {number} now - Current time, for tests.
 * @returns {string} Day and time, or `''` for an unknown time.
 * @hidden
 */
export function formatChangeTime(time: number, l10n: L10n, locale: string, now?: number): string {
    if (!time) {
        return '';
    }
    const intl: Internationalization = new Internationalization(locale || undefined);
    const date: Date = new Date(time);
    const clock: string = intl.formatDate(date, { type: 'time', skeleton: 'short' });
    const today: Date = new Date(now || Date.now());
    const startOfToday: number = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const day: number = 24 * 60 * 60 * 1000;
    if (time >= startOfToday) {
        return l10n.getConstant('tcToday') + ' ' + clock;
    }
    if (time >= startOfToday - day) {
        return l10n.getConstant('tcYesterday') + ' ' + clock;
    }
    return intl.formatDate(date, { type: 'date', skeleton: 'medium' }) + ' ' + clock;
}

/**
 * One change card.
 *
 * @hidden
 */
export class ChangeCard {
    /** Card element. */
    public element: HTMLElement;
    private context: ChangeCardContext;
    private view: TrackedChangeView;
    private state: ChangeCardState;
    private header: HTMLElement;
    private avatarHost: HTMLElement;
    private nameElement: HTMLElement;
    private timeElement: HTMLElement;
    private labelElement: HTMLElement;
    private statusElement: HTMLElement;
    private acceptButton: Button;
    private rejectButton: Button;
    private avatarKey: string = '';

    /**
     * @param {TrackedChangeView} view - Change snapshot.
     * @param {ChangeCardState} state - Card state.
     * @param {ChangeCardContext} context - Panel callbacks.
     */
    constructor(view: TrackedChangeView, state: ChangeCardState, context: ChangeCardContext) {
        this.context = context;
        this.render();
        this.update(view, state);
    }

    private render(): void {
        this.element = createElement('div', { className: cls.CLS_TC_CARD, attrs: { role: 'listitem', tabindex: '-1' } });
        this.header = createElement('div', { className: cls.CLS_TC_CARD_HEADER });
        this.avatarHost = createElement('span', { className: cls.CLS_TC_AVATAR });
        const meta: HTMLElement = createElement('div', { className: cls.CLS_TC_CARD_META });
        this.nameElement = createElement('span', { className: cls.CLS_TC_CARD_NAME });
        this.timeElement = createElement('span', { className: cls.CLS_TC_CARD_TIME });
        meta.appendChild(this.nameElement);
        meta.appendChild(this.timeElement);
        const actions: HTMLElement = createElement('div', { className: cls.CLS_TC_CARD_ACTIONS });
        const reject: HTMLElement = createElement('button', { className: cls.CLS_TC_REJECT, attrs: { type: 'button' } });
        const accept: HTMLElement = createElement('button', { className: cls.CLS_TC_ACCEPT, attrs: { type: 'button' } });
        actions.appendChild(reject);
        actions.appendChild(accept);
        this.header.appendChild(this.avatarHost);
        this.header.appendChild(meta);
        this.header.appendChild(actions);
        this.labelElement = createElement('div', { className: cls.CLS_TC_CARD_LABEL });
        this.statusElement = createElement('div', { className: cls.CLS_TC_CARD_STATUS, attrs: { role: 'status' } });
        this.statusElement.hidden = true;
        this.element.appendChild(this.header);
        this.element.appendChild(this.labelElement);
        this.element.appendChild(this.statusElement);
        this.rejectButton = new Button({ iconCss: 'e-icons e-close', cssClass: 'e-outline e-small e-icon-btn' });
        this.rejectButton.appendTo(reject);
        this.acceptButton = new Button({ iconCss: 'e-icons e-check', cssClass: 'e-outline e-small e-icon-btn' });
        this.acceptButton.appendTo(accept);
        EventHandler.add(reject, 'click', this.onRejectClick, this);
        EventHandler.add(accept, 'click', this.onAcceptClick, this);
        EventHandler.add(this.element, 'click', this.onCardClick, this);
        EventHandler.add(this.element, 'mouseenter', this.onMouseEnter, this);
        EventHandler.add(this.element, 'mouseleave', this.onMouseLeave, this);
    }

    /**
     * Updates the card from a new snapshot and state.
     *
     * @param {TrackedChangeView} view - Change snapshot.
     * @param {ChangeCardState} state - Card state.
     * @returns {void}
     */
    public update(view: TrackedChangeView, state: ChangeCardState): void {
        const l10n: L10n = this.context.l10n;
        this.view = view;
        this.state = state;
        this.element.setAttribute('data-change-id', view.id);
        this.element.setAttribute('data-change-type', view.type);
        const avatarKey: string = view.author.id + '|' + view.author.name + '|' + view.author.color + '|' + (view.author.avatarUrl || '');
        if (avatarKey !== this.avatarKey) {
            this.avatarKey = avatarKey;
            this.avatarHost.textContent = '';
            this.avatarHost.appendChild(createCollaboratorAvatar({
                key: view.author.id,
                name: view.author.name,
                color: view.author.color,
                avatarUrl: view.author.avatarUrl || '',
                isLocal: false
            }, view.author.name));
        }
        this.nameElement.textContent = view.author.name;
        this.nameElement.classList.toggle(cls.CLS_TC_AUTHOR_UNAVAILABLE, !!view.author.unavailable);
        const when: string = formatChangeTime(view.capturedAt, l10n, this.context.locale);
        this.timeElement.textContent = when;
        if (view.capturedAt) {
            this.timeElement.setAttribute('data-tc-date', new Date(view.capturedAt).toLocaleString());
        } else {
            this.timeElement.removeAttribute('data-tc-date');
        }
        this.labelElement.textContent = view.description;
        const accept: string = l10n.getConstant('acceptChange');
        const discard: string = l10n.getConstant('discardChange');
        this.acceptButton.disabled = state.pending || !view.canAccept;
        this.rejectButton.disabled = state.pending || !view.canReject;
        // Apply now, so a second click cannot resolve the change while the update waits.
        this.acceptButton.dataBind();
        this.rejectButton.dataBind();
        this.setLabel(this.acceptButton.element, accept, view);
        this.setLabel(this.rejectButton.element, discard, view);
        this.element.setAttribute('aria-label', view.description + ', ' + view.author.name + (when ? ', ' + when : ''));
        this.element.classList.toggle(cls.CLS_TC_CARD_SELECTED, state.selected);
        this.element.classList.toggle(cls.CLS_TC_CARD_PENDING, state.pending);
        this.element.classList.toggle(cls.CLS_TC_CARD_CONFLICT, !!state.conflict);
        if (state.selected) {
            this.element.setAttribute('aria-current', 'true');
        } else {
            this.element.removeAttribute('aria-current');
        }
        const status: string = state.conflict ? l10n.getConstant('tcConflict') : state.pending ? l10n.getConstant('tcPending') : '';
        this.statusElement.textContent = status;
        this.statusElement.hidden = !status;
    }

    private setLabel(button: HTMLElement, action: string, view: TrackedChangeView): void {
        const label: string = action + ': ' + view.description + ', ' + view.author.name;
        button.setAttribute('aria-label', label);
        button.setAttribute('data-tc-tooltip', action);
    }

    /**
     * Moves keyboard focus to the card.
     *
     * @returns {void}
     */
    public focus(): void {
        this.element.focus();
    }

    // A disabled button raises no click, so these run only for an allowed action.
    private onAcceptClick(e: MouseEvent): void {
        e.stopPropagation();
        this.context.onAccept(this.view.id);
    }

    private onRejectClick(e: MouseEvent): void {
        e.stopPropagation();
        this.context.onReject(this.view.id);
    }

    private onCardClick(): void {
        this.context.onSelect(this.view.id);
    }

    private onMouseEnter(): void {
        this.context.onHover(this.view.id);
    }

    private onMouseLeave(): void {
        this.context.onHover(null);
    }

    /**
     * Removes the card and its controls.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (!this.element) {
            return;
        }
        EventHandler.clearEvents(this.element);
        EventHandler.clearEvents(this.acceptButton.element);
        this.acceptButton.destroy();
        EventHandler.clearEvents(this.rejectButton.element);
        this.rejectButton.destroy();
        detach(this.element);
        this.element = null;
    }
}
