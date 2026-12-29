/**
 * Comment popup.
 *
 * The floating thread cards shown when the sidebar is closed. They have no header
 * or title. Each thread is its own floating popup: the first one is anchored below
 * the commented text, or to the gutter indicator of the block when there is no text
 * to anchor to, and every further thread is stacked below the one before it. The
 * new-comment composer is a single popup. Built on the Syncfusion Popup.
 */

import { Browser, EventHandler, L10n, addClass, createElement, detach, removeClass } from '@syncfusion/ej2-base';
import { Popup } from '@syncfusion/ej2-popups';
import { CommentThreadView } from '../interface';
import { CommentCard, CommentCardContext } from './comment-card';
import { CommentInput } from '../input/comment-input';
import * as cls from '../classes';

/**
 * Callbacks the popup uses.
 *
 * @hidden
 */
export interface CommentPopupHost {
    l10n: L10n;
    enableRtl: boolean;
    zIndex: number;
    cardContext: CommentCardContext;
    onClose(): void;
}

/** One floating popup: its element, its body and the Syncfusion Popup that places it. */
interface FloatingItem {
    element: HTMLElement;
    body: HTMLElement;
    popup: Popup;
}

/** Space between stacked thread popups, in px. */
const STACK_GAP: number = 8;

/**
 * Comment popup.
 *
 * @hidden
 */
export class CommentPopup {
    public element: HTMLElement;
    /** Threads shown, or empty when the composer is shown. */
    public threadIds: string[] = [];
    /** Whether the composer is shown. */
    public isComposer: boolean = false;
    private host: CommentPopupHost;
    private popup: Popup;
    private body: HTMLElement;
    private cards: CommentCard[] = [];
    private extras: FloatingItem[] = [];
    private composer: CommentInput;
    private anchor: HTMLElement;
    /**
     * Closes the popup on a mouse down outside it.
     *
     * @param {MouseEvent} e - Mouse event.
     * @returns {void}
     */
    private readonly onDocumentMouseDown: (e: MouseEvent) => void = (e: MouseEvent): void => {
        const target: HTMLElement = e.target as HTMLElement;
        if (!this.isOpen() || this.element.contains(target) || (this.anchor && this.anchor.contains(target)) ||
            this.extras.some((item: FloatingItem): boolean => item.element.contains(target)) ||
            target.closest('.e-dropdown-popup, .e-rte-comment-indicator, .e-rte-comment-filter-popup, .e-tooltip-wrap')) {
            return;
        }
        this.host.onClose();
    };

    constructor(host: CommentPopupHost) {
        this.host = host;
        this.render();
    }

    /**
     * Shows one floating popup per thread. The first is placed against the anchor and
     * each further one is stacked below the one before it.
     *
     * @param {CommentThreadView[]} views - Threads to show.
     * @param {HTMLElement} anchor - Element the first popup is placed against.
     * @returns {void}
     */
    public showThreads(views: CommentThreadView[], anchor: HTMLElement): void {
        this.clearBody();
        this.isComposer = false;
        removeClass([this.element], 'e-rte-comment-popup-composer');
        this.threadIds = views.map((view: CommentThreadView): string => view.id);
        for (let i: number = 0; i < views.length; i++) {
            const card: CommentCard = new CommentCard(views[i as number], this.host.cardContext, false);
            card.setSelected(true);
            this.cards.push(card);
            if (i === 0) {
                this.body.appendChild(card.element);
            } else {
                const item: FloatingItem = this.createFloating();
                item.body.appendChild(card.element);
                this.extras.push(item);
            }
        }
        this.open(anchor);
        this.placeExtras();
    }

    /**
     * Updates the shown cards after a change. Closes the popups when none of their threads is left,
     * and shows the remaining threads again when some are gone.
     *
     * @param {Function} getView - Returns the current view of a thread.
     * @returns {void}
     */
    public refresh(getView: (id: string) => CommentThreadView | null): void {
        if (this.isComposer || !this.isOpen()) {
            return;
        }
        const views: CommentThreadView[] = [];
        for (let i: number = 0; i < this.cards.length; i++) {
            const view: CommentThreadView | null = getView(this.cards[i as number].view.id);
            if (view) {
                views.push(view);
            }
        }
        if (!views.length) {
            this.host.onClose();
        } else if (views.length !== this.cards.length) {
            this.showThreads(views, this.anchor);
        } else {
            for (let i: number = 0; i < this.cards.length; i++) {
                this.cards[i as number].update(views[i as number]);
            }
            this.reposition();
        }
    }

    /**
     * Re-renders every card, for permission or locale changes.
     *
     * @returns {void}
     */
    public refreshCards(): void {
        for (let i: number = 0; i < this.cards.length; i++) {
            this.cards[i as number].update(this.cards[i as number].view, true);
        }
    }

    /**
     * Shows the new-comment composer.
     *
     * @param {CommentInput} composer - Composer input; the popup destroys it when it closes.
     * @param {HTMLElement} anchor - Element the popup is placed against.
     * @returns {void}
     */
    public showComposer(composer: CommentInput, anchor: HTMLElement): void {
        this.clearBody();
        this.isComposer = true;
        addClass([this.element], 'e-rte-comment-popup-composer');
        this.threadIds = [];
        this.composer = composer;
        this.body.appendChild(composer.element);
        this.open(anchor);
        composer.focus();
    }

    /**
     * Whether the popup is open.
     *
     * @returns {boolean} Open flag.
     */
    public isOpen(): boolean {
        return this.element.classList.contains('e-popup-open');
    }

    /**
     * Moves the popup to its anchor after a scroll, resize or edit.
     *
     * @returns {void}
     */
    public reposition(): void {
        if (this.isOpen() && this.anchor && this.anchor.isConnected) {
            this.popup.relateTo = this.anchor;
            this.popup.refreshPosition(this.anchor);
            this.placeExtras();
        } else if (this.isOpen()) {
            this.host.onClose();
        }
    }

    /**
     * Closes the popup and destroys its content.
     *
     * @returns {void}
     */
    public hide(): void {
        if (this.isOpen()) {
            this.popup.hide();
        }
        this.clearBody();
        this.threadIds = [];
        this.isComposer = false;
        if (this.anchor && this.anchor.classList.contains(cls.CLS_COMMENT_SELECTION_ANCHOR)) {
            detach(this.anchor);
        }
        this.anchor = null;
        EventHandler.remove(document, 'mousedown', this.onDocumentMouseDown);
    }

    /**
     * Destroys the popup.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.hide();
        if (this.popup) {
            this.popup.destroy();
        }
        if (this.element && this.element.parentNode) {
            detach(this.element);
        }
    }

    private render(): void {
        const item: FloatingItem = this.createFloating();
        this.element = item.element;
        this.body = item.body;
        this.popup = item.popup;
    }

    private createFloating(): FloatingItem {
        const l10n: L10n = this.host.l10n;
        const element: HTMLElement = createElement('div', {
            className: cls.CLS_COMMENT_POPUP + ' e-popup-close',
            attrs: { role: 'dialog', 'aria-label': l10n.getConstant('comments') }
        });
        if (this.host.enableRtl) {
            addClass([element], 'e-rtl');
        }
        if (Browser.isDevice) {
            addClass([element], 'e-bigger');
        }
        const body: HTMLElement = createElement('div', { className: cls.CLS_COMMENT_POPUP_BODY });
        element.appendChild(body);
        document.body.appendChild(element);
        EventHandler.add(element, 'keydown', (e: KeyboardEvent): void => {
            if (e.key === 'Escape') {
                this.host.onClose();
            }
        }, this);
        const popup: Popup = new Popup(element, {
            relateTo: document.body,
            position: { X: this.host.enableRtl ? 'right' : 'left', Y: 'top' },
            collision: { X: 'flip', Y: 'fit' },
            zIndex: this.host.zIndex,
            enableRtl: this.host.enableRtl,
            actionOnScroll: 'reposition'
        });
        popup.hide();
        return { element: element, body: body, popup: popup };
    }

    /**
     * Stacks the further thread popups, each just below the one before it.
     *
     * @returns {void}
     */
    private placeExtras(): void {
        let previous: HTMLElement = this.element;
        for (let i: number = 0; i < this.extras.length; i++) {
            const item: FloatingItem = this.extras[i as number];
            item.popup.relateTo = previous;
            item.popup.position = { X: this.host.enableRtl ? 'right' : 'left', Y: 'bottom' };
            item.popup.collision = { X: 'flip', Y: 'none' };
            item.popup.offsetX = 0;
            item.popup.offsetY = STACK_GAP;
            item.popup.dataBind();
            item.popup.show();
            item.popup.refreshPosition(previous);
            previous = item.element;
        }
    }

    private open(anchor: HTMLElement): void {
        if (this.anchor && this.anchor !== anchor && this.anchor.classList.contains(cls.CLS_COMMENT_SELECTION_ANCHOR)) {
            detach(this.anchor);
        }
        this.anchor = anchor;
        this.popup.relateTo = anchor;
        if (anchor.classList.contains(cls.CLS_COMMENT_SELECTION_ANCHOR)) {
            // The composer opens just below the selected text, flipping above it when there is no room.
            this.popup.position = { X: this.host.enableRtl ? 'right' : 'left', Y: 'bottom' };
            this.popup.collision = { X: 'flip', Y: 'flip' };
            this.popup.offsetX = 0;
            this.popup.offsetY = 4;
        } else {
            // Place the card on the start side of the gutter indicator, as in the Figma.
            this.popup.position = { X: this.host.enableRtl ? 'right' : 'left', Y: 'top' };
            this.popup.collision = { X: 'flip', Y: 'fit' };
            this.popup.offsetX = this.host.enableRtl ? (anchor.offsetWidth + 8) : -(this.element.offsetWidth || 360) - 8;
            this.popup.offsetY = 0;
        }
        this.popup.dataBind();
        this.popup.show();
        this.popup.refreshPosition(anchor);
        EventHandler.add(document, 'mousedown', this.onDocumentMouseDown, this);
    }

    private clearBody(): void {
        for (let i: number = 0; i < this.cards.length; i++) {
            this.cards[i as number].destroy();
        }
        this.cards = [];
        for (let i: number = 0; i < this.extras.length; i++) {
            this.extras[i as number].popup.destroy();
            detach(this.extras[i as number].element);
        }
        this.extras = [];
        if (this.composer) {
            this.composer.destroy();
            this.composer = null;
        }
        this.body.innerHTML = '';
    }
}
