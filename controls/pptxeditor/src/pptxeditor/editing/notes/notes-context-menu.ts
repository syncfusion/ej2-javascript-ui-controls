/**
 * Context menu of the notes pane: the text commands (Cut, Copy, Paste, Font, Paragraph) on the notes selection.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 */

import { ContextMenu, MenuEventArgs, MenuItemModel } from '@syncfusion/ej2-navigations';
import { CONTEXT_IDS, contextMenuItems } from '../../main-slide/context-menu-items';

/**
 * What the notes context menu needs from the notes editor and the editor around it.
 *
 * @private
 */
export interface NotesContextMenuHost {
    /** Whether the caret or a selection is active in the notes. */
    isActive(): boolean;
    /** Whether text is selected (Cut and Copy apply). */
    hasSelectedText(): boolean;
    /** Whether Copy applies (text is selected and `enableCopy` allows it). */
    canCopy?(): boolean;
    /** Cuts or copies the selected notes text. */
    copy(cut: boolean): void;
    /** Pastes the system clipboard text at the caret. */
    paste(): void;
    /** Opens the Font dialog. */
    openFont(): void;
    /** Opens the Paragraph dialog. */
    openParagraph(): void;
    /** Language of the menu text. */
    locale?: string;
    /** Whether the editor is right-to-left. */
    rtl?: boolean;
}

/**
 * Context menu on the notes pane (desktop pointers only, like the slide menu).
 *
 * @private
 */
export class NotesContextMenu {
    private menu: ContextMenu | null = null;
    private list: HTMLElement | null = null;
    private readonly host: NotesContextMenuHost;

    /**
     * Creates the menu on a notes pane.
     *
     * @param {HTMLElement} pane - Notes pane root
     * @param {NotesContextMenuHost} host - Notes services
     */
    public constructor(pane: HTMLElement, host: NotesContextMenuHost) {
        this.host = host;
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) {
            return;
        }
        if (!pane.id) {
            pane.id = 'ej2-pptx-notes-pane-' + String(Math.floor(Math.random() * 1e9));
        }
        const list: HTMLUListElement = document.createElement('ul');
        list.className = 'ej2-pptx-notes-pane__context-menu';
        pane.appendChild(list);
        this.list = list;
        try {
            this.menu = new ContextMenu({
                target: '#' + pane.id,
                items: contextMenuItems('text', host.locale),
                enableRtl: !!host.rtl,
                beforeOpen: (args: { cancel: boolean }): void => {
                    if (!this.host.isActive()) {
                        args.cancel = true;
                        return;
                    }
                    if (this.menu) {
                        const selected: boolean = this.host.hasSelectedText();
                        this.menu.enableItems([CONTEXT_IDS.cut], selected, true);
                        this.menu.enableItems([CONTEXT_IDS.copy], this.host.canCopy ? this.host.canCopy() : selected, true);
                    }
                },
                select: (args: MenuEventArgs): void => this.onSelect(args)
            }, list);
        } catch {
            this.menu = null;
        }
    }

    /**
     * Removes the menu.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.menu) {
            this.menu.destroy();
            this.menu = null;
        }
        if (this.list && this.list.parentNode) {
            this.list.parentNode.removeChild(this.list);
        }
        this.list = null;
    }

    private onSelect(args: MenuEventArgs): void {
        const item: MenuItemModel | undefined = args.item;
        const id: string | undefined = item ? item.id : undefined;
        if (id === CONTEXT_IDS.cut) {
            this.host.copy(true);
        } else if (id === CONTEXT_IDS.copy) {
            this.host.copy(false);
        } else if (id === CONTEXT_IDS.paste) {
            this.host.paste();
        } else if (id === CONTEXT_IDS.font) {
            this.host.openFont();
        } else if (id === CONTEXT_IDS.paragraph) {
            this.host.openParagraph();
        }
    }
}
