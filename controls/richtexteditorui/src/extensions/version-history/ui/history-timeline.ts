/**
 * Owns the EJ2 Timeline of the History panel. The only file that touches the
 * Timeline API.
 *
 * One Timeline item per group. Items have empty `content`; after each render the
 * group's persistent element is moved into the row's content element, so a change of
 * the item list re-appends existing elements and never re-creates a group. Selection
 * changes only the selected item's `dotCss`.
 */
import { createElement, detach } from '@syncfusion/ej2-base';
import { Timeline, TimelineItemModel } from '@syncfusion/ej2-layouts';
import * as cls from '../classes';

const LIST_SELECTOR: string = ':scope > .e-timeline-items';
const ROW_SELECTOR: string = LIST_SELECTOR + ' > .e-timeline-item';
const CONTENT_SELECTOR: string = ':scope > .e-content';

/**
 * Panel members the Timeline uses.
 *
 * @hidden
 */
export interface HistoryTimelineHost {
    /** Right-to-left layout. */
    enableRtl: boolean;
    /** Element of a group. */
    elementOf(key: string): HTMLElement;
}

/**
 * @hidden
 */
export class HistoryTimeline {
    /** Timeline host element. */
    public readonly element: HTMLElement;
    private timeline: Timeline;
    private host: HistoryTimelineHost;
    private keys: string[] = [];
    private selectedKey: string | null = null;

    /**
     * @param {HTMLElement} parent - Element the Timeline is appended to.
     * @param {HistoryTimelineHost} host - Panel callbacks.
     */
    constructor(parent: HTMLElement, host: HistoryTimelineHost) {
        this.host = host;
        this.element = createElement('div', { className: cls.CLS_VH_TIMELINE });
        parent.appendChild(this.element);
        this.timeline = new Timeline({
            orientation: 'Vertical',
            align: 'After',
            enableRtl: host.enableRtl,
            items: []
        });
        this.timeline.appendTo(this.element);
        this.layout();
    }

    /**
     * Group keys in Timeline order.
     *
     * @returns {string[]} Keys.
     */
    public getKeys(): string[] {
        return this.keys.slice();
    }

    /**
     * Shows the given groups in order. Does nothing when the order is unchanged.
     *
     * @param {string[]} keys - Group keys, newest first.
     * @returns {boolean} `true` when the item list changed.
     */
    public setGroups(keys: string[]): boolean {
        if (keys.join('|') === this.keys.join('|')) {
            return false;
        }
        this.keys = keys.slice();
        this.timeline.items = keys.map((key: string): TimelineItemModel => this.itemOf(key));
        this.timeline.dataBind();
        this.placeContent();
        this.layout();
        return true;
    }

    /**
     * Marks the selected group's dot. Only that item and the previously selected one change.
     *
     * @param {string | null} key - Selected group key.
     * @returns {void}
     */
    public select(key: string | null): void {
        if (key === this.selectedKey) {
            return;
        }
        const previous: number = this.selectedKey ? this.keys.indexOf(this.selectedKey) : -1;
        const next: number = key ? this.keys.indexOf(key) : -1;
        this.selectedKey = key;
        if (previous !== -1) {
            this.timeline.items[previous as number].dotCss = '';
        }
        if (next !== -1) {
            this.timeline.items[next as number].dotCss = cls.CLS_VH_DOT_SELECTED;
        }
        this.timeline.dataBind();
        this.placeContent();
        this.layout();
    }

    /**
     * Releases the Timeline.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.timeline.destroy();
        detach(this.element);
    }

    /**
     * Keeps the Timeline in its "content only" layout: the dot rail on one side and the entry using the rest of
     * the width. The EJ2 Timeline counts `content` as opposite content too, so it never sets `e-content-only`
     * itself and keeps an empty half-width column before every dot. Re-applied after every render.
     *
     * Also hides the Timeline's own semantics (navigation landmark, ordered list): the entries are rows of the
     * panel's grid, and any role between them breaks that relation.
     *
     * @returns {void}
     */
    private layout(): void {
        this.element.classList.add('e-content-only');
        this.element.removeAttribute('aria-label');
        this.element.setAttribute('role', 'presentation');
        const structure: NodeListOf<HTMLElement> = this.element.querySelectorAll(LIST_SELECTOR + ', ' + ROW_SELECTOR);
        for (let i: number = 0; i < structure.length; i++) {
            structure[i as number].setAttribute('role', 'presentation');
        }
    }

    /**
     * Moves each group's element into the content of its row. The Timeline rebuilds its rows on `dataBind()`,
     * so this runs after every render. An element already in place is not moved, which keeps focus inside it.
     *
     * @returns {void}
     */
    private placeContent(): void {
        const rows: NodeListOf<HTMLElement> = this.element.querySelectorAll(ROW_SELECTOR);
        for (let i: number = 0; i < this.keys.length; i++) {
            const content: HTMLElement = rows[i as number].querySelector(CONTENT_SELECTOR);
            const element: HTMLElement = this.host.elementOf(this.keys[i as number]);
            if (element.parentNode !== content) {
                content.appendChild(element);
            }
        }
    }

    /**
     * Builds the Timeline item of a group. Its content is placed by `placeContent()`, not by the Timeline.
     *
     * @param {string} key - Group key.
     * @returns {TimelineItemModel} The item.
     */
    private itemOf(key: string): TimelineItemModel {
        return {
            content: '',
            dotCss: key === this.selectedKey ? cls.CLS_VH_DOT_SELECTED : '',
            cssClass: 'e-vh-item'
        };
    }
}
