/**
 * Shell and ThreadList views (docs/ai-assistview/03-views.md §1, §6): Shell.Root, Sidebar (EJ2 Sidebar),
 * Header (conversation title with Pin / Rename / Archive / Delete), TemporaryToggle, ExportMenu, UserMenu,
 * ThreadList.*, ThreadListItem.*.
 */
import { ClickEventArgs, ItemModel, Sidebar, Toolbar } from '@syncfusion/ej2-navigations';
import { ToolbarItemModel } from '../../interactive-chat-base/interactive-chat-base-model';
import { ToolbarItemClickedEventArgs } from '../../interactive-chat-base/interactive-chat-base';
import { HeaderToolbarSettings, ViewOptions } from './context';
import { Context } from './context';
import { Menu, MenuItem } from './menu';
import { h, icon, iconButton, assistantMark, userMark, clear, setChildren, observeResize, ResizeObserverLike, FocusScope } from '../dom/util';
import { ICON_CLASSES } from '../core/icons';
import { uid } from '../core/format';
import { RuntimeState, ThreadState, ThreadSummary, Connector } from '../core/types';
import { groupThreads, GroupKey } from '../core/thread';
import { exportAgentThread, exportAgentFileName, canExportAgentThread } from '../core/export';

export interface ShellNavItem {
    id: string;
    label: string;
    icon: string;
}

/**
 * Opens the export menu (copy or download the open conversation as Markdown or JSON). Used by the header of the Full
 * and Embedded layouts and by the Modal header.
 *
 * @param {Context} ctx - Context.
 * @param {Menu} menu - Shared menu.
 * @param {HTMLElement} anchor - Export button.
 * @returns {void}
 */
export function openExportMenu(ctx: Context, menu: Menu, anchor: HTMLElement): void {
    const t: Context['t'] = ctx.t;
    menu.open(anchor, {
        align: 'end', rtl: ctx.rtl(), minWidth: 260,
        label: t('export.title'),
        items: [
            { section: t('export.title') },
            { id: 'md', label: t('export.markdown'), description: t('export.markdownDescription'), icon: 'copy' },
            { id: 'json', label: t('export.json'), description: t('export.jsonDescription'), icon: 'code' },
            { separator: true },
            { id: 'md-file', label: t('export.download') + ' .md', icon: 'download' },
            { id: 'json-file', label: t('export.download') + ' .json', icon: 'download' }
        ],
        onSelect: (it: MenuItem): void => runExport(ctx, it.id)
    });
}

/**
 * Copies or downloads the open conversation and emits `exported` (`{ format, download, threadId }`). Shows
 * `export.empty` instead when nothing was sent yet.
 *
 * @param {Context} ctx - Context.
 * @param {string} kind - `md`, `json`, `md-file` or `json-file`.
 * @returns {void}
 */
export function runExport(ctx: Context, kind: string): void {
    const t: Context['t'] = ctx.t;
    const rt: Context['runtime'] = ctx.runtime;
    const th: ThreadState = rt.activeThread();
    if (!canExportAgentThread(th)) {
        ctx.toast(t('export.empty'));
        return;
    }
    const format: 'md' | 'json' = kind.indexOf('json') === 0 ? 'json' : 'md';
    const text: string = exportAgentThread(th, format, { t: t, title: rt.threadTitle(th), assistantName: ctx.view().assistantName });
    const download: boolean = kind.indexOf('-file') > 0;
    if (download) {
        const blob: Blob = new Blob([text], { type: format === 'md' ? 'text/markdown' : 'application/json' });
        const a: HTMLAnchorElement = h('a', null, { href: URL.createObjectURL(blob), download: exportAgentFileName(rt.threadTitle(th), format) });
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout((): void => URL.revokeObjectURL(a.href), 1000);
    } else {
        ctx.copy(text, t(format === 'md' ? 'export.copiedMarkdown' : 'export.copiedJson'));
    }
    rt.emit('exported', { format: format, download: download, threadId: th.id });
}

export class ShellView {
    public readonly element: HTMLElement;
    public readonly main: HTMLElement;
    public readonly content: HTMLElement;
    public sidebar: Sidebar;
    private ctx: Context;
    private menu: Menu;
    private sidebarEl: HTMLElement;
    private header: HTMLElement;
    private listEl: HTMLElement;
    private navEl: HTMLElement;
    private titleBtn: HTMLElement;
    private titleText: HTMLElement;
    private titleInput: HTMLInputElement;
    private tempNotice: HTMLElement;
    private tempBtn: HTMLElement;
    private collapseBtn: HTMLElement;
    private userBtn: HTMLElement;
    private renaming: string = null;
    private lastSig: string = '';
    private desktop: boolean = true;
    private collapsed: boolean = false;
    /** The user's docked state (stored as `Preferences.sidebar`). */
    private preferCollapsed: boolean = false;
    private ro: ResizeObserverLike;
    private toolbarResizeObserver: ResizeObserverLike;
    private nav: ShellNavItem[] = [];
    public activeView: string = 'chat';
    private onNewChat: () => void;
    private archivedOpen: boolean = false;
    /** Header button that opens the sidebar drawer (focus returns there when the drawer closes and no opener remains). */
    private openSidebarBtn: HTMLElement;
    /** Keeps Tab inside the sidebar while it is open as a drawer. */
    private drawerScope: FocusScope;
    /** Focus the drawer's opener when the drawer closes (false when an item of the drawer was chosen). */
    private restoreOnClose: boolean = true;
    /** Prefix of the element ids of the thread list. */
    private idBase: string = 'e-assist-tl-' + uid();
    /** Header toolbar after the title spacer. Holds custom items and the default right actions. */
    private toolbarHost: HTMLElement;
    private toolbar: Toolbar;
    private toolbarOwner: Object;

    constructor(ctx: Context, menu: Menu, nav: ShellNavItem[], onNewChat: () => void, toolbarOwner?: Object) {
        this.ctx = ctx;
        this.toolbarOwner = toolbarOwner;
        this.menu = menu;
        this.nav = nav;
        this.onNewChat = onNewChat;
        const t: Context['t'] = ctx.t;
        const v: ReturnType<Context['view']> = ctx.view();
        this.collapseBtn = iconButton('sidebar', t('app.collapseSidebar'), { 'data-assist-action': 'collapse' }, 'e-assist-sidebar-collapse');
        const closeBtn: HTMLElement = iconButton('close', t('app.closeSidebar'), { 'data-assist-action': 'close-sidebar' }, 'e-assist-sidebar-close');
        this.navEl = h('nav', 'e-assist-sidebar-nav', { 'aria-label': t('nav.label') }, [
            h('button', 'e-assist-sidebar-item', { type: 'button', 'data-assist-action': 'new-chat' },
              [icon('new-chat'), h('span', 'e-assist-hide-collapsed', null, [t('app.newChat')])]),
            h('button', 'e-assist-sidebar-item', { type: 'button', 'data-assist-action': 'search' },
              [icon('search'), h('span', 'e-assist-hide-collapsed', null, [t('app.searchChats')])])
        ]);
        for (const item of nav) {
            this.navEl.appendChild(h('button', 'e-assist-sidebar-item', { type: 'button', 'data-assist-action': 'nav', 'data-view': item.id },
                                     [icon(item.icon), h('span', 'e-assist-hide-collapsed', null, [item.label])]));
        }
        this.listEl = h('div', 'e-assist-thread-list e-assist-hide-collapsed', { role: 'region', 'aria-label': t('threadList.label') });
        this.userBtn = h('button', 'e-assist-sidebar-user', { type: 'button', 'data-assist-action': 'user-menu', 'aria-haspopup': 'menu' }, [
            userMark(v.userIcon, v.userInitials || (v.userName || '?').slice(0, 1).toUpperCase(), 'e-assist-avatar'),
            h('span', 'e-assist-sidebar-user-text e-assist-hide-collapsed', null, [h('b', null, null, [v.userName || '']), h('small', null, null, [v.userSubtitle || ''])])
        ]);
        this.sidebarEl = h('aside', 'e-assist-sidebar', { 'aria-label': t('nav.label') }, [
            h('div', 'e-assist-sidebar-top', null, [
                h('span', 'e-assist-sidebar-brand e-assist-hide-collapsed', null, [assistantMark(v.assistantIcon, 'e-assist-mark'), v.assistantName]),
                h('span', 'e-assist-grow e-assist-hide-collapsed'), this.collapseBtn, closeBtn
            ]),
            this.navEl, this.listEl,
            v.userName ? h('div', 'e-assist-sidebar-foot', null, [this.userBtn]) : null
        ]);
        // Without the conversation list there is nowhere to see pinned or archived chats, so the title is plain text.
        const historyShown: boolean = v.showSidebar && v.layout === 'Full';
        this.titleText = h('span', 'e-assist-header-title-text');
        this.titleBtn = historyShown
            ? h('button', 'e-assist-header-title', { type: 'button', 'data-assist-action': 'title-menu', 'aria-haspopup': 'menu',
                'aria-expanded': 'false' }, [this.titleText, icon('chevron-down', 'sm')])
            : h('span', 'e-assist-header-title', { 'data-static': '' }, [this.titleText]);
        this.titleInput = h('input', 'e-assist-input e-assist-header-title-input', { 'aria-label': t('threadList.rename'), hidden: true });
        this.titleInput.addEventListener('keydown', (e: KeyboardEvent): void => {
            if (e.key === 'Enter' || e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                this.finishTitleRename(e.key === 'Enter');
            }
        });
        this.titleInput.addEventListener('blur', (): void => this.finishTitleRename(true));
        this.tempNotice = h('span', 'e-assist-header-temp e-assist-hide-sm', { hidden: true }, [icon('temporary-chat', 'sm'), t('app.temporaryChatNotice')]);
        this.openSidebarBtn = iconButton('sidebar', t('app.openSidebar'), { 'data-assist-action': 'open-sidebar' }, 'e-assist-only-drawer');
        this.toolbarHost = h('div', 'e-assist-header-toolbar');
        this.header = h('header', 'e-assist-header', null, [
            this.openSidebarBtn,
            this.titleBtn, historyShown ? this.titleInput : null, this.tempNotice,
            this.toolbarHost
        ]);
        // A view tab bar replaces the conversation title. The title stays for a chat-only header.
        if ((v.headerViews || []).length) {
            this.titleBtn.hidden = true;
        }
        this.content = h('div', 'e-assist-content');
        this.main = h('div', 'e-assist-main e-main-content', null, [this.header, this.content]);
        this.element = h('div', 'e-assist-shell', { 'data-sidebar': 'expanded' }, [this.sidebarEl, this.main]);
        this.drawerScope = new FocusScope(this.sidebarEl, (): HTMLElement[] => [this.main]);
        if (!historyShown) {
            this.sidebarEl.hidden = true;
            this.element.setAttribute('data-sidebar', 'none');
        }
        if (!v.showHeader) {
            this.header.hidden = true;
        }
        this.element.addEventListener('click', (e: Event): void => this.onClick(e));
        this.listEl.addEventListener('keydown', (e: KeyboardEvent): void => this.onRenameKey(e));
        this.listEl.addEventListener('dragstart', (e: DragEvent): void => {
            // The row itself is the drag source; a rename field or the options button never starts a drag.
            const row: HTMLElement = (e.target as HTMLElement).closest('.e-assist-thread-list-item') as HTMLElement;
            const from: HTMLElement = e.target as HTMLElement;
            if (row && e.dataTransfer && !(from && from.closest && from.closest('input, [data-assist-action="thread-menu"]'))) {
                this.menu.close(false);
                e.dataTransfer.setData('text/plain', row.getAttribute('data-id'));
                e.dataTransfer.effectAllowed = 'copy';
                const title: string = (row.querySelector('.e-assist-thread-list-title') || row).textContent || '';
                const preview: HTMLElement = h('div', 'e-assist-split-preview', null, [
                    h('span', 'e-assist-split-preview-title', null, [title.trim()]),
                    h('span', 'e-assist-split-preview-pill', null, [t('threadList.splitView')])
                ]);
                preview.style.cssText = 'position:fixed;left:-1000px;top:0;padding:8px;';
                document.body.appendChild(preview);
                if (e.dataTransfer.setDragImage) {
                    e.dataTransfer.setDragImage(preview, 0, 0);
                }
                const dropRoot: HTMLElement = this.element;
                const removePreview: () => void = (): void => {
                    if (preview.parentElement) {
                        preview.parentElement.removeChild(preview);
                    }
                    dropRoot.removeEventListener('drop', removePreview);
                    dropRoot.removeEventListener('dragend', removePreview);
                };
                dropRoot.addEventListener('drop', removePreview);
                dropRoot.addEventListener('dragend', removePreview);
            }
        });
        this.listEl.addEventListener('dragend', (): void => {
            this.menu.close(false);
        });
        this.listEl.addEventListener('drop', (): void => {
            this.menu.close(false);
        });
        this.listEl.addEventListener('focusout', (e: FocusEvent): void => {
            const inp: HTMLInputElement = e.target as HTMLInputElement;
            if (inp && inp.classList && inp.classList.contains('e-assist-thread-list-rename')) {
                this.finishRename(inp, true);
            }
        });
    }

    /**
     * Creates the EJ2 Sidebar after the shell is in the DOM.
     *
     * @returns {void}
     */
    public mount(): void {
        this.setToolbarSettings(this.ctx.view().toolbarSettings);
        if (this.sidebarEl.hidden) {
            return;
        }
        this.desktop = this.isWide();
        this.preferCollapsed = this.ctx.runtime.preferences().sidebar === 'collapsed';
        this.sidebar = new Sidebar({
            width: '264px', dockSize: '60px', enableDock: this.desktop, type: this.desktop ? 'Push' : 'Over', target: this.element,
            isOpen: this.desktop && !this.preferCollapsed, showBackdrop: !this.desktop, closeOnDocumentClick: !this.desktop,
            enableGestures: false,
            position: this.ctx.rtl() ? 'Right' : 'Left', animate: !this.desktop, enableRtl: this.ctx.rtl(), zIndex: this.desktop ? 3 : 45,
            close: (): void => {
                this.drawerClosed();
                this.syncLater();
            },
            open: (): void => this.syncLater(), change: (): void => this.syncLater()
        });
        this.sidebar.appendTo(this.sidebarEl);
        this.sidebarEl.classList.add('e-assist-sidebar');
        // The sidebar docks when the control itself is wide, not the browser window: a narrow column or a phone-size
        // preview gets the drawer even on a large screen.
        this.ro = observeResize((): void => this.onResize());
        if (this.ro) {
            this.ro.observe(this.element);
        }
        this.syncState();
    }

    /**
     * Wide enough for a docked sidebar beside the conversation.
     *
     * @returns {boolean} True when the control is at least `DOCK_WIDTH` wide.
     */
    private isWide(): boolean {
        const width: number = this.element.getBoundingClientRect().width || window.innerWidth;
        return width >= ShellView.DOCK_WIDTH;
    }

    private onResize(): void {
        const desktop: boolean = this.isWide();
        if (desktop === this.desktop || !this.sidebar) {
            return;
        }
        this.desktop = desktop;
        this.drawerScope.release(false);
        this.sidebar.setProperties({
            type: desktop ? 'Push' : 'Over', enableDock: desktop, showBackdrop: !desktop, closeOnDocumentClick: !desktop, zIndex: desktop ? 3 : 45,
            animate: !desktop
        });
        if (desktop) {
            // Docked again: the collapsed or expanded state the user chose last.
            if (this.preferCollapsed) {
                this.sidebar.hide();
            } else {
                this.sidebar.show();
            }
            this.collapsed = this.preferCollapsed;
        } else {
            this.sidebar.hide();
        }
        this.syncState();
    }

    private syncLater(): void {
        setTimeout((): void => this.syncState(), 0);
    }

    private syncState(): void {
        if (!this.sidebar) {
            return;
        }
        const t: Context['t'] = this.ctx.t;
        const open: boolean = this.sidebar.isOpen;
        const state: string = this.desktop ? (open ? 'expanded' : 'collapsed') : (open ? 'drawer' : 'closed');
        this.element.setAttribute('data-sidebar', state);
        this.collapsed = this.desktop && !open;
        const label: string = t(this.collapsed ? 'app.expandSidebar' : 'app.collapseSidebar');
        this.collapseBtn.setAttribute('aria-label', label);
        this.collapseBtn.setAttribute('data-assist-tip', label);
        // In the collapsed rail the text labels are hidden, so the icon-only buttons are named (and get tooltips).
        const rail: HTMLElement[] = Array.prototype.slice.call(this.navEl.querySelectorAll('.e-assist-sidebar-item'));
        rail.push(this.userBtn);
        for (const entry of rail) {
            const text: Element = entry.querySelector('.e-assist-hide-collapsed b') || entry.querySelector('.e-assist-hide-collapsed');
            const name: string = text ? (text.textContent || '').trim() : '';
            if (this.collapsed && name) {
                entry.setAttribute('aria-label', name);
                entry.setAttribute('data-assist-tip', name);
            } else {
                entry.removeAttribute('aria-label');
                entry.removeAttribute('data-assist-tip');
            }
        }
    }

    /**
     * True when the sidebar is docked beside the conversation (control at least `DOCK_WIDTH` wide), false when it opens as
     * a drawer or there is no sidebar.
     *
     * @returns {boolean} Docked.
     */
    public get isDocked(): boolean {
        return !!this.sidebar && this.desktop;
    }

    /**
     * Toggles the sidebar (Ctrl+Shift+S).
     *
     * @returns {void}
     */
    public toggleSidebar(): void {
        if (!this.sidebar) {
            return;
        }
        this.sidebar.toggle();
        // Set the state in the same frame, so the CSS width transition starts with the click.
        this.syncState();
        this.syncLater();
        if (this.desktop) {
            // The docked state is a preference (restored on reload); the drawer of narrow layouts is not.
            this.preferCollapsed = !this.sidebar.isOpen;
            this.ctx.runtime.setPreferences({ sidebar: this.preferCollapsed ? 'collapsed' : 'expanded' });
        }
    }

    /**
     * Applies the stored docked state (`Preferences.sidebar`) once the preferences are loaded.
     *
     * @param {string} state - `collapsed` or `expanded`.
     * @returns {void}
     */
    public restoreSidebar(state: string): void {
        if (state !== 'collapsed' && state !== 'expanded') {
            return;
        }
        this.preferCollapsed = state === 'collapsed';
        if (this.sidebar && this.desktop && this.sidebar.isOpen === this.preferCollapsed) {
            if (this.preferCollapsed) {
                this.sidebar.hide();
            } else {
                this.sidebar.show();
            }
            this.syncState();
        }
    }

    /**
     * Opens the drawer (phones and tablets).
     *
     * @returns {void}
     */
    public openDrawer(): void {
        if (this.sidebar) {
            if (!this.desktop && !this.sidebar.isOpen) {
                // Modal while open: Tab stays in the drawer and the conversation is inert; focus returns to the opener
                // (the header button when the opener is gone) when it is dismissed.
                const focused: Element = document.activeElement;
                this.restoreOnClose = true;
                const gone: boolean = !focused || focused === document.body || this.sidebarEl.contains(focused);
                this.drawerScope.activate(gone ? this.openSidebarBtn : null);
            }
            this.sidebar.show();
            this.syncLater();
            const first: HTMLElement = this.navEl.querySelector('button');
            if (first) {
                setTimeout((): void => first.focus(), 50);
            }
        }
    }

    /**
     * Closes the drawer when not on desktop.
     *
     * @param {boolean} restoreFocus - Return focus to the element focused before the drawer opened (default true); false
     * when an item of the drawer was chosen and the action moves focus itself.
     * @returns {boolean} True when the drawer was open and got closed.
     */
    public closeDrawer(restoreFocus?: boolean): boolean {
        if (this.sidebar && !this.desktop && this.sidebar.isOpen) {
            this.restoreOnClose = restoreFocus !== false;
            this.sidebar.hide();
            this.drawerClosed();
            this.syncLater();
            return true;
        }
        return false;
    }

    /**
     * Ends the drawer's focus trap; on a dismissal (Escape, close button, outside click) focus returns to the opener.
     *
     * @returns {void}
     */
    private drawerClosed(): void {
        if (this.drawerScope.isActive) {
            const fallback: HTMLElement = this.openSidebarBtn;
            const restore: boolean = this.restoreOnClose;
            const opener: HTMLElement = this.drawerScope.openerElement;
            this.drawerScope.release(restore);
            if (restore && (!opener || !document.body.contains(opener)) && fallback.offsetParent !== null) {
                fallback.focus();
            }
        }
        this.restoreOnClose = true;
    }

    private onClick(e: Event): void {
        const target: HTMLElement = e.target as HTMLElement;
        const element2: HTMLElement = target.closest('[data-assist-action]') as HTMLElement;
        if (!element2 || !this.element.contains(element2) || element2.closest('.e-assist-header-toolbar')) {
            return;
        }
        const rt: Context['runtime'] = this.ctx.runtime;
        switch (element2.getAttribute('data-assist-action')) {
        case 'collapse': this.toggleSidebar(); break;
        case 'close-sidebar': this.closeDrawer(); break;
        case 'open-sidebar': this.openDrawer(); break;
            // The drawer closes first, so the conversation is no longer inert when the action moves focus into it.
        case 'new-chat': this.closeDrawer(false); if (this.ctx.closeFilePreview) { this.ctx.closeFilePreview(); } this.onNewChat(); break;
        case 'search': this.ctx.openSearch(); break;
        case 'nav': this.closeDrawer(false); this.ctx.setView(element2.getAttribute('data-view')); break;
        case 'thread':
            if (this.renaming) {
                return;
            }
            this.closeDrawer(false);
            if (this.ctx.closeFilePreview) {
                this.ctx.closeFilePreview();
            }
            this.ctx.setView('chat');
            rt.threads.switchTo(element2.getAttribute('data-id'));
            break;
        case 'thread-menu': this.threadMenu(element2); break;
        case 'toggle-archived': this.archivedOpen = !this.archivedOpen; this.lastSig = ''; this.update(rt.getState()); break;
        case 'user-menu': this.userMenu(element2); break;
        case 'title-menu': this.titleMenu(element2); break;
        case 'temporary':
            if (this.ctx.closeFilePreview) {
                this.ctx.closeFilePreview();
            }
            rt.threads.setTemporary(!rt.getState().temporary);
            this.ctx.setView('chat');
            break;
        case 'export': this.exportMenu(element2); break;
        case 'full-window':
            this.element.classList.toggle('e-assist-full-window');
            break;
        default: break;
        }
    }

    // ------------------------------------------------------------ menus

    /**
     * Header conversation menu: Pin, Rename, Archive and Delete for the open conversation.
     *
     * @param {HTMLElement} anchor - Title button the menu is anchored to.
     * @returns {void}
     */
    private titleMenu(anchor: HTMLElement): void {
        const id: string = this.ctx.runtime.getState().activeThreadId;
        this.threadMenu(anchor, id, (): void => this.startTitleRename());
    }

    /**
     * Opens the conversation menu (pin, split, rename, archive, delete) for a pane header.
     *
     * @param {HTMLElement} anchor - Button the menu is anchored to.
     * @param {string} threadId - Conversation the pane shows.
     * @returns {void}
     */
    public openThreadMenu(anchor: HTMLElement, threadId: string): void {
        this.threadMenu(anchor, threadId);
    }

    private startTitleRename(): void {
        const threadState: ThreadState = this.ctx.runtime.activeThread();
        this.titleInput.value = this.ctx.runtime.threadTitle(threadState);
        this.titleBtn.hidden = true;
        this.titleInput.hidden = false;
        this.titleInput.focus();
        this.titleInput.select();
    }

    private finishTitleRename(save: boolean): void {
        if (this.titleInput.hidden) {
            return;
        }
        this.titleInput.hidden = true;
        this.titleBtn.hidden = false;
        if (save && this.titleInput.value.trim()) {
            this.ctx.runtime.threads.rename(this.ctx.runtime.getState().activeThreadId, this.titleInput.value);
        }
        this.titleBtn.focus();
    }

    private threadMenu(anchor: HTMLElement, threadId?: string, rename?: () => void): void {
        const t: Context['t'] = this.ctx.t;
        const rt: Context['runtime'] = this.ctx.runtime;
        const id: string = threadId || anchor.getAttribute('data-id');
        const threadState: ThreadState = rt.getState().threads[id as string];
        if (!threadState) {
            return;
        }
        const panes: string[] = rt.getState().panes || [rt.getState().activeThreadId];
        const others: number = Object.keys(rt.getState().threads).filter((tid: string): boolean => {
            const other: ThreadState = rt.getState().threads[tid as string];
            return tid !== id && !!other && !other.temporary && !!(other.rootIds && other.rootIds.length);
        }).length;
        const canSplit: boolean = others > 0 && panes.indexOf(id) < 0 && panes.length < (rt.getState().maxPanes || 6);
        const items: MenuItem[] = [
            { id: 'pin', label: t(threadState.pinned ? 'threadList.unpin' : 'threadList.pin'), icon: 'pin' },
            { id: 'rename', label: t('threadList.rename'), icon: 'pencil' }
        ];
        if (canSplit) {
            items.push({ id: 'split', label: t('threadList.openInSplitView'), icon: 'columns' });
        }
        items.push(
            { id: 'archive', label: t(threadState.archived ? 'threadList.unarchive' : 'threadList.archive'), icon: 'archive' },
            { separator: true },
            { id: 'delete', label: t('threadList.delete'), icon: 'trash', danger: true }
        );
        this.menu.open(anchor, {
            rtl: this.ctx.rtl(), label: t('threadList.options', { title: rt.threadTitle(threadState) }),
            items: items,
            onSelect: (it: MenuItem): void => {
                if (it.id === 'rename' && rename) {
                    rename();
                } else if (it.id === 'rename') {
                    this.renaming = id;
                    this.lastSig = '';
                    this.update(rt.getState());
                } else if (it.id === 'split') {
                    if (!rt.openPane(id)) {
                        this.ctx.toast(t('threadList.splitViewFull'));
                    }
                } else if (it.id === 'pin') {
                    rt.threads.pin(id, !threadState.pinned);
                } else if (it.id === 'archive') {
                    // Archiving the open conversation opens a new one; Undo then reopens the archived conversation.
                    const wasOpen: boolean = id === rt.getState().activeThreadId && !rt.getState().temporary;
                    rt.threads.archive(id, !threadState.archived);
                    if (!threadState.archived) {
                        this.ctx.toast(t('threadList.archivedToast'), '', { label: t('threadList.undo'), run: (): void => {
                            rt.threads.archive(id, false);
                            if (wasOpen && rt.getState().threads[id as string]) {
                                this.ctx.setView('chat');
                                rt.threads.switchTo(id);
                            }
                        } });
                    }
                } else if (it.id === 'delete') {
                    const removed: ThreadState = rt.threads.delete(id);
                    this.ctx.toast(t('threadList.deletedToast', { title: rt.threadTitle(threadState) }), '', {
                        label: t('threadList.undo'), run: (): void => { if (removed) { rt.threads.restore(removed); } }
                    });
                }
            }
        });
    }

    private userMenu(anchor: HTMLElement): void {
        const t: Context['t'] = this.ctx.t;
        const items: MenuItem[] = [];
        const runtimeState: RuntimeState = this.ctx.runtime.getState();
        for (const count of this.nav) {
            // Same rule as the sidebar item: Skills & connectors only when there is something to show or add.
            if (count.id === 'connectors' && !(ShellView.hasConnectors(runtimeState) || this.ctx.view().allowCustomConnectors)) {
                continue;
            }
            items.push({ id: 'nav:' + count.id, label: count.label, icon: count.icon });
        }
        items.push({ id: 'keys', label: t('app.keyboardShortcuts'), icon: 'keyboard', end: '?' });
        items.push({ separator: true });
        items.push({ id: 'delete-all', label: t('app.deleteAllChats'), icon: 'trash', danger: true });
        this.menu.open(anchor, {
            items: items, place: 'top', rtl: this.ctx.rtl(), label: t('app.accountMenu'),
            onSelect: (it: MenuItem): void => {
                if (it.id === 'keys') {
                    this.ctx.openShortcuts();
                } else if (it.id === 'delete-all') {
                    this.ctx.confirmDeleteAll();
                } else {
                    this.closeDrawer(false);
                    this.ctx.setView(it.id.slice(4));
                }
            }
        });
    }

    private exportMenu(anchor: HTMLElement): void {
        openExportMenu(this.ctx, this.menu, anchor);
    }

    /**
     * Exports the active thread (AV-THR-05).
     *
     * @param {string} format - `md` for Markdown; anything else gives JSON.
     * @returns {string} Exported text.
     */
    public exportText(format: string): string {
        const threadState: ThreadState = this.ctx.runtime.activeThread();
        return exportAgentThread(threadState, format === 'md' ? 'md' : 'json', {
            t: this.ctx.t,
            title: this.ctx.runtime.threadTitle(threadState),
            assistantName: this.ctx.view().assistantName
        });
    }

    // ----------------------------------------------------------- rename

    private onRenameKey(e: KeyboardEvent): void {
        const inp: HTMLInputElement = e.target as HTMLInputElement;
        if (!inp.classList.contains('e-assist-thread-list-rename')) {
            return;
        }

        if (e.key === 'Enter') {
            e.preventDefault();
            this.finishRename(inp, true, true);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            this.finishRename(inp, false, true);
        }
    }

    /**
     * Ends the list rename.
     *
     * @param {HTMLInputElement} inp - Rename input.
     * @param {boolean} save - Save the new title.
     * @param {boolean} refocus - Focus the row's options button again (Enter or Escape; not when focus left the input).
     * @returns {void}
     */
    private finishRename(inp: HTMLInputElement, save: boolean, refocus?: boolean): void {
        const id: string = this.renaming;
        if (!id) {
            return;
        }
        this.renaming = null;
        if (save && inp.value.trim()) {
            this.ctx.runtime.threads.rename(id, inp.value);
        }
        this.lastSig = '';
        this.update(this.ctx.runtime.getState());
        const more: HTMLElement = refocus ? this.listEl.querySelector('.e-assist-thread-list-more[data-id="' + id + '"]') as HTMLElement : null;
        if (more) {
            more.focus();
        }
    }

    // ------------------------------------------------------------ render

    /**
     * Updates header and thread list from state.
     *
     * @param {RuntimeState} st - Runtime state.
     * @returns {void}
     */
    public update(st: RuntimeState): void {
        const t: Context['t'] = this.ctx.t;
        // Title of the open conversation; its menu needs a saved conversation (not new, not temporary).
        const threadState: ThreadState = st.threads[st.activeThreadId];
        const saved: boolean = !!threadState && threadState.rootIds.length > 0 && !st.temporary && this.activeView === 'chat';
        this.titleText.textContent = saved ? this.ctx.runtime.threadTitle(threadState) : '';
        if (this.titleInput.hidden) {
            // View tabs take the title's place. A later state update must not show it again.
            this.titleBtn.hidden = (this.ctx.view().headerViews || []).length > 0 || !saved;
        }
        this.tempNotice.hidden = !st.temporary;
        if (this.tempBtn) {
            this.tempBtn.setAttribute('aria-pressed', String(st.temporary));
        }
        const navButtons: HTMLElement[] = Array.prototype.slice.call(this.navEl.querySelectorAll('[data-view]'));
        for (const entry of navButtons) {
            if (entry.getAttribute('data-view') === 'connectors') {
                entry.hidden = !(ShellView.hasConnectors(st) || this.ctx.view().allowCustomConnectors);
            }
            entry.setAttribute('aria-current', entry.getAttribute('data-view') === this.activeView ? 'page' : 'false');
        }
        const tabButtons: HTMLElement[] = Array.prototype.slice.call(this.toolbarHost.querySelectorAll('[data-assist-action="view"]'));
        for (const tab of tabButtons) {
            const current: boolean = tab.getAttribute('data-view') === this.activeView;
            tab.setAttribute('aria-current', current ? 'page' : 'false');
            const item: HTMLElement = tab.closest('.e-toolbar-item') as HTMLElement;
            if (item) {
                item.classList.toggle('e-active', current);
            }
        }
        const list: (ThreadSummary & { running: boolean })[] = st.temporary ? [] : this.ctx.runtime.threads.list();
        const sig: string = JSON.stringify([list, st.activeThreadId, st.temporary, this.activeView, this.renaming, this.archivedOpen,
            new Date().toDateString()]);
        if (sig === this.lastSig) {
            return;
        }
        this.lastSig = sig;
        const groups: { group: GroupKey; threads: ThreadSummary[] }[] = groupThreads(list, Date.now());
        const running: { [id: string]: boolean } = {};
        for (const s of list) {
            running[s.id] = s.running;
        }
        const out: HTMLElement[] = [];
        const item: (s: ThreadSummary) => HTMLElement = (s: ThreadSummary): HTMLElement => {
            const active: boolean = s.id === st.activeThreadId && this.activeView === 'chat' && !st.temporary;
            if (this.renaming === s.id) {
                const inp: HTMLInputElement = h('input', 'e-assist-input e-assist-thread-list-rename', { 'aria-label': t('threadList.rename'), value: s.title });
                setTimeout((): void => { inp.focus(); inp.select(); }, 0);
                return h('li', 'e-assist-thread-list-item', null, [inp]);
            }
            return h('li', 'e-assist-thread-list-item', { draggable: 'true', 'data-id': s.id, 'data-active': active ? 'true' : null, 'data-running': running[s.id] ? 'true' : null, 'data-pinned': s.pinned ? 'true' : null }, [
                h('button', 'e-assist-thread-list-link', { type: 'button', 'data-assist-action': 'thread', 'data-id': s.id, 'aria-current': active ? 'page' : null }, [
                    s.pinned ? icon('pin', 'sm', 'e-assist-thread-list-pin') : null,
                    h('span', 'e-assist-thread-list-title', null, [s.title]),
                    running[s.id] ? h('span', 'e-assist-thread-list-running', { 'aria-hidden': 'true' }) : null,
                    running[s.id] ? h('span', 'e-assist-sr-only', null, [t('threadList.generating')]) : null
                ]),
                iconButton('more', t('threadList.options', { title: s.title }), { 'data-assist-action': 'thread-menu', 'data-id': s.id, 'aria-haspopup': 'menu',
                    'aria-expanded': 'false', 'data-assist-tip': null }, 'e-assist-thread-list-more e-assist-icon-sm')
            ]);
        };
        for (const g of groups) {
            if (g.group === 'archived') {
                const open: boolean = this.archivedOpen;
                out.push(h('div', 'e-assist-thread-list-group', { role: 'group', 'data-group': 'archived', 'aria-labelledby': this.idBase + '-archived' }, [
                    h('button', 'e-assist-thread-list-label e-assist-thread-list-toggle', { type: 'button', 'data-assist-action': 'toggle-archived', 'aria-expanded': String(open),
                        id: this.idBase + '-archived' },
                      [icon('chevron-right', 'sm'), t('threadList.archived', { count: g.threads.length })]),
                    open ? h('ul', 'e-assist-thread-list-items', null, g.threads.map(item)) : null
                ]));
                continue;
            }
            out.push(h('div', 'e-assist-thread-list-group', { role: 'group', 'data-group': g.group, 'aria-labelledby': this.idBase + '-' + g.group }, [
                h('h3', 'e-assist-thread-list-label', { id: this.idBase + '-' + g.group }, [t('threadList.' + g.group)]),
                h('ul', 'e-assist-thread-list-items', null, g.threads.map(item))
            ]));
        }
        if (!groups.length) {
            out.push(h('p', 'e-assist-thread-list-empty', null, [t('threadList.empty')]));
        }
        setChildren(this.listEl, out);
    }

    /** Connectors for the Skills & connectors nav item. */
    /** Control width (px) from which the sidebar docks instead of opening as a drawer. */
    public static DOCK_WIDTH: number = 900;

    /**
     * Determines if the Skills & connectors nav item has anything to display.
     * Returns true if at least one connector or skill is available in the runtime state.
     *
     * @param {RuntimeState} st - The runtime state containing connector and skill configuration.
     * @returns {boolean} - True if connectors or skills are available; otherwise false.
     */
    public static hasConnectors(st: RuntimeState): boolean {
        return ((st.config.connectors || []) as Connector[]).length > 0 || (st.config.skills || []).length > 0;
    }

    /**
     * Removes the shell-wide conversation header while each split pane has its own header.
     *
     * @param {boolean} split - Whether multiple pane headers are visible.
     * @returns {void}
     */
    public setSplitView(split: boolean): void {
        this.header.hidden = split;
        if (split) {
            if (this.header.parentElement === this.main) {
                this.main.removeChild(this.header);
            }
        } else if (this.header.parentElement !== this.main && this.content) {
            this.main.insertBefore(this.header, this.content);
        }
    }

    /**
     * Renders the header toolbar after the title spacer.
     * Omitted settings keep the default actions. A provided list, including an empty
     * list, renders those items only. A default icon (`e-icons e-export`, `e-icons e-expand`)
     * keeps that action and is rendered once.
     *
     * @param {HeaderToolbarSettings} settings - Items and click handler.
     * @returns {void}
     */
    private setToolbarSettings(settings: HeaderToolbarSettings): void {
        this.destroyToolbars();
        const v: ViewOptions = this.ctx.view();
        const items: ItemModel[] = this.headerViewItems(v);
        const provided: boolean = !!(settings && settings.items);
        const custom: ToolbarItemModel[] = provided ? settings.items : [];
        const seenActions: { [name: string]: boolean } = {};
        if (!provided) {
            items.push(...this.defaultToolbarItems(v));
        } else {
            for (let i: number = 0; i < custom.length; i++) {
                const item: ToolbarItemModel = custom[i as number];
                if (item && item.visible !== false) {
                    const mapped: ItemModel = this.mapToolbarItem(item, v);
                    const action: string = mapped.htmlAttributes && mapped.htmlAttributes['data-assist-action'];
                    if (action) {
                        if (seenActions[action as string]) {
                            continue;
                        }
                        seenActions[action as string] = true;
                    }
                    items.push(mapped);
                }
            }
        }
        if (!items.length || !v.showHeader) {
            return;
        }
        this.toolbar = this.createHeaderToolbar(items, settings);
        this.toolbar.appendTo(this.toolbarHost);
        // The toolbar measures before the header is laid out. Refresh its overflow when the host is resized.
        this.toolbarResizeObserver = observeResize((): void => {
            this.toolbar.refreshOverflow();
        });
        if (this.toolbarResizeObserver) {
            this.toolbarResizeObserver.observe(this.toolbarHost);
        }
        this.stampDefaultActions();
        // The toolbar can be built after the first state update, so mark the current view tab now.
        this.update(this.ctx.runtime.getState());
        this.tempBtn = this.toolbarHost.querySelector('#e-assist-action-temporary') as HTMLElement;
    }

    /**
     * Built-in header actions, always aligned right. Icon classes match the previous icon buttons.
     *
     * @param {ViewOptions} v - Current view options.
     * @returns {ItemModel[]} Default items that apply to this layout.
     */
    private defaultToolbarItems(v: ViewOptions): ItemModel[] {
        const t: (key: string) => string = (key: string): string => this.ctx.t(key);
        const items: ItemModel[] = [];
        const action: (iconName: string, label: string, name: string, extra?: string) => ItemModel =
            (iconName: string, label: string, name: string, extra?: string): ItemModel => ({
                id: 'e-assist-action-' + name,
                prefixIcon: 'e-icons e-assist-icon ' + (ICON_CLASSES[iconName as string] || ''),
                align: 'Right',
                cssClass: extra,
                htmlAttributes: { 'data-assist-action': name, 'aria-label': label, 'data-assist-tip': label }
            });
        if (v.showTemporaryChat) {
            items.push(action('temporary-chat', t('app.temporaryChat'), 'temporary'));
        }
        if (v.showExportMenu) {
            const exportItem: ItemModel = action('export', t('app.export'), 'export');
            exportItem.htmlAttributes['aria-haspopup'] = 'menu';
            exportItem.htmlAttributes['aria-expanded'] = 'false';
            items.push(exportItem);
        }
        items.push(action('new-chat', t('app.newChat'), 'new-chat', 'e-assist-only-drawer'));
        if (v.layout === 'Full') {
            items.push(action('expand', t('app.fullWindow'), 'full-window'));
        }
        return items;
    }

    /**
     * Left-aligned view tabs. The host already ordered them: the original chat tab, then each Custom view.
     *
     * @param {ViewOptions} v - Current view options.
     * @returns {ItemModel[]} Tab items, or [].
     */
    private headerViewItems(v: ViewOptions): ItemModel[] {
        const views: { id: string; label: string; icon: string }[] = v.headerViews || [];
        return views.map((tab: { id: string; label: string; icon: string }): ItemModel => ({
            text: tab.label,
            prefixIcon: tab.icon ? 'e-icons e-assist-icon ' + (ICON_CLASSES[tab.icon] || tab.icon) : '',
            align: 'Left',
            cssClass: 'e-assist-view-tab',
            htmlAttributes: { 'data-assist-action': 'view', 'data-view': tab.id, 'aria-current': 'false' }
        }));
    }

    /**
     * Maps a custom item. Matching a default icon class wires that item's built-in action
     * without also rendering the default button.
     *
     * @param {ToolbarItemModel} item - Consumer item.
     * @param {ViewOptions} v - Current view options.
     * @returns {ItemModel} Toolbar item.
     */
    private mapToolbarItem(item: ToolbarItemModel, v: ViewOptions): ItemModel {
        const mapped: ItemModel = {
            type: item.type,
            template: item.template as string | Function,
            disabled: item.disabled,
            cssClass: item.cssClass,
            visible: item.visible,
            tooltipText: item.tooltip,
            prefixIcon: item.iconCss,
            text: item.text,
            align: item.align,
            tabIndex: item.tabIndex,
            htmlAttributes: {}
        };
        const action: string = this.defaultActionForIcon(item.iconCss, v);
        if (action) {
            const label: string = this.ctx.t(this.defaultActionLabel(action));
            mapped.id = 'e-assist-action-' + action;
            mapped.htmlAttributes = {
                'data-assist-action': action,
                'aria-label': label,
                'data-assist-tip': item.tooltip || label
            };
            if (action === 'export') {
                mapped.htmlAttributes['aria-haspopup'] = 'menu';
                mapped.htmlAttributes['aria-expanded'] = 'false';
            }
        }
        return mapped;
    }

    /**
     * Default action name when `iconCss` uses the same EJ2 icon class as a built-in header item.
     *
     * @param {string} iconCss - Item icon classes.
     * @param {ViewOptions} v - Current view options.
     * @returns {string} Action name, or empty when the icon is not a default.
     */
    private defaultActionForIcon(iconCss: string, v: ViewOptions): string {
        const classes: string[] = (iconCss || '').split(/\s+/);
        const match: (name: string) => boolean = (name: string): boolean => {
            const glyph: string = ICON_CLASSES[name as string];
            return !!glyph && (classes.indexOf(glyph) >= 0 || classes.indexOf(glyph.replace(/^e-assist-/, 'e-')) >= 0);
        };
        if (v.showTemporaryChat && match('temporary-chat')) {
            return 'temporary';
        }
        if (v.showExportMenu && match('export')) {
            return 'export';
        }
        if (match('new-chat')) {
            return 'new-chat';
        }
        if (v.layout === 'Full' && (match('expand') || classes.indexOf('e-expand') >= 0 || classes.indexOf('e-assist-expand') >= 0)) {
            return 'full-window';
        }
        return '';
    }

    private defaultActionLabel(action: string): string {
        switch (action) {
        case 'temporary': return 'app.temporaryChat';
        case 'export': return 'app.export';
        case 'new-chat': return 'app.newChat';
        case 'full-window': return 'app.fullWindow';
        default: return '';
        }
    }

    private createHeaderToolbar(items: ItemModel[], settings: HeaderToolbarSettings): Toolbar {
        const toolbar: Toolbar = new Toolbar({
            items: items,
            height: '100%',
            enableRtl: this.ctx.rtl(),
            clicked: (args: ClickEventArgs): void => {
                if (!args || !args.item) {
                    return;
                }
                const eventArgs: ToolbarItemClickedEventArgs = {
                    item: {
                        type: args.item.type,
                        text: args.item.text,
                        iconCss: args.item.prefixIcon,
                        cssClass: args.item.cssClass,
                        tooltip: args.item.tooltipText,
                        template: args.item.template as string | Function,
                        disabled: args.item.disabled,
                        visible: args.item.visible,
                        align: args.item.align,
                        tabIndex: args.item.tabIndex
                    },
                    event: args.originalEvent,
                    cancel: false,
                    dataIndex: -1
                };
                const viewAction: string = args.item.htmlAttributes && args.item.htmlAttributes['data-assist-action'];
                // View tabs are not host toolbar items. A host handler must not see or cancel them.
                if (viewAction !== 'view' && settings && settings.itemClicked) {
                    settings.itemClicked.call(this.toolbarOwner || this, eventArgs);
                }
                if (viewAction === 'view' || !eventArgs.cancel) {
                    this.runToolbarAction(args);
                }
            }
        });
        return toolbar;
    }

    /**
     * Action name of a default toolbar button (`e-assist-action-export` → `export`).
     *
     * @param {HTMLElement} button - Clicked button.
     * @returns {string} Action, or empty when the button is not a default item.
     */
    /**
     * Copies `data-assist-action` from each default item onto its button. The toolbar keeps item
     * attributes on the wrapper, and the header click path and menus look at the button.
     *
     * @returns {void}
     */
    private stampDefaultActions(): void {
        const items: HTMLElement[] = Array.prototype.slice.call(this.toolbarHost.querySelectorAll('.e-toolbar-item'));
        for (let i: number = 0; i < items.length; i++) {
            const item: HTMLElement = items[i as number];
            const action: string = item.getAttribute('data-assist-action');
            const button: HTMLElement = item.querySelector('button');
            if (action && button) {
                item.removeAttribute('data-assist-action');
                button.setAttribute('data-assist-action', action);
                if (item.hasAttribute('data-view')) {
                    button.setAttribute('data-view', item.getAttribute('data-view'));
                    item.removeAttribute('data-view');
                }
                ['aria-label', 'data-assist-tip', 'aria-haspopup', 'aria-expanded', 'aria-current'].forEach((name: string): void => {
                    if (item.hasAttribute(name)) {
                        button.setAttribute(name, item.getAttribute(name));
                    }
                });
            }
        }
    }

    /**
     * Runs a default header action from the toolbar `clicked` event. `itemClicked` can cancel it.
     *
     * @param {ClickEventArgs} args - Toolbar click arguments.
     * @returns {void}
     */
    private runToolbarAction(args: ClickEventArgs): void {
        const action: string = args.item.htmlAttributes ? args.item.htmlAttributes['data-assist-action'] : '';
        if (!action) {
            return;
        }
        const button: HTMLElement = args.originalEvent && args.originalEvent.target
            ? (args.originalEvent.target as HTMLElement).closest('button') as HTMLElement : null;
        const rt: Context['runtime'] = this.ctx.runtime;
        switch (action) {
        case 'view': this.ctx.setView(args.item.htmlAttributes['data-view'] || 'chat'); break;
        case 'new-chat': this.closeDrawer(false); this.onNewChat(); break;
        case 'temporary': rt.threads.setTemporary(!rt.getState().temporary); this.ctx.setView('chat'); break;
        case 'export': if (button) { this.exportMenu(button); } break;
        case 'full-window': this.element.classList.toggle('e-assist-full-window'); break;
        default: break;
        }
    }

    private destroyToolbars(): void {
        this.tempBtn = null;
        if (this.toolbarResizeObserver) {
            this.toolbarResizeObserver.disconnect();
            this.toolbarResizeObserver = null;
        }
        if (this.toolbar) {
            this.toolbar.destroy();
            this.toolbar = null;
        }
        if (this.toolbarHost) {
            this.toolbarHost.innerHTML = '';
        }
    }

    public destroy(): void {
        this.destroyToolbars();
        this.drawerScope.release(false);
        if (this.ro) {
            this.ro.disconnect();
        }
        if (this.sidebar) {
            this.sidebar.destroy();
        }
        clear(this.element);
    }
}
