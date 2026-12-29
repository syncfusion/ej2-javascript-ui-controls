import { addClass, removeClass, formatUnit, isNullOrUndefined as isNOU, EventHandler, Browser, L10n } from '@syncfusion/ej2-base';
import { Sidebar } from '@syncfusion/ej2-navigations';
import { Button } from '@syncfusion/ej2-buttons';
import { DropDownButton, ItemModel, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { RichTextEditorUI } from '../../richtexteditor-ui/index';
import { RichTextEditorUIModel } from '../../richtexteditor-ui/richtexteditor-ui-model';
import { SidebarSettingsModel } from '../../richtexteditor-ui/model/sidebar-settings-model';
import {
    SidebarMode, SidebarView, SidebarPanel, SidebarPanelElements, BeforeSidebarOpenEventArgs, BeforeSidebarCloseEventArgs
} from '../../common/interface';
import * as events from '../../common/constant';
import * as CLS from '../classes';

/* Defaults used when a settings value is missing or invalid. */
const DEFAULT_WIDTH: string = '360px';
const DEFAULT_MIN_HEIGHT: number = 360;
const DEFAULT_DOCK_BREAKPOINT: number = 960;
const DEFAULT_OVERLAY_BREAKPOINT: number = 600;
const DEFAULT_Z_INDEX: number = 1000;
const DEFAULT_FLOATING_HEIGHT_BREAKPOINT: number = 450;
/* Classes the content-area layouts add to the editor container (`.e-rte-ui-container`). */
const CONTAINER_LAYOUT_CLASSES: string[] = [
    CLS.CLS_RTE_SIDEBAR_OPEN, CLS.CLS_RTE_SIDEBAR_PUSH, CLS.CLS_RTE_SIDEBAR_OVER,
    CLS.CLS_RTE_SIDEBAR_FLOATING, CLS.CLS_RTE_SIDEBAR_START
];
/* Views of the header view menu, in menu order, with their icons and locale keys. */
const VIEWS: { id: SidebarView; iconCss: string; key: string }[] = [
    { id: 'Sidebar', iconCss: 'e-icons e-show-side-panel', key: 'sidebarViewSidebar' },
    { id: 'Floating', iconCss: 'e-icons e-frame-1', key: 'sidebarViewFloating' }
];
/* Class of the selected item in the view menu. */
const CLS_SELECTED: string = 'e-selected';
/* Class of the content container created in `RichTextEditorUI.preRender`. */
const CLS_CONTENT_CONTAINER: string = 'e-rte-ui-content-container';
/* Below this sidebar height, in pixels, the header uses the compact size. */
const COMPACT_HEIGHT: number = 300;
/* Global selector the ej2 Sidebar writes margin and transform to. */
const SELECTOR_MAIN_CONTENT: string = '.e-main-content';

/* Arguments of the ej2 Sidebar `open` and `close` events that are read here. */
interface SidebarToggleArgs {
    cancel?: boolean;
}

/* Inline state of an element the ej2 Sidebar may write to. */
interface ElementSnapshot {
    element: HTMLElement;
    style: string | null;
    className: string;
}

/* State kept for each registered panel. */
interface SidebarPanelEntry {
    panel: SidebarPanel;
    element: HTMLElement | null;
    elements: SidebarPanelElements | null;
    isRendered: boolean;
}

/**
 * EditorSidebar — the editor sidebar. One instance per editor, created by `RichTextEditorUI`
 * and driven by the root-level `sidebarSettings`. It renders the ej2 navigations `Sidebar`
 * and hosts the panels that features register (AI AssistView, Comments, Version History, ...).
 *
 * The editor calls it directly: panel requests (`sidebarPanelRequest`) forward to `addPanel`,
 * `removePanel`, `show` and `hide`; property changes call `refresh()` and `updateLocale()`; `destroy()` runs
 * from the editor's `destroy`.
 *
 * It owns:
 *  - The panel shell inside the sidebar (Fluent 2 design): a header with the icon and title of the
 *    visible panel, the panel's own actions, the view menu (Sidebar, Floating) and a
 *    close button; one scrolling content area and one pinned footer per panel. Panels have no
 *    tabs: each feature opens its panel from its own toolbar button with `show(panelId)`.
 *  - The ej2 `Sidebar` instance, created the first time the sidebar opens. Fixed properties:
 *    `type: 'Over'` (the editor styles do the push), `enableDock`, `enableGestures`,
 *    `closeOnDocumentClick` and `showBackdrop` all `false`. Its `open` / `close` events raise
 *    the editor's `beforeSidebarOpen` / `beforeSidebarClose`; cancelling cancels the ej2 event.
 *  - The layout, picked from the settings and the editor's own size, and kept current with a
 *    `ResizeObserver` while the sidebar is open.
 *
 * Rendered layouts (`SidebarMode`):
 *  - `Push`, `Over`, `Floating`, `Auto`: the ej2 Sidebar `target` is a host element (`e-rte-ui-sidebar-host`)
 *    in the editor container, right after the content container. While the sidebar is open the
 *    editor container becomes a CSS grid (`e-rte-ui-sidebar-push|over|floating`): every in-flow child
 *    gets an explicit row, the toolbar spans every column and the host shares the content row.
 *    The sidebar fills the content row. `Floating` insets the host with CSS padding.
 *  - `sidebarSettings.type: 'Auto'` reports mode `Auto` at every size and selects the rendered
 *    layout from the editor size. Below `overlayBreakpoint`, it uses a drawer with the configured width.
 *  - The view menu sets a view (`Sidebar`, `Floating`): `Floating` overrides `type` with the
 *    `Floating` layout until `Sidebar` is picked again.
 *
 * ej2 Sidebar behaviour worked around:
 *  - It inserts itself as the first child of its target. The headless editor styles the first
 *    child of the content container as the editable area, so the target is a separate host.
 *  - It writes `margin` / `transform` to the global `.e-main-content` element (or to the element
 *    after the sidebar). Every call into it restores those elements (`protectExternalContent`).
 *  - It re-runs its layout on window resize when `width` is not in pixels, so it always gets a
 *    pixel width.
 *
 * @hidden
 */
export class EditorSidebar {
    /** The editor instance the sidebar belongs to. */
    protected parent: RichTextEditorUI;
    /** Unique id of the sidebar root element. */
    private id: string;
    /** The sidebar root element (`<aside>`), or `null` before the sidebar opened the first time. */
    private element: HTMLElement | null = null;
    /** The underlying Syncfusion Sidebar instance, or `null` before the sidebar opened the first time. */
    private sidebar: Sidebar | null = null;
    private isDestroyed: boolean = false;
    // Panels and shell
    private panels: SidebarPanelEntry[] = [];
    private activePanelId: string | null = null;
    private pendingPanelId: string | null = null;
    private hasAutoOpened: boolean = false;
    private headerElement: HTMLElement | null = null;
    private iconElement: HTMLElement | null = null;
    private titleElement: HTMLElement | null = null;
    private actionsElement: HTMLElement | null = null;
    private bodyElement: HTMLElement | null = null;
    private closeButton: Button | null = null;
    private viewMenu: DropDownButton | null = null;
    private view: SidebarView | null = null;
    private sizeObserver: ResizeObserver | null = null;
    private sizeFrame: number | null = null;
    // Open state and layout
    private isOpenState: boolean = false;
    private isSilent: boolean = false;
    private layoutMode: SidebarMode = 'Push';
    private appliedMode: SidebarMode | null = null;
    private appliedLayout: SidebarMode | null = null;
    private host: HTMLElement | null = null;
    private floatingHost: HTMLElement | null = null;
    private isRecreatingSidebar: boolean = false;
    private sidebarHost: HTMLElement | null = null;
    private gridItems: HTMLElement[] = [];
    // Observers
    private readonly floatingScrollHandler: () => void;
    private resizeObserver: ResizeObserver | null = null;
    private mutationObserver: MutationObserver | null = null;
    private layoutFrame: number | null = null;
    private readonly layoutHandler: () => void;
    private readonly mutationHandler: () => void;
    private readonly keyDownHandler: (e: KeyboardEvent) => void;
    private readonly closeHandler: () => void;
    private readonly sizeHandler: () => void;

    constructor(editor: RichTextEditorUI, id: string) {
        this.parent = editor;
        this.id = id;
        this.layoutHandler = this.scheduleLayout.bind(this);
        this.mutationHandler = this.onContainerMutation.bind(this);
        this.keyDownHandler = this.onKeyDown.bind(this);
        this.closeHandler = this.onCloseClick.bind(this);
        this.sizeHandler = this.scheduleHeaderUpdate.bind(this);
        this.floatingScrollHandler = this.refreshFloatingPosition.bind(this);
    }

    // ── Panels ─────────────────────────────────────────────────────────

    /**
     * Registers a panel. A panel with the same `id`F is replaced in place. With
     * `sidebarSettings.isOpen`, the first panel added opens the sidebar.
     *
     * @param {SidebarPanel} panel - The panel to add.
     * @returns {void}
     * @hidden
     */
    public addPanel(panel: SidebarPanel): void {
        if (this.isDestroyed || !panel || !panel.id || typeof panel.render !== 'function') {
            return;
        }
        const existing: SidebarPanelEntry = this.getEntry(panel.id);
        if (existing) {
            this.replacePanel(existing, panel);
            return;
        }
        const entry: SidebarPanelEntry = { panel: panel, element: null, elements: null, isRendered: false };
        this.panels.push(entry);
        if (this.element) {
            this.createPanelElement(entry);
            this.renderHeader();
        }
        const settings: SidebarSettingsModel = this.parent.sidebarSettings;
        if (!this.hasAutoOpened && !this.isOpenState && settings && settings.isOpen === true) {
            this.hasAutoOpened = true;
            this.show(panel.id);
        }
    }

    /**
     * Removes a panel and calls its `destroy`. Shows the first remaining panel, or closes the
     * sidebar without `beforeSidebarClose` when the removed panel was the last one.
     *
     * @param {string} panelId - The panel identifier.
     * @returns {void}
     * @hidden
     */
    public removePanel(panelId: string): void {
        const entry: SidebarPanelEntry = this.getEntry(panelId);
        if (!entry) {
            return;
        }
        const wasActive: boolean = this.activePanelId === panelId;
        if (wasActive && this.isOpenState) {
            this.setPanelVisible(entry, false);
            if (typeof entry.panel.onHide === 'function') {
                entry.panel.onHide();
            }
        }
        this.destroyPanelEntry(entry);
        this.panels.splice(this.panels.indexOf(entry), 1);
        if (wasActive) {
            this.activePanelId = null;
            if (this.isOpenState) {
                if (this.panels.length) {
                    this.activatePanel(this.panels[0].panel.id);
                } else {
                    this.closeSidebar(true);
                }
            }
        }
        if (this.element) {
            this.renderHeader();
        }
        this.notifyState();
    }

    /**
     * Re-reads the title, icon and label of a registered panel. Call it after changing
     * `panel.text` or `panel.iconCss`, for example to show a count in the title.
     *
     * @param {string} panelId - The panel identifier.
     * @returns {void}
     * @hidden
     */
    public updatePanel(panelId: string): void {
        if (this.isDestroyed || !this.getEntry(panelId) || !this.element) {
            return;
        }
        this.renderHeader();
    }

    /**
     * Returns the identifiers of the registered panels, in the order they were added.
     *
     * @returns {string[]} The panel identifiers.
     * @hidden
     */
    public getPanelIds(): string[] {
        return this.panels.map((entry: SidebarPanelEntry) => entry.panel.id);
    }

    // ── Open / close ───────────────────────────────────────────────────

    /**
     * Opens the sidebar (raises `beforeSidebarOpen`), or switches the visible panel when it is
     * open already (no event).
     *
     * @param {string} panelId - Panel to show. Defaults to the last visible panel, then the first panel.
     * @returns {void}
     * @hidden
     */
    public show(panelId?: string): void {
        if (this.isDestroyed || !this.panels.length) {
            return;
        }
        const targetId: string = this.resolvePanelId(panelId);
        if (!targetId) {
            return;
        }
        if (this.isOpenState) {
            if (targetId !== this.activePanelId) {
                this.activatePanel(targetId);
                this.notifyState();
            }
            return;
        }
        this.layoutMode = this.resolveLayoutMode();
        this.ensureRendered();
        this.pendingPanelId = targetId;
        this.protectExternalContent(() => {
            this.sidebar.show();
        });
        this.pendingPanelId = null;
    }

    /**
     * Closes the sidebar. Raises `beforeSidebarClose`. With `panelId`, closes only when that panel
     * is the visible one, so a feature cannot close the sidebar while another feature's panel shows.
     *
     * @param {string} panelId - Panel that must be visible for the sidebar to close. Omit to close on any panel.
     * @returns {void}
     */
    /**
     * Closes the sidebar when it shows `panelId` (or any panel when `panelId` is omitted).
     *
     * @param {string} panelId - Panel to close. Omit to close any panel.
     * @returns {void}
     * @hidden
     */
    public hide(panelId?: string): void {
        if (this.isDestroyed || !this.isOpenState) {
            return;
        }
        if (!isNOU(panelId) && panelId !== this.activePanelId) {
            return;
        }
        this.closeSidebar(false);
    }

    /**
     * Returns the identifier of the visible panel, or `null` when the sidebar is closed.
     *
     * @returns {string | null} The panel identifier.
     */
    private getActivePanelId(): string | null {
        return this.isOpenState ? this.activePanelId : null;
    }

    /**
     * Returns the current layout, or `null` when the sidebar is closed.
     *
     * @returns {SidebarMode | null} The layout.
     */
    private getMode(): SidebarMode | null {
        return this.isOpenState ? this.appliedMode : null;
    }

    /**
     * Returns the view picked in the header view menu, or the view that matches the layout from
     * `sidebarSettings.type` when no view was picked.
     *
     * @returns {SidebarView} The view.
     */
    private getView(): SidebarView {
        if (this.view) {
            return this.view;
        }
        const layout: SidebarMode = this.isOpenState && this.appliedLayout ?
            this.appliedLayout : this.resolveLayoutMode();
        return layout === 'Floating' ? 'Floating' : 'Sidebar';
    }

    /**
     * Switches the sidebar view, as the header view menu does. `'Sidebar'` returns to the layout
     * from `sidebarSettings.type`. Applies at once when the sidebar is open, otherwise the next
     * time it opens.
     *
     * @param {SidebarView} view - The view.
     * @returns {void}
     */
    private setView(view: SidebarView): void {
        if (this.isDestroyed || (view !== 'Sidebar' && view !== 'Floating')) {
            return;
        }
        this.view = view === 'Sidebar' ? null : view;
        const previous: SidebarMode | null = this.getMode();
        if (this.isOpenState) {
            this.refresh();
        }
        this.updateViewMenu();
        // `refresh` notifies when the layout changed.
        if (!this.isOpenState || previous === this.getMode()) {
            this.notifyState();
        }
    }

    /**
     * Re-applies `sidebarSettings`, the layout and the size. The editor calls it after a change
     * of `sidebarSettings`, `width`, `height`, `enableRtl` or `toolbarSettings`. A change of host
     * (content area, target) re-creates the ej2 Sidebar and keeps it open without events.
     *
     * @returns {void}
     * @hidden
     */
    public refresh(): void {
        if (this.isDestroyed || !this.sidebar) {
            return;
        }
        if (this.closeButton) {
            this.closeButton.setProperties({
                enableRtl: !!this.parent.enableRtl,
                iconCss: this.getCloseIcon()
            });
        }
        if (this.viewMenu) {
            this.viewMenu.setProperties({
                enableRtl: !!this.parent.enableRtl
            });
        }
        const previousMode: SidebarMode | null = this.appliedMode;
        const previousLayout: SidebarMode | null = this.appliedLayout;
        this.layoutMode = this.resolveLayoutMode();
        if (this.resolveHost() !== this.host) {
            const wasOpen: boolean = this.isOpenState;
            this.isRecreatingSidebar = true;
            this.destroySidebar();
            this.renderSidebar();
            if (wasOpen) {
                this.isSilent = true;
                requestAnimationFrame(() => {
                    if (this.isDestroyed || !this.sidebar) {
                        this.isSilent = false;
                        this.isRecreatingSidebar = false;
                        return;
                    }

                    this.protectExternalContent(() => {
                        this.sidebar.show();
                    });
                });
            } else {
                this.isRecreatingSidebar = false;
            }
        } else {
            this.protectExternalContent(() => {
                this.sidebar.setProperties({
                    position: this.getPosition() as 'Left' | 'Right',
                    width: this.getWidth(),
                    zIndex: this.getZIndex(),
                    enableRtl: !!this.parent.enableRtl
                });
            });
            this.ensureRootClasses();
            if (this.isOpenState) {
                this.applyLayout();
            }
        }
        this.updateViewMenu();

        // Notify the active panel when its layout changes.
        if (
            this.isOpenState &&
            (previousMode !== this.appliedMode ||
                previousLayout !== this.appliedLayout)
        ) {
            const active: SidebarPanelEntry = this.getEntry(this.activePanelId);
            if (active && typeof active.panel.onLayoutChange === 'function') {
                active.panel.onLayoutChange(this.appliedMode);
            }
            this.notifyState();
        }
    }

    /**
     * Updates the localized labels. The editor calls it after the `locale` property changes.
     *
     * @returns {void}
     * @hidden
     */
    public updateLocale(): void {
        const l10n: L10n = this.parent.localeObj;
        if (!this.element || !l10n) {
            return;
        }
        this.element.setAttribute('aria-label', l10n.getConstant('sidebar'));
        if (this.viewMenu) {
            const label: string = l10n.getConstant('sidebarView');
            this.viewMenu.element.setAttribute('aria-label', label);
            this.viewMenu.element.setAttribute('title', label);
            this.viewMenu.setProperties({ items: this.getViewItems() });
        }
        if (this.closeButton) {
            const label: string = l10n.getConstant('sidebarClose');
            this.closeButton.element.setAttribute('aria-label', label);
            this.closeButton.element.setAttribute('title', label);
        }
    }

    /**
     * Destroys the panels, the ej2 Sidebar and the sidebar elements. Idempotent.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.unwireObservers();
        for (const entry of this.panels.slice()) {
            this.destroyPanelEntry(entry);
        }
        this.panels = [];
        if (this.closeButton) {
            EventHandler.remove(this.closeButton.element, 'click', this.closeHandler);
            this.closeButton.destroy();
            this.closeButton = null;
        }
        if (this.viewMenu) {
            this.viewMenu.destroy();
            this.viewMenu = null;
        }
        if (this.element) {
            EventHandler.remove(this.element, 'keydown', this.keyDownHandler);
        }
        this.destroySidebar();
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        if (this.sidebarHost && this.sidebarHost.parentNode) {
            this.sidebarHost.parentNode.removeChild(this.sidebarHost);
        }
        if (this.floatingHost && this.floatingHost.parentNode) {
            this.floatingHost.parentNode.removeChild(this.floatingHost);
        }
        this.floatingHost = null;
        this.element = null;
        this.sidebarHost = null;
        this.headerElement = null;
        this.iconElement = null;
        this.titleElement = null;
        this.actionsElement = null;
        this.bodyElement = null;
        this.isOpenState = false;
        this.activePanelId = null;
        this.view = null;
        this.isDestroyed = true;
    }

    // ── Rendering ──────────────────────────────────────────────────────

    /* Creates the root element, the panel shell and the ej2 Sidebar the first time the sidebar opens. */
    private ensureRendered(): void {
        if (this.element) {
            if (this.resolveHost() !== this.host) {
                this.destroySidebar();
                this.renderSidebar();
            } else {
                this.protectExternalContent(() => {
                    this.sidebar.setProperties({
                        position: this.getPosition() as 'Left' | 'Right',
                        width: this.getWidth(),
                        zIndex: this.getZIndex(),
                        enableRtl: !!this.parent.enableRtl
                    });
                });
            }
            return;
        }
        this.element = this.parent.createElement('aside', { id: this.id, className: CLS.CLS_RTE_SIDEBAR + ' ' + CLS.CLS_EDITOR_ELEMENTS });
        if (Browser.isDevice) {
            addClass([this.element], 'e-bigger');
        }
        this.renderShell();
        this.renderSidebar();
        this.updateLocale();
    }

    /*
     * Header (Fluent 2 design): [icon] [title] ... [panel actions] [view menu] [close].
     * The icon and title follow the visible panel.
     */
    private renderShell(): void {
        this.headerElement = this.parent.createElement('div', { className: CLS.CLS_RTE_SIDEBAR_HEADER });
        this.iconElement = this.parent.createElement('span', {
            className: CLS.CLS_RTE_SIDEBAR_ICON, attrs: { 'aria-hidden': 'true' }
        });
        this.titleElement = this.parent.createElement('div', {
            className: CLS.CLS_RTE_SIDEBAR_TITLE, id: this.id + '_title', attrs: { role: 'heading', 'aria-level': '2' }
        });
        this.actionsElement = this.parent.createElement('div', { className: CLS.CLS_RTE_SIDEBAR_ACTIONS });
        const viewButton: HTMLElement = this.parent.createElement('button', {
            className: CLS.CLS_RTE_SIDEBAR_VIEW, attrs: { type: 'button' }
        });
        const close: HTMLElement = this.parent.createElement('button', {
            className: CLS.CLS_RTE_SIDEBAR_CLOSE, attrs: { type: 'button' }
        });
        this.headerElement.appendChild(this.iconElement);
        this.headerElement.appendChild(this.titleElement);
        this.headerElement.appendChild(this.actionsElement);
        this.headerElement.appendChild(viewButton);
        this.headerElement.appendChild(close);
        this.bodyElement = this.parent.createElement('div', { className: CLS.CLS_RTE_SIDEBAR_BODY });
        this.element.appendChild(this.headerElement);
        this.element.appendChild(this.bodyElement);
        this.closeButton = new Button({
            iconCss: this.getCloseIcon(),
            cssClass: 'e-flat e-icon-btn ' + CLS.CLS_RTE_SIDEBAR_HEADER_BUTTON,
            enableRtl: this.parent.enableRtl
        });
        this.closeButton.appendTo(close);
        this.viewMenu = new DropDownButton({
            iconCss: VIEWS[0].iconCss,
            items: this.getViewItems(),
            cssClass: 'e-flat e-caret-hide ' + CLS.CLS_RTE_SIDEBAR_HEADER_BUTTON + ' ' + CLS.CLS_RTE_SIDEBAR_VIEW_POPUP +
                ' ' + CLS.CLS_EDITOR_ELEMENTS,
            enableRtl: this.parent.enableRtl,
            beforeItemRender: (args: MenuEventArgs): void => {
                const isSelected: boolean = args.item.id === this.getView();
                args.element.classList.toggle(CLS_SELECTED, isSelected);
                args.element.setAttribute('role', 'menuitemradio');
                args.element.setAttribute('aria-checked', isSelected ? 'true' : 'false');
            },
            select: (args: MenuEventArgs): void => {
                if (args.item && args.item.id) {
                    this.setView(args.item.id as SidebarView);
                }
            }
        });
        this.viewMenu.appendTo(viewButton);
        this.viewMenu.dropDown.viewPortElement = this.parent.element;
        EventHandler.add(close, 'click', this.closeHandler, this);
        EventHandler.add(this.element, 'keydown', this.keyDownHandler, this);
        for (const entry of this.panels) {
            this.createPanelElement(entry);
        }
        this.renderHeader();
        this.updateViewMenu();
    }

    /* Creates the ej2 Sidebar on the host of the current layout. */
    private renderSidebar(): void {
        this.host = this.resolveHost();
        this.host.appendChild(this.element);
        this.protectExternalContent(() => {
            this.sidebar = new Sidebar({
                type: 'Over',
                position: this.getPosition() as 'Left' | 'Right',
                width: this.getWidth(),
                target: this.host,
                isOpen: false,
                showBackdrop: false,
                closeOnDocumentClick: false,
                enableGestures: false,
                enableDock: false,
                enableRtl: !!this.parent.enableRtl,
                zIndex: this.getZIndex(),
                open: this.onOpen.bind(this),
                close: this.onClose.bind(this)
            });
            this.sidebar.appendTo(this.element);
        });
        this.ensureRootClasses();
    }

    private destroySidebar(): void {
        this.clearLayout();
        if (this.sidebar) {
            if (!this.sidebar.isDestroyed) {
                this.protectExternalContent(() => {
                    this.sidebar.destroy();
                });
            }
            this.sidebar = null;
        }
        this.ensureRootClasses();
        this.host = null;
    }

    /* The ej2 Sidebar destroy strips its classes; keep the sidebar ones. */
    private ensureRootClasses(): void {
        if (!this.element) {
            return;
        }
        addClass([this.element], [CLS.CLS_RTE_SIDEBAR, CLS.CLS_EDITOR_ELEMENTS]);
        this.element.classList.toggle('e-rtl', !!this.parent.enableRtl);
    }

    private createPanelElement(entry: SidebarPanelEntry): void {
        const panelElement: HTMLElement = this.parent.createElement('div', {
            className: CLS.CLS_RTE_SIDEBAR_PANEL,
            id: this.getPanelDomId(entry.panel.id),
            attrs: { role: 'region', 'aria-label': entry.panel.text, 'data-panel-id': entry.panel.id }
        });
        panelElement.hidden = true;
        const content: HTMLElement = this.parent.createElement('div', { className: CLS.CLS_RTE_SIDEBAR_CONTENT });
        const footer: HTMLElement = this.parent.createElement('div', { className: CLS.CLS_RTE_SIDEBAR_FOOTER });
        const actions: HTMLElement = this.parent.createElement('div', { attrs: { 'data-panel-id': entry.panel.id } });
        actions.hidden = true;
        panelElement.appendChild(content);
        panelElement.appendChild(footer);
        this.bodyElement.appendChild(panelElement);
        this.actionsElement.appendChild(actions);
        entry.element = panelElement;
        entry.elements = { content: content, footer: footer, actions: actions };
    }

    /* Shows the icon and title of the visible panel (the first panel before the sidebar opens). */
    private renderHeader(): void {
        if (!this.titleElement) {
            return;
        }
        const entry: SidebarPanelEntry = this.getEntry(this.activePanelId) || this.panels[0] || null;
        const iconCss: string = entry && entry.panel.iconCss ? entry.panel.iconCss : '';
        this.titleElement.textContent = entry ? entry.panel.text : '';
        this.iconElement.className = CLS.CLS_RTE_SIDEBAR_ICON + (iconCss ? ' ' + iconCss : '');
        this.iconElement.hidden = !iconCss;
        for (const item of this.panels) {
            if (item.element) {
                item.element.setAttribute('aria-label', item.panel.text);
            }
        }
        this.scheduleHeaderUpdate();
    }

    /* Items of the view menu, with localized text. */
    private getViewItems(): ItemModel[] {
        const l10n: L10n = this.parent.localeObj;
        return VIEWS.map((view: { id: SidebarView; iconCss: string; key: string }) => ({
            id: view.id,
            text: l10n ? l10n.getConstant(view.key) : view.id,
            iconCss: view.iconCss
        }));
    }

    /*
     * The view menu button shows the icon of the current view. It is hidden with
     * `showViewMenu: false`, and in the target layout, which has no other view.
     */
    private updateViewMenu(): void {
        if (!this.viewMenu) {
            return;
        }
        const view: SidebarView = this.getView();
        for (const item of VIEWS) {
            if (item.id === view) {
                this.viewMenu.setProperties({ iconCss: item.iconCss });
            }
        }
    }

    /* Double chevron that points to the edge the sidebar closes towards. */
    private getCloseIcon(): string {
        return 'e-icons ' + (this.getPosition() === 'Left' ? 'e-chevron-left-double' : 'e-chevron-right-double');
    }

    /*
     * `e-rte-ui-sidebar-compact` when the sidebar is shorter than COMPACT_HEIGHT; a smaller header
     * leaves more room for the panel content.
     */
    private updateHeaderPresentation(): void {
        if (!this.element || !this.isOpenState) {
            return;
        }
        const height: number = this.element.offsetHeight;
        this.element.classList.toggle(CLS.CLS_RTE_SIDEBAR_COMPACT, height > 0 && height < COMPACT_HEIGHT);
    }

    private scheduleHeaderUpdate(): void {
        if (this.sizeFrame !== null || !this.isOpenState) {
            return;
        }
        this.sizeFrame = requestAnimationFrame(() => {
            this.sizeFrame = null;
            this.updateHeaderPresentation();
        });
    }

    /* Swaps the panel definition in place, keeping its position and, when visible, the open sidebar. */
    private replacePanel(entry: SidebarPanelEntry, panel: SidebarPanel): void {
        const isVisible: boolean = this.isOpenState && this.activePanelId === entry.panel.id;
        if (isVisible && typeof entry.panel.onHide === 'function') {
            entry.panel.onHide();
        }
        if (entry.isRendered && typeof entry.panel.destroy === 'function') {
            entry.panel.destroy();
        }
        if (entry.elements) {
            entry.elements.content.innerHTML = '';
            entry.elements.footer.innerHTML = '';
            entry.elements.actions.innerHTML = '';
        }
        entry.panel = panel;
        entry.isRendered = false;
        if (this.element) {
            this.renderHeader();
        }
        if (isVisible) {
            this.activatePanel(panel.id);
        }
    }

    private activatePanel(panelId: string): void {
        const next: SidebarPanelEntry = this.getEntry(panelId);
        if (!next || !this.element) {
            return;
        }
        const previous: SidebarPanelEntry = this.activePanelId !== panelId ? this.getEntry(this.activePanelId) : null;
        // A panel hidden by the close already received onHide.
        if (previous && previous.element && !previous.element.hidden) {
            this.setPanelVisible(previous, false);
            if (typeof previous.panel.onHide === 'function') {
                previous.panel.onHide();
            }
        }
        this.activePanelId = panelId;
        this.renderHeader();
        if (!next.isRendered) {
            next.isRendered = true;
            next.panel.render(next.elements);
        }
        this.setPanelVisible(next, true);
        if (typeof next.panel.onShow === 'function') {
            next.panel.onShow();
        }
    }

    private setPanelVisible(entry: SidebarPanelEntry, visible: boolean): void {
        if (entry.element) {
            entry.element.hidden = !visible;
        }
        if (entry.elements) {
            entry.elements.actions.hidden = !visible;
        }
    }

    private destroyPanelEntry(entry: SidebarPanelEntry): void {
        if (entry.isRendered && typeof entry.panel.destroy === 'function') {
            entry.panel.destroy();
        }
        if (entry.element && entry.element.parentNode) {
            entry.element.parentNode.removeChild(entry.element);
        }
        if (entry.elements && entry.elements.actions.parentNode) {
            entry.elements.actions.parentNode.removeChild(entry.elements.actions);
        }
        entry.element = null;
        entry.elements = null;
        entry.isRendered = false;
    }

    // ── ej2 Sidebar events ─────────────────────────────────────────────

    private onOpen(e: SidebarToggleArgs): void {
        if (!this.isSilent) {
            const panelId: string = this.pendingPanelId || this.resolvePanelId();
            const args: BeforeSidebarOpenEventArgs = {
                panelId: panelId,
                mode: this.resolveMode(),
                cancel: false
            };

            this.parent.trigger('beforeSidebarOpen', args);

            if (args.cancel) {
                e.cancel = true;
                return;
            }
        }

        this.applyLayout();

        // Handle the Sidebar reopening during host recreation.
        if (this.isSilent) {
            this.isSilent = false;

            if (this.isRecreatingSidebar) {
                this.isRecreatingSidebar = false;
            }

            this.isOpenState = true;
            this.wireObservers();
            this.updateHeaderPresentation();

            return;
        }

        // Normal Sidebar opening.
        this.isOpenState = true;

        this.wireObservers();
        this.activatePanel(this.pendingPanelId || this.resolvePanelId());
        this.updateViewMenu();
        this.updateHeaderPresentation();
        this.notifyState();
    }

    private onClose(e: SidebarToggleArgs): void {
        if (this.isRecreatingSidebar) {
            return;
        }
        if (!this.isSilent) {
            const args: BeforeSidebarCloseEventArgs = { panelId: this.activePanelId, mode: this.appliedMode, cancel: false };
            this.parent.trigger('beforeSidebarClose', args);
            if (args.cancel) {
                e.cancel = true;
                return;
            }
        }
        const hadFocus: boolean = !!this.element && this.element.contains(document.activeElement);
        this.clearLayout();
        this.isOpenState = false;
        const active: SidebarPanelEntry = this.getEntry(this.activePanelId);
        if (active && active.element && !active.element.hidden) {
            this.setPanelVisible(active, false);
            if (typeof active.panel.onHide === 'function') {
                active.panel.onHide();
            }
        }
        this.unwireObservers();
        if (hadFocus) {
            this.parent.focusIn();
        }
        this.notifyState();
    }

    /* Closes through the ej2 Sidebar; `silent` skips `beforeSidebarClose` (last panel removed). */
    private closeSidebar(silent: boolean): void {
        if (!this.sidebar) {
            return;
        }
        this.isSilent = silent;
        this.protectExternalContent(() => {
            this.sidebar.hide();
        });
        this.isSilent = false;
    }

    // ── Layout ─────────────────────────────────────────────────────────

    /* Picks the layout from the target, the view menu, the settings and the editor's own size. */
    private resolveMode(): SidebarMode {
        if (this.view === 'Floating') {
            return 'Floating';
        }
        const settings: SidebarSettingsModel = this.parent.sidebarSettings || {};
        const type: string = typeof settings.type === 'string' ? settings.type : 'Auto';
        if (type === 'Auto' || (type !== 'Push' && type !== 'Over' && type !== 'Floating')) {
            return 'Auto';
        }
        return type;
    }

    private refreshFloatingPosition(): void {
        if (!this.isOpenState || this.appliedLayout !== 'Floating' || !this.floatingHost) {
            return;
        }

        const toolbar: HTMLElement = this.parent.element.querySelector('.e-vh-topbar') || (this.parent.toolbarModule &&
            this.parent.toolbarModule.wrapperElement);

        if (!toolbar) {
            return;
        }

        const toolbarRect: DOMRect = toolbar.getBoundingClientRect();
        const editorRect: DOMRect = this.parent.element.getBoundingClientRect();

        const top: number = Math.max(20, toolbarRect.bottom + 11);
        const right: number = document.documentElement.clientWidth - editorRect.right + 11;
        const footer: HTMLElement = this.parent.rootElement.querySelector(':scope > .' + CLS.CLS_RTE_FOOTER) as HTMLElement;
        const bottom: number = Math.min(footer ? footer.getBoundingClientRect().top : editorRect.bottom, window.innerHeight - 20);

        this.floatingHost.style.position = 'fixed';
        this.floatingHost.style.top = top + 'px';
        this.floatingHost.style.right = right + 'px';
        this.floatingHost.style.maxHeight = Math.max(0, bottom - top) + 'px';
    }

    /**
     * Selects the concrete rendered layout based on sidebar settings and editor dimensions.
     * Auto remains the reported mode while its rendered layout changes responsively.
     *
     * @returns {SidebarMode} The resolved layout mode.
     *
     * @hidden
     */
    private resolveLayoutMode(): SidebarMode {
        if (this.view === 'Floating') {
            return 'Floating';
        }

        const settings: SidebarSettingsModel = this.parent.sidebarSettings || {};
        const type: string = typeof settings.type === 'string' ? settings.type : 'Auto';

        switch (type) {
        case 'Push':
            return 'Push';
        case 'Over':
            return 'Over';
        case 'Floating':
            return 'Floating';
        case 'Auto':
            break;
        default:
            break;
        }

        const height: number = this.parent.element.clientHeight;

        // Use Floating layout when the editor height is below the minimum breakpoint.
        if (height <= DEFAULT_FLOATING_HEIGHT_BREAKPOINT) {
            return 'Floating';
        }

        const width: number = this.parent.element.offsetWidth;
        const dock: number = this.getNumber(settings.dockBreakpoint, DEFAULT_DOCK_BREAKPOINT);
        const overlay: number = this.getNumber(settings.overlayBreakpoint, DEFAULT_OVERLAY_BREAKPOINT);

        // Use Push when the editor reaches the dock breakpoint.
        if (width >= dock) {
            return 'Push';
        }

        // Use Over when the editor reaches the overlay breakpoint.
        if (width >= overlay) {
            return 'Over';
        }

        // Keep Auto for the narrow drawer layout.
        return 'Auto';
    }

    /**
     * Applies the resolved layout to the editor container.
     *
     * @returns {void}
     *
     * @hidden
     */
    private applyLayout(): void {
        const layout: SidebarMode = this.layoutMode;

        this.clearLayout();

        this.appliedMode = this.resolveMode();
        this.appliedLayout = layout;

        const container: HTMLElement = this.parent.rootElement;

        // Floating mode is rendered outside the editor container.
        if (layout === 'Floating') {
            if (this.floatingHost) {
                addClass([this.floatingHost], [
                    CLS.CLS_RTE_SIDEBAR_OPEN,
                    CLS.CLS_RTE_SIDEBAR_FLOATING
                ]);
                this.refreshFloatingPosition();
            }
            return;
        }

        const classes: string[] = [CLS.CLS_RTE_SIDEBAR_OPEN];

        switch (layout) {
        case 'Push':
            classes.push(CLS.CLS_RTE_SIDEBAR_PUSH);
            break;
        case 'Over':
        case 'Auto':
            classes.push(CLS.CLS_RTE_SIDEBAR_OVER);
            break;
        }

        classes.push(CLS.CLS_RTE_SIDEBAR_STICKY);

        if (this.isAtStart()) {
            classes.push(CLS.CLS_RTE_SIDEBAR_START);
        }

        addClass([container], classes);

        container.style.setProperty(
            '--e-rte-ui-sidebar-width',
            this.getWidth()
        );

        container.style.setProperty(
            '--e-rte-ui-sidebar-min-height',
            (this.parent.height === 'auto' ? this.getMinHeight() : 0) + 'px'
        );

        this.placeGridItems();

        if (typeof MutationObserver !== 'undefined') {
            this.mutationObserver = new MutationObserver(this.mutationHandler);
            this.mutationObserver.observe(container, { childList: true });
        }
    }

    /**
     * Clears the applied layout and restores the editor to its original state.
     *
     * @returns {void}
     *
     * @hidden
     */
    private clearLayout(): void {
        if (this.mutationObserver) {
            this.mutationObserver.disconnect();
            this.mutationObserver = null;
        }

        this.resetGridItems();

        const container: HTMLElement = this.parent ? this.parent.rootElement : null;

        if (container) {
            removeClass([container], CONTAINER_LAYOUT_CLASSES);

            container.style.gridTemplateRows = '';
            container.style.removeProperty('--e-rte-ui-sidebar-width');
            container.style.removeProperty('--e-rte-ui-sidebar-min-height');
        }

        if (this.sidebarHost) {
            this.sidebarHost.style.gridRow = '';
        }

        if (this.floatingHost) {
            removeClass([this.floatingHost], [
                CLS.CLS_RTE_SIDEBAR_OPEN,
                CLS.CLS_RTE_SIDEBAR_FLOATING
            ]);
        }

        this.appliedMode = null;
        this.appliedLayout = null;
    }
    /*
     * Gives every in-flow child of the editor container an explicit grid row, in visual order (the
     * bottom toolbar uses `order`), and puts the sidebar host in the content row. The content row is
     * `minmax(0, 1fr)` so a fixed-height editor keeps its height.
     */
    private placeGridItems(): void {
        const container: HTMLElement = this.parent.rootElement;
        const content: HTMLElement = this.getContentContainer();
        this.resetGridItems();
        if (!container || !content) {
            return;
        }
        const items: HTMLElement[] = [];
        const orders: number[] = [];
        for (let i: number = 0; i < container.children.length; i++) {
            const child: HTMLElement = container.children[i as number] as HTMLElement;
            if (child === this.sidebarHost) {
                continue;
            }
            const style: CSSStyleDeclaration = window.getComputedStyle(child);
            if (style.display === 'none' || style.position === 'absolute' || style.position === 'fixed') {
                continue;
            }
            items.push(child);
            orders.push(parseInt(style.order, 10) || 0);
        }
        const indexes: number[] = items.map((_item: HTMLElement, index: number) => index);
        indexes.sort((a: number, b: number) => (orders[a as number] - orders[b as number]) || (a - b));
        const rows: string[] = [];
        let contentRow: number = 0;
        for (let r: number = 0; r < indexes.length; r++) {
            const item: HTMLElement = items[indexes[r as number]];
            item.style.gridRow = String(r + 1);
            this.gridItems.push(item);
            if (item === content) {
                contentRow = r + 1;
                rows.push('minmax(0, 1fr)');
            } else {
                rows.push('auto');
            }
        }
        container.style.gridTemplateRows = rows.join(' ');
        if (this.sidebarHost) {
            this.sidebarHost.style.gridRow = contentRow ? String(contentRow) : '';
        }
    }

    private resetGridItems(): void {
        for (const item of this.gridItems) {
            item.style.gridRow = '';
        }
        this.gridItems = [];
    }

    // ── Observers ──────────────────────────────────────────────────────

    /* Re-picks the layout when the editor or the toolbar changes size while the sidebar is open. */
    private wireObservers(): void {
        this.unwireObservers();
        window.addEventListener('resize', this.layoutHandler);
        if (typeof ResizeObserver !== 'undefined' && this.element) {
            this.sizeObserver = new ResizeObserver(this.sizeHandler);
            this.sizeObserver.observe(this.element);
        }
        if (this.appliedLayout === 'Floating') {
            window.addEventListener('scroll', this.floatingScrollHandler, true);
            this.refreshFloatingPosition();
        }
        if (typeof ResizeObserver !== 'undefined') {
            this.resizeObserver = new ResizeObserver(this.layoutHandler);
            this.resizeObserver.observe(this.parent.element);
            if (this.parent.toolbarModule && this.parent.toolbarModule.wrapperElement) {
                this.resizeObserver.observe(this.parent.toolbarModule.wrapperElement);
            }
        }
    }

    private unwireObservers(): void {
        window.removeEventListener('resize', this.layoutHandler);
        window.removeEventListener('scroll', this.floatingScrollHandler, true);
        if (this.sizeObserver) {
            this.sizeObserver.disconnect();
            this.sizeObserver = null;
        }
        if (this.sizeFrame !== null) {
            cancelAnimationFrame(this.sizeFrame);
            this.sizeFrame = null;
        }
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        if (this.layoutFrame !== null) {
            cancelAnimationFrame(this.layoutFrame);
            this.layoutFrame = null;
        }
    }

    private scheduleLayout(): void {
        if (!this.isOpenState || this.layoutFrame !== null) {
            return;
        }
        this.layoutFrame = requestAnimationFrame(() => {
            this.layoutFrame = null;
            if (this.isOpenState) {
                this.refresh();
            }
        });
    }

    /* A feature added or removed a child of the editor container (for example the counter footer). */
    private onContainerMutation(): void {
        const mode: SidebarMode | null = this.appliedLayout;
        if (mode && mode !== 'Floating') {
            this.placeGridItems();
        } else if (mode === 'Floating') {
            this.refreshFloatingPosition();
        }
    }

    // ── User interaction ───────────────────────────────────────────────

    /**
     * Handles the close button click event.
     *
     * @returns {void}
     *
     * @hidden
     */
    private onCloseClick(): void {
        if (this.isRecreatingSidebar) {
            return;
        }
        this.hide();
    }

    private onKeyDown(e: KeyboardEvent): void {
        if (e.key === 'Escape' && !e.defaultPrevented) {
            e.preventDefault();
            this.hide();
        }
    }

    // ── Helpers ────────────────────────────────────────────────────────

    /*
     * Runs a call into the ej2 Sidebar and puts back the inline style and classes of the elements it
     * may write to: the global `.e-main-content` (when it is not part of the sidebar) and the other
     * children of the sidebar host.
     */
    private protectExternalContent(action: () => void): void {
        const doc: Document = this.parent.element.ownerDocument;
        const elements: HTMLElement[] = [];

        const addElement: (element: HTMLElement | null) => void = (element: HTMLElement | null): void => {
            if (element && element !== this.host && elements.indexOf(element) < 0) {
                elements.push(element);
            }
        };

        // Protect external main content from EJ2 Sidebar layout modifications.
        const main: HTMLElement = doc.querySelector(SELECTOR_MAIN_CONTENT) as HTMLElement;

        if (main && !(this.element && this.element.contains(main))) {
            addElement(main);
        }

        const host: HTMLElement = this.host || (this.element ? this.element.parentElement : null);

        if (host && host !== doc.body) {
            for (let i: number = 0; i < host.children.length; i++) {
                const child: HTMLElement = host.children[i as number] as HTMLElement;

                if (child !== this.element) {
                    addElement(child);
                }
            }
        }

        const snapshots: ElementSnapshot[] = elements.map((element: HTMLElement) => ({
            element: element,
            style: element.getAttribute('style'),
            className: element.className
        }));

        try {
            action();
        } finally {
            for (const snapshot of snapshots) {
                if (snapshot.style === null) {
                    snapshot.element.removeAttribute('style');
                } else {
                    snapshot.element.style.cssText = snapshot.style;
                }

                snapshot.element.className = snapshot.className;
            }
        }
    }

    private resolveHost(): HTMLElement {
        return this.layoutMode === 'Floating'
            ? this.getFloatingHost()
            : this.getSidebarHost();
    }

    /*
     * Element the ej2 Sidebar targets in the content-area layouts: a child of the editor container,
     * right after the content container. It is not the content container itself, because the ej2
     * Sidebar inserts itself as the first child of its target, and the headless editor styles the
     * first child of the content container as the editable area.
     */
    private getSidebarHost(): HTMLElement {
        const container: HTMLElement = this.parent.rootElement;
        if (!this.sidebarHost) {
            this.sidebarHost = this.parent.createElement('div', { className: CLS.CLS_RTE_SIDEBAR_HOST });
        }
        if (container && this.sidebarHost.parentElement !== container) {
            const content: HTMLElement = this.getContentContainer();
            container.insertBefore(this.sidebarHost, content ? content.nextSibling : null);
        }
        return this.sidebarHost;
    }

    /**
     * Returns the host used by Floating mode.
     * The host is appended directly to the document body.
     *
     * @returns {HTMLElement} The floating host element.
     *
     * @hidden
     */
    private getFloatingHost(): HTMLElement {
        const doc: Document = this.parent.element.ownerDocument;

        if (!this.floatingHost) {
            this.floatingHost = doc.createElement('div');
            this.floatingHost.className = 'e-rte-ui-sidebar-floating-host';
        }

        if (this.floatingHost.parentElement !== doc.body) {
            doc.body.appendChild(this.floatingHost);
        }

        return this.floatingHost;
    }

    private getContentContainer(): HTMLElement | null {
        const container: HTMLElement = this.parent.rootElement;
        if (container) {
            for (let i: number = 0; i < container.children.length; i++) {
                const child: HTMLElement = container.children[i as number] as HTMLElement;
                if (child.classList.contains(CLS_CONTENT_CONTAINER)) {
                    return child;
                }
            }
        }
        return null;
    }

    private getPosition(): string {
        const settings: SidebarSettingsModel = this.parent.sidebarSettings || {};
        return settings.position === 'Left' ? 'Left' : 'Right';
    }

    /* `true` when the sidebar sits at the inline start of the grid (left in LTR). */
    private isAtStart(): boolean {
        return (this.getPosition() === 'Left') !== !!this.parent.enableRtl;
    }

    private getWidth(): string {
        const settings: SidebarSettingsModel = this.parent.sidebarSettings || {};
        const width: string | number = settings.width;
        return isNOU(width) || width === '' ? DEFAULT_WIDTH : formatUnit(width);
    }

    private getMinHeight(): number {
        const settings: SidebarSettingsModel = this.parent.sidebarSettings || {};
        return this.getNumber(settings.minHeight, DEFAULT_MIN_HEIGHT);
    }

    private getZIndex(): number {
        const settings: SidebarSettingsModel = this.parent.sidebarSettings || {};
        const value: number = parseInt(String(settings.zIndex), 10);
        return isNaN(value) ? DEFAULT_Z_INDEX : value;
    }

    private getNumber(value: unknown, fallback: number): number {
        const num: number = typeof value === 'number' ? value : parseFloat(value as string);
        return isNaN(num) || num < 0 ? fallback : num;
    }

    private resolvePanelId(panelId?: string): string | null {
        if (!isNOU(panelId)) {
            return this.getEntry(panelId) ? panelId : null;
        }
        if (this.activePanelId && this.getEntry(this.activePanelId)) {
            return this.activePanelId;
        }
        return this.panels.length ? this.panels[0].panel.id : null;
    }

    private getEntry(panelId: string | null): SidebarPanelEntry | null {
        if (isNOU(panelId)) {
            return null;
        }
        for (const entry of this.panels) {
            if (entry.panel.id === panelId) {
                return entry;
            }
        }
        return null;
    }

    private getPanelDomId(panelId: string): string {
        return this.id + '_' + String(panelId).replace(/[^A-Za-z0-9_-]/g, '_');
    }

    private notifyState(): void {
        if (this.parent && !this.parent.isDestroyed) {
            this.parent.notify(events.sidebarStateChanged, {
                isOpen: this.isOpenState,
                panelId: this.getActivePanelId(),
                mode: this.getMode(),
                view: this.getView()
            });
        }
    }
}
