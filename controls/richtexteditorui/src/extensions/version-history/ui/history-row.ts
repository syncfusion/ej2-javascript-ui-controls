/**
 * One entry of the History panel.
 *
 * The row owns its element and is reused until the version leaves the list.
 * `update` patches only the text nodes and attributes that changed; no markup
 * is rebuilt. Inline rename keeps the typed text across updates.
 */
import { L10n, createElement, detach } from '@syncfusion/ej2-base';
import { DropDownButton, ItemModel, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { VersionView } from '../interface';
import * as cls from '../classes';

/**
 * Row state that is not part of the version.
 *
 * @hidden
 */
export interface HistoryRowState {
    /** The row is the selected version. */
    selected: boolean;
    /** The version's content has not reached the storage yet, so collaborators cannot open it. */
    pending: boolean;
}

/**
 * Callbacks and context the panel gives every row.
 *
 * @hidden
 */
export interface HistoryRowHost {
    /** Localized strings. */
    l10n: L10n;
    /** Editor locale for dates. */
    locale: string;
    /** Right-to-left layout. */
    enableRtl: boolean;
    /** Editor element that the row menu must stay within. */
    editorElement?: HTMLElement;
    /** Default title of an unnamed version. */
    titleOf(view: VersionView): string;
    /** Selects the version (opens the version view). */
    onSelect(id: string): void;
    /** Saves a new name. Resolves `false` when the rename failed. */
    onRename(id: string, name: string): Promise<boolean>;
    /** Restores the version. */
    onRestore(id: string): void;
    /** Whether the version may be deleted. */
    canDelete(view: VersionView): boolean;
    /** Asks to delete the version. */
    onDelete(id: string): void;
}

/** Menu item ids. */
const MENU_RENAME: string = 'vh-rename';
const MENU_RESTORE: string = 'vh-restore';
const MENU_DELETE: string = 'vh-delete';

/**
 * Formats a version time as `November 12 · 1:47 PM` in the editor locale.
 *
 * @param {number} time - Milliseconds since the Unix epoch.
 * @param {string} locale - Locale.
 * @returns {string} Formatted time.
 * @hidden
 */
export function formatVersionTime(time: number, locale: string): string {
    const date: Date = new Date(time);
    let day: string;
    let clock: string;
    try {
        day = new Intl.DateTimeFormat(locale || undefined, { month: 'long', day: 'numeric' }).format(date);
        clock = new Intl.DateTimeFormat(locale || undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
    } catch (e) {
        day = date.toDateString();
        clock = date.toTimeString().slice(0, 5);
    }
    return day + ' · ' + clock;
}

/**
 * Whether a version was saved automatically (`auto` or `safety`).
 *
 * @param {VersionView} view - Version.
 * @returns {boolean} `true` for an automatic version.
 *
 * @hidden
 */
export function isAutoVersion(view: VersionView): boolean {
    return view.source === 'auto' || view.source === 'safety';
}

/**
 * @hidden
 */
export class HistoryRow {
    /** Row element. */
    public readonly element: HTMLElement;
    /** Version id. */
    public readonly id: string;
    private host: HistoryRowHost;
    private view: VersionView;
    private titleLine: HTMLElement;
    private title: HTMLElement;
    private badge: HTMLElement | null = null;
    private pendingBadge: HTMLElement | null = null;
    private canDelete: boolean = false;
    private date: HTMLElement;
    private author: HTMLElement;
    private avatar: HTMLElement;
    private authorName: HTMLElement;
    private menuHost: HTMLElement;
    private menu: DropDownButton | null = null;
    private renameBox: HTMLElement | null = null;
    private renameInput: HTMLInputElement | null = null;
    private disposed: boolean = false;

    /**
     * @param {VersionView} view - Version.
     * @param {HistoryRowState} state - Row state.
     * @param {HistoryRowHost} host - Panel callbacks.
     */
    constructor(view: VersionView, state: HistoryRowState, host: HistoryRowHost) {
        this.host = host;
        this.id = view.id;
        this.view = view;
        this.element = createElement('div', {
            className: cls.CLS_VH_ROW,
            id: 'vh-row-' + view.id,
            attrs: { role: 'row', tabindex: '-1', 'data-vh-id': view.id }
        });
        const body: HTMLElement = createElement('div', { className: 'e-vh-row-body', attrs: { role: 'gridcell' } });
        this.titleLine = createElement('div', { className: cls.CLS_VH_TITLE_LINE });
        this.title = createElement('div', { className: cls.CLS_VH_TITLE });
        this.titleLine.appendChild(this.title);
        this.date = createElement('div', { className: cls.CLS_VH_DATE });
        this.author = createElement('div', { className: cls.CLS_VH_AUTHOR });
        this.avatar = createElement('span', { className: cls.CLS_VH_AVATAR, attrs: { 'aria-hidden': 'true' } });
        this.authorName = createElement('span', { className: 'e-vh-author-name' });
        this.author.appendChild(this.avatar);
        this.author.appendChild(this.authorName);
        body.appendChild(this.titleLine);
        body.appendChild(this.date);
        body.appendChild(this.author);
        this.menuHost = createElement('div', { className: 'e-vh-row-actions', attrs: { role: 'gridcell' } });
        this.element.appendChild(body);
        this.element.appendChild(this.menuHost);
        this.element.addEventListener('click', this.onClick);
        this.element.addEventListener('keydown', this.onKeyDown);
        this.paint(view, state, true);
    }

    /**
     * Current version shown by the row.
     *
     * @returns {VersionView} Version.
     */
    public getView(): VersionView {
        return this.view;
    }

    /**
     * Whether the row is in inline rename.
     *
     * @returns {boolean} `true` while renaming.
     */
    public isRenaming(): boolean {
        return !!this.renameBox;
    }

    /**
     * Patches the row. Only changed text and attributes are written.
     *
     * @param {VersionView} view - Version.
     * @param {HistoryRowState} state - Row state.
     * @returns {void}
     */
    public update(view: VersionView, state: HistoryRowState): void {
        this.paint(view, state, false);
    }

    /**
     * Starts inline rename: the title becomes a text box with Cancel and Save.
     *
     * @returns {void}
     */
    public startRename(): void {
        if (this.renameBox || !this.view.canRename || this.disposed) {
            return;
        }
        const l10n: L10n = this.host.l10n;
        this.element.classList.add(cls.CLS_VH_RENAMING);
        this.renameBox = createElement('div', { className: cls.CLS_VH_RENAME });
        this.renameInput = createElement('input', {
            className: 'e-input',
            attrs: { type: 'text', 'aria-label': l10n.getConstant('versionNamePlaceholder'), placeholder: l10n.getConstant('versionNamePlaceholder') }
        }) as HTMLInputElement;
        this.renameInput.value = this.view.name;
        this.renameInput.addEventListener('keydown', this.onRenameKey);
        const buttons: HTMLElement = createElement('div', { className: 'e-vh-rename-buttons' });
        const cancel: HTMLElement = createElement('button', {
            className: 'e-btn e-flat e-small e-vh-rename-cancel',
            attrs: { type: 'button', 'aria-label': l10n.getConstant('versionCancel'), title: l10n.getConstant('versionCancel') }
        });
        cancel.appendChild(createElement('span', { className: 'e-icons e-close' }));
        const save: HTMLElement = createElement('button', {
            className: 'e-btn e-flat e-small e-primary e-vh-rename-save',
            attrs: { type: 'button', 'aria-label': l10n.getConstant('versionSave'), title: l10n.getConstant('versionSave') }
        });
        save.appendChild(createElement('span', { className: 'e-icons e-check' }));
        cancel.addEventListener('click', this.onRenameCancel);
        save.addEventListener('click', this.onRenameSave);
        buttons.appendChild(cancel);
        buttons.appendChild(save);
        this.renameBox.appendChild(this.renameInput);
        this.renameBox.appendChild(buttons);
        this.titleLine.style.display = 'none';
        this.titleLine.parentElement.insertBefore(this.renameBox, this.titleLine);
        this.renameInput.focus();
        this.renameInput.select();
    }

    /**
     * Ends inline rename without saving.
     *
     * @returns {void}
     */
    public cancelRename(): void {
        if (!this.renameBox) {
            return;
        }
        detach(this.renameBox);
        this.renameBox = null;
        this.renameInput = null;
        this.titleLine.style.display = '';
        this.element.classList.remove(cls.CLS_VH_RENAMING);
        this.paint(this.view, this.currentState(), true);
    }

    /**
     * Saves the typed name. A failed rename keeps the old name.
     *
     * @returns {Promise<void>} Settles when the rename ends.
     */
    public commitRename(): Promise<void> {
        if (!this.renameInput) {
            return Promise.resolve();
        }
        const name: string = this.renameInput.value.trim();
        const old: string = this.view.name;
        this.cancelRename();
        this.element.focus();
        if (name === old) {
            return Promise.resolve();
        }
        this.setTitle(name || this.host.titleOf(this.view));
        return this.host.onRename(this.id, name).then((ok: boolean): void => {
            if (!ok && !this.disposed) {
                this.setTitle(this.host.titleOf(this.view));
            }
        });
    }

    /**
     * Opens the row menu.
     *
     * @returns {void}
     */
    public openMenu(): void {
        this.ensureMenu();
        this.menu.toggle();
    }

    /**
     * Releases the row.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        this.element.removeEventListener('click', this.onClick);
        this.element.removeEventListener('keydown', this.onKeyDown);
        this.menu.destroy();
        this.menu = null;
        detach(this.element);
    }

    private paint(view: VersionView, state: HistoryRowState, force: boolean): void {
        const previous: VersionView = this.view;
        this.view = view;
        const title: string = view.name || this.host.titleOf(view);
        if (!this.renameBox && (force || title !== this.title.textContent)) {
            this.setTitle(title);
        }
        const date: string = formatVersionTime(view.createdAt, this.host.locale);
        if (force || this.date.textContent !== date) {
            this.date.textContent = date;
        }
        const auto: boolean = isAutoVersion(view);
        this.setBadge(auto);
        const name: string = view.createdBy ? view.createdBy.name : '';
        if (force || this.authorName.textContent !== name) {
            this.authorName.textContent = name;
            this.author.style.display = name ? '' : 'none';
            this.avatar.textContent = initials(name);
        }
        const color: string = view.createdBy ? view.createdBy.color : '';
        if (force || !previous.createdBy || previous.createdBy.color !== color) {
            this.avatar.style.backgroundColor = color;
        }
        this.toggleClass(cls.CLS_VH_SELECTED, state.selected);
        this.toggleClass(cls.CLS_VH_PENDING, state.pending);
        this.setPendingBadge(state.pending);
        this.toggleClass(cls.CLS_VH_PINNED, view.pinned);
        this.setAttr('aria-selected', String(state.selected));
        this.setAttr('aria-label', title + (auto ? ', ' + this.host.l10n.getConstant('versionAutoBadge') : '') +
            (state.pending ? ', ' + this.host.l10n.getConstant('versionPendingBadge') : '') + ', ' + date +
            (name ? ', ' + this.host.l10n.getConstant('versionSavedBy').replace('{0}', name) : ''));
        const canDelete: boolean = this.host.canDelete(view);
        const deleteChanged: boolean = canDelete !== this.canDelete;
        this.canDelete = canDelete;
        if (this.menu && (previous.canRename !== view.canRename || previous.canRestore !== view.canRestore || deleteChanged)) {
            this.menu.items = this.menuItems();
            this.menu.dataBind();
        }
        if (!this.menu) {
            this.ensureMenu();
        }
    }

    private currentState(): HistoryRowState {
        return {
            selected: this.element.classList.contains(cls.CLS_VH_SELECTED),
            pending: this.element.classList.contains(cls.CLS_VH_PENDING)
        };
    }

    /**
     * Shows the "Auto" badge after the title of an automatic version.
     *
     * @param {boolean} show - Whether the badge is shown.
     * @returns {void}
     */
    private setBadge(show: boolean): void {
        if (show && !this.badge) {
            const l10n: L10n = this.host.l10n;
            this.badge = createElement('span', {
                className: 'e-badge e-badge-info ' + cls.CLS_VH_AUTO_BADGE,
                attrs: { 'aria-hidden': 'true', title: l10n.getConstant('versionAutoBadgeTooltip') }
            });
            this.badge.textContent = l10n.getConstant('versionAutoBadge');
            this.titleLine.appendChild(this.badge);
        } else if (!show && this.badge) {
            detach(this.badge);
            this.badge = null;
        }
    }

    /**
     * Shows the "Syncing" badge while the version's content has not reached the storage.
     *
     * @param {boolean} show - Whether the badge is shown.
     * @returns {void}
     */
    private setPendingBadge(show: boolean): void {
        if (show && !this.pendingBadge) {
            const l10n: L10n = this.host.l10n;
            this.pendingBadge = createElement('span', {
                className: 'e-badge e-badge-warning ' + cls.CLS_VH_PENDING_BADGE,
                attrs: { 'aria-hidden': 'true', title: l10n.getConstant('versionPendingTooltip') }
            });
            this.pendingBadge.textContent = l10n.getConstant('versionPendingBadge');
            this.titleLine.appendChild(this.pendingBadge);
        } else if (!show && this.pendingBadge) {
            detach(this.pendingBadge);
            this.pendingBadge = null;
        }
    }

    private setTitle(text: string): void {
        this.title.textContent = text;
    }

    private toggleClass(name: string, on: boolean): void {
        if (this.element.classList.contains(name) !== on) {
            this.element.classList.toggle(name, on);
        }
    }

    private setAttr(name: string, value: string): void {
        if (this.element.getAttribute(name) !== value) {
            this.element.setAttribute(name, value);
        }
    }

    private ensureMenu(): void {
        if (this.menu) {
            return;
        }
        const l10n: L10n = this.host.l10n;
        const button: HTMLElement = createElement('button', {
            className: cls.CLS_VH_MENU,
            attrs: { type: 'button', tabindex: '-1', 'aria-label': l10n.getConstant('versionMoreOptions') }
        });
        this.menuHost.appendChild(button);
        button.addEventListener('click', (e: MouseEvent): void => e.stopPropagation());
        this.menu = new DropDownButton({
            iconCss: 'e-icons e-more-horizontal-1',
            cssClass: 'e-caret-hide e-flat ' + cls.CLS_VH_MENU + ' e-rte-ui-dropdown-popup e-rte-ui-elements',
            enableRtl: this.host.enableRtl,
            items: this.menuItems(),
            select: (args: MenuEventArgs): void => {
                if (args.item.id === MENU_RENAME) {
                    this.startRename();
                } else if (args.item.id === MENU_DELETE) {
                    this.host.onDelete(this.id);
                } else {
                    this.host.onRestore(this.id);
                }
            }
        });
        this.menu.appendTo(button);
        if (this.host.editorElement) {
            this.menu.dropDown.viewPortElement = this.host.editorElement;
        }
    }

    private menuItems(): ItemModel[] {
        const l10n: L10n = this.host.l10n;
        return [
            { id: MENU_RESTORE, text: l10n.getConstant('versionRestoreThis'), iconCss: 'e-icons e-redo', disabled: !this.view.canRestore },
            { id: MENU_RENAME, text: l10n.getConstant('versionRename'), iconCss: 'e-icons e-edit', disabled: !this.view.canRename },
            { separator: true },
            { id: MENU_DELETE, text: l10n.getConstant('versionDelete'), iconCss: 'e-icons e-trash', disabled: !this.canDelete }
        ];
    }

    /**
     * Selects the version.
     *
     * @param {MouseEvent} e - Event.
     * @returns {void}
     */
    private readonly onClick: (e: MouseEvent) => void = (e: MouseEvent): void => {
        const target: HTMLElement = e.target as HTMLElement;
        if (this.renameBox || (target && target.closest && target.closest('.e-vh-row-actions'))) {
            return;
        }
        this.host.onSelect(this.id);
    };

    /**
     * Handles keyboard navigation.
     *
     * @param {KeyboardEvent} e - Event.
     * @returns {void}
     */
    private readonly onKeyDown: (e: KeyboardEvent) => void = (e: KeyboardEvent): void => {
        if (this.renameBox || e.target !== this.element) {
            return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.host.onSelect(this.id);
        } else if (e.key === 'F2') {
            e.preventDefault();
            this.startRename();
        } else if (e.key === 'Delete') {
            e.preventDefault();
            if (this.canDelete) {
                this.host.onDelete(this.id);
            }
        } else if (e.key === 'F10' && e.shiftKey) {
            e.preventDefault();
            this.openMenu();
        }
    };

    /**
     * Saves on Enter and cancels on Escape.
     *
     * @param {KeyboardEvent} e - Event.
     * @returns {void}
     */
    private readonly onRenameKey: (e: KeyboardEvent) => void = (e: KeyboardEvent): void => {
        e.stopPropagation();
        if (e.key === 'Enter') {
            e.preventDefault();
            this.commitRename();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            this.cancelRename();
            this.element.focus();
        }
    };

    /**
     * Cancels inline rename.
     *
     * @returns {void}
     */
    private readonly onRenameCancel: () => void = (): void => {
        this.cancelRename();
        this.element.focus();
    };

    /**
     * Saves inline rename.
     *
     * @returns {void}
     */
    private readonly onRenameSave: () => void = (): void => {
        this.commitRename();
    };
}

/**
 * @param {string} name - Display name.
 * @returns {string} Up to two initials.
 */
function initials(name: string): string {
    const parts: string[] = (name || '').trim().split(/\s+/).filter((part: string): boolean => part.length > 0);
    return parts.slice(0, 2).map((part: string): string => part.charAt(0).toUpperCase()).join('');
}
