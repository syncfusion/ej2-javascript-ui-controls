/**
 * Overflow menu: the collaborators that do not fit in the avatar group, one item each
 * (avatar and full name). It is a Syncfusion ContextMenu, so the surface, shadow, item
 * states, keyboard navigation, outside click and Escape closing all come from the control.
 */

import { createElement, getUniqueID } from '@syncfusion/ej2-base';
import { BeforeOpenCloseMenuEventArgs, ContextMenu, MenuItemModel } from '@syncfusion/ej2-navigations';
import { Collaborator } from './collaborators';
import { createCollaboratorAvatar } from './collaborator-avatar';
import * as cls from './classes';

/**
 * Values the menu needs from the editor.
 *
 * @hidden
 */
export interface CollaboratorsMenuHost {
    /** Whether the editor is right to left. */
    enableRtl: boolean;
    /** Name shown for a collaborator without one. */
    unnamedLabel: string;
    /** Accessible name of the menu. */
    label: string;
    /** Called after the menu closed itself (outside click, Escape or an item click). */
    onClose(): void;
}

/**
 * Context menu that lists the hidden collaborators.
 *
 * @hidden
 */
export class CollaboratorsMenu {
    private host: CollaboratorsMenuHost;
    private menu: ContextMenu;
    private rows: { [id: string]: HTMLElement } = {};
    private opened: boolean = false;
    private button: HTMLElement;

    constructor(host: CollaboratorsMenuHost) {
        this.host = host;
    }

    /**
     * Whether the menu is open.
     *
     * @returns {boolean} `true` when open.
     * @hidden
     */
    public isOpen(): boolean {
        return this.opened;
    }

    /**
     * Shows the given collaborators, opening the menu below the button it belongs to.
     *
     * @param {Collaborator[]} collaborators - Hidden collaborators.
     * @param {HTMLElement} button - The `+N` button; the menu opens below it.
     * @returns {void}
     * @hidden
     */
    public open(collaborators: Collaborator[], button: HTMLElement): void {
        this.render(collaborators);
        this.button = button;
        this.opened = true;
        // The final place needs the width of the list, so it is set in `beforeOpen` (see `place`).
        const box: DOMRect = button.getBoundingClientRect() as DOMRect;
        this.menu.open(box.bottom + window.pageYOffset, box.left + window.pageXOffset, button);
    }

    /**
     * Replaces the items while the menu is open.
     *
     * @param {Collaborator[]} collaborators - Hidden collaborators.
     * @param {HTMLElement} button - The `+N` button, which the bar draws again on every change.
     * @returns {void}
     * @hidden
     */
    public update(collaborators: Collaborator[], button: HTMLElement): void {
        this.open(collaborators, button);
    }

    /**
     * Closes the menu.
     *
     * @returns {void}
     * @hidden
     */
    public close(): void {
        if (this.menu && this.opened) {
            this.menu.close();
        }
    }

    /**
     * Destroys the menu and removes its elements.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.destroyMenu();
        this.opened = false;
        this.button = null;
    }

    /**
     * Builds the ContextMenu for the given collaborators. Each item is one collaborator; its row (avatar and
     * name) is built here and moved into the item once the menu has rendered it.
     *
     * @param {Collaborator[]} collaborators - Hidden collaborators.
     * @returns {void}
     */
    private render(collaborators: Collaborator[]): void {
        this.destroyMenu();
        const items: MenuItemModel[] = [];
        for (let i: number = 0; i < collaborators.length; i++) {
            const id: string = getUniqueID('e-rte-collab-item');
            const text: string = collaborators[parseInt(i.toString(), 10)].name || this.host.unnamedLabel;
            this.rows[id as string] = this.createRow(collaborators[parseInt(i.toString(), 10)], text);
            items.push({ id: id, text: text });
        }
        const list: HTMLElement = createElement('ul', { attrs: { 'aria-label': this.host.label } });
        document.body.appendChild(list);
        this.menu = new ContextMenu({
            items: items,
            cssClass: cls.CLS_COLLAB_MENU,
            enableRtl: this.host.enableRtl,
            itemTemplate: (): HTMLElement[] => [],
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => this.place(args),
            beforeClose: (args: BeforeOpenCloseMenuEventArgs): void => {
                // The control closes on any press or click outside the list, which includes the press and the
                // click on the `+N` button that open the menu. The button itself toggles the menu.
                const target: Node = args.event && args.event.target as Node;
                if (target && this.button && this.button.contains(target)) {
                    args.cancel = true;
                }
            },
            onClose: (): void => {
                if (this.opened) {
                    this.opened = false;
                    this.host.onClose();
                }
            }
        });
        this.menu.appendTo(list);
        this.placeRows(items);
    }

    /**
     * Moves each row into the menu item with the same id. The item template is empty, so this runs after the
     * menu has rendered its items; a framework wrapper does not render the element a function template returns.
     *
     * @param {MenuItemModel[]} items - Items the menu was built with.
     * @returns {void}
     */
    private placeRows(items: MenuItemModel[]): void {
        for (let i: number = 0; i < items.length; i++) {
            const item: HTMLElement = this.menu.element.querySelector('li[id="' + items[parseInt(i.toString(), 10)].id + '"]');
            item.appendChild(this.rows[items[parseInt(i.toString(), 10)].id as string]);
        }
    }

    /**
     * Places the list below the button: its start edge lines up with the button's start edge, or its end edge
     * with the button's end edge when the list would not fit in the window that way (the default when right to
     * left). It stays inside the window, so the control does not move it away from the button.
     *
     * @param {BeforeOpenCloseMenuEventArgs} args - Arguments of `beforeOpen`; `left` is set here.
     * @returns {void}
     */
    private place(args: BeforeOpenCloseMenuEventArgs): void {
        const list: HTMLElement = this.menu.element;
        const box: DOMRect = this.button.getBoundingClientRect() as DOMRect;
        // The list is hidden until it opens; show it without painting to read its width.
        const display: string = list.style.display;
        const visibility: string = list.style.visibility;
        list.style.visibility = 'hidden';
        list.style.display = 'block';
        const width: number = list.offsetWidth;
        list.style.display = display;
        list.style.visibility = visibility;
        const viewport: number = document.documentElement.clientWidth;
        const start: number = box.left;
        const end: number = box.right - width;
        let left: number = this.host.enableRtl ? end : start;
        if (left + width > viewport) {
            left = end;
        }
        if (left < 0) {
            left = Math.max(0, Math.min(start, viewport - width));
        }
        args.left = left + window.pageXOffset;
    }

    /**
     * Builds the row of one collaborator: the avatar and the name.
     *
     * @param {Collaborator} collaborator - The collaborator.
     * @param {string} text - Name shown for the collaborator.
     * @returns {HTMLElement} The row element.
     */
    private createRow(collaborator: Collaborator, text: string): HTMLElement {
        const row: HTMLElement = createElement('div', { className: cls.CLS_COLLAB_MENU_ROW });
        row.appendChild(createCollaboratorAvatar(collaborator, text));
        const name: HTMLElement = createElement('span', { className: cls.CLS_COLLAB_MENU_NAME });
        name.textContent = text;
        row.appendChild(name);
        return row;
    }

    private destroyMenu(): void {
        if (this.menu) {
            const list: HTMLElement = this.menu.element;
            this.menu.destroy();
            list.parentNode.removeChild(list);
            this.menu = null;
        }
        this.rows = {};
    }
}
