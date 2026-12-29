/**
 * Toolbar renderer.
 *
 * Manages the EJ2 Toolbar instance and all nested toolbar items
 * (button, dropdown, splitButton, colorPicker, template).
 *
 * Per spec §26: Items with missing feature modules remain visible-but-disabled.
 * They are never skipped from rendering.
 */

import { ClickEventArgs, Toolbar as EJ2Toolbar, ItemModel } from '@syncfusion/ej2-navigations';
import { DropDownButton, MenuEventArgs, BeforeOpenCloseMenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { SplitButton } from '@syncfusion/ej2-splitbuttons';
import { ColorPicker, ColorPickerModel, PaletteTileEventArgs } from '@syncfusion/ej2-inputs';
import { Tooltip } from '@syncfusion/ej2-popups';
import { ToolbarItem, ToolbarType, ToolbarPosition } from '../../richtexteditor-ui/model';
import { NumberFormatListItem, BulletFormatListItem, BulletFormatList, BulletFormatLists, NumberFormatLists, NumberFormatList } from '../../richtexteditor-ui/model/list-settings';
import { RichTextEditorUI } from '../../richtexteditor-ui/index';
import { FontColorModel, BackgroundColorModel } from '../../richtexteditor-ui/model/color-picker-settings-model';
import { ColorPickerType, DEFAULT_BGCOLOR_PRESETS, DEFAULT_FONTCOLOR_PRESETS } from '../../richtexteditor-ui/model/color-picker.types';
import { CLS_OVERLAY } from '../classes';
import { addClass, Browser, createElement, detach } from '@syncfusion/ej2-base';
import { FormattingState } from './toolbar-status-updater';
import * as classes from '../classes';
import { IColorPickerEventArgs } from '../toolbar-interface';
import { ToolbarItemClickedEventArgs } from '../../richtexteditor-ui/model/toolbar-settings';
import * as events from '../../common/constant';



/**
 * Renders the EJ2 Toolbar and all nested controls for toolbar items.
 */
export class ToolbarRenderer {

    /** Map of item ID → nested EJ2 instance (for dropdown, splitButton, colorPicker items) */
    private nestedItems: { [itemId: string]: NestedItemInstance };

    /** Map of item ID → root HTMLElement for show/hide/enable/disable */
    private itemElements: { [itemId: string]: HTMLElement };

    /** Map of item ID → EJ2 Tooltip instance for the corresponding item */
    private tooltips: { [itemId: string]: Tooltip };

    /** A single, shared EJ2 Tooltip instance used to show all toolbar item tooltips via a CSS selector */
    private sharedTooltip: Tooltip | null;

    /** The host element for the toolbar */
    private hostElement: HTMLElement | null;

    /** A reference back to the action handler, needed for delayed wiring */
    private actionHandler: IActionHandler | null;

    /** Optional callback invoked before a toolbar popup opens to sync state. */
    private popupSync: ToolbarPopupSync | null;

    /** The EJ2 Toolbar instance */
    public ej2Toolbar: EJ2Toolbar | null;
    /** Items in the toolbar, kept current by addItem and removeItem. */
    private renderedItems: ToolbarItemModel[] = [];

    /** The parent RTE instance */
    public parent: RichTextEditorUI;

    /** Whether the toolbar is positioned at the bottom (drives tooltip position) */
    private isBottomToolbar: boolean | null;

    /** Quick toolbar context (null for main toolbar, 'Image'/'Table'/'Link' for quick toolbars) */
    private toolbarContext: 'Image' | 'Audio' | 'Video' | 'Table' | 'Link' | 'Text' | null;

    /** Whether the renderer currently owns a live EJ2 toolbar instance. */
    public isRendered: boolean;

    /** Active-state CSS class applied to a toolbar item when its format is active. */
    public static readonly ACTIVE_CLASS: string = 'e-active';

    /** Disabled CSS class */
    private static DISABLED_CLASS: string = 'e-disabled';

    constructor(parent: RichTextEditorUI, position?: ToolbarPosition) {
        this.nestedItems = {};
        this.itemElements = {};
        this.tooltips = {};
        this.sharedTooltip = null;
        this.hostElement = null;
        this.ej2Toolbar = null;
        this.actionHandler = null;
        this.popupSync = null;
        this.toolbarContext = null;
        this.parent = parent;
        this.isBottomToolbar = (position === 'Bottom');
        this.isRendered = false;
    }

    /*
     * Renders the toolbar onto the given element.
     *
     * @param element - Host element to render the toolbar into
     * @param items - Normalized toolbar items
     * @param actionHandler - Handler for toolbar item interactions
     * @param type - Toolbar display type to map to EJ2 overflowMode
     * @param popupSync - Optional callback for popup state synchronization.
     */
    public render(
        element: HTMLElement,
        items: ToolbarItemModel[],
        actionHandler: IActionHandler,
        type: ToolbarType,
        popupSync: ToolbarPopupSync | null = null,
        toolbarContext: 'Image' | 'Audio' | 'Video' | 'Table' | 'Link' | 'Text' | null = null
    ): void {
        this.hostElement = element;
        this.actionHandler = actionHandler;
        this.popupSync = popupSync;
        this.toolbarContext = toolbarContext;
        this.renderedItems = items.slice();
        const toolbarItems: ItemModel[] = this.buildToolbarItems(items, actionHandler);
        this.ej2Toolbar = new EJ2Toolbar({
            items: toolbarItems,
            overflowMode: this.mapToolbarTypeToOverflowMode(type),
            width: '100%',
            enableRtl: this.parent.enableRtl,
            cssClass: classes.CLS_TOOLBAR + ' ' + classes.CLS_EDITOR_ELEMENTS,
            clicked: (args: ClickEventArgs): void => {
                if (!args.item) {
                    return;
                }
                const clickedItem: ToolbarItemModel | undefined = this.renderedItems.find(
                    (item: ToolbarItemModel) => item.id === args.item.id
                );
                const eventArgs: ToolbarItemClickedEventArgs = {
                    item: clickedItem,
                    event: args.originalEvent
                };
                if (this.parent.toolbarSettings.itemClicked) {
                    this.parent.toolbarSettings.itemClicked.call(this.parent, eventArgs);
                }
            }
        });
        this.ej2Toolbar.appendTo(element);

        /* Mount nested controls and collect toolbar item references. */
        this.collectItemElements(items, actionHandler);

        // Initialize a single shared Tooltip instance for the whole toolbar.
        // Per spec: must be called once after the toolbar (and all items) are rendered.
        this.initTooltips();
        this.isRendered = true;
    }

    // Refresh Toolbar
    public refreshOverflow(): void {
        this.ej2Toolbar.refreshOverflow();
    }

    /**
     * Returns the quick toolbar this renderer belongs to, or null for the main toolbar.
     *
     * @returns {'Image' | 'Audio' | 'Video' | 'Table' | 'Link' | 'Text' | null} The owning toolbar context.
     * @hidden
     */
    public getToolbarContext(): 'Image' | 'Audio' | 'Video' | 'Table' | 'Link' | 'Text' | null {
        return this.toolbarContext;
    }

    /*
     * Destroys popup-owning nested toolbar controls so they can be recreated
     * later with fresh popup positioning state.
     *
     * @returns {void}
     */
    public resetQuickPopupNestedItems(): void {
        if (!this.isRendered) {
            return;
        }
        const nestedIds: string[] = Object.keys(this.nestedItems);
        for (let i: number = 0; i < nestedIds.length; i++) {
            const id: string = nestedIds[i as number];
            const inst: NestedItemInstance = this.nestedItems[id as string];
            if (inst instanceof DropDownButton || inst instanceof SplitButton || inst instanceof ColorPicker) {
                inst.destroy();
                delete this.nestedItems[id as string];
                this.cleanupQuickPopupHost(id);
            }
        }
    }

    /*
     * Recreates popup-owning nested controls that were previously reset.
     *
     * @param {ToolbarItemModel[]} items - Normalized toolbar items
     * @param {IActionHandler} actionHandler - Toolbar action handler
     * @returns {void}
     */
    public ensureQuickPopupNestedItems(items: ToolbarItemModel[], actionHandler: IActionHandler): void {
        if (!this.isRendered || !this.hostElement) {
            return;
        }
        for (let i: number = 0; i < items.length; i++) {
            const item: ToolbarItemModel = items[i as number];
            if (!this.isQuickPopupNestedControl(item.controlType) || this.nestedItems[item.id as string]) {
                continue;
            }
            const slotEl: HTMLElement | null = this.resolveItemElement(item.id);
            if (!slotEl) {
                continue;
            }
            this.prepareQuickPopupHost(item, slotEl);
            this.renderNestedControl(item, actionHandler);
            this.itemElements[item.id] = slotEl;
        }
    }

    /*
     * Maps the toolbar type to the corresponding EJ2 overflow mode.
     * `Auto` is resolved based on the device state.
     */
    private mapToolbarTypeToOverflowMode(type: ToolbarType): 'Scrollable' | 'Popup' | 'MultiRow' | 'Extended' {
        const resolved: ToolbarType = this.resolveToolbarType(type, !!(Browser && Browser.isDevice));
        switch (resolved) {
        case 'Expanded':
            return 'Extended';
        case 'MultiRow':
            return 'MultiRow';
        case 'Scrollable':
        default:
            return 'Scrollable';
        }
    }

    /*
     * Maps `Auto` toolbar type to `Expanded` or `Scrollable`
     * based on the device state.
     */
    private resolveToolbarType(type: ToolbarType, isDevice: boolean): ToolbarType {
        if (type === 'Auto') {
            return isDevice ? 'Scrollable' : 'Expanded';
        }
        return type;
    }

    /*
     * Sets or clears the popup sync callback.
     */
    public setPopupSync(sync: ToolbarPopupSync | null): void {
        this.popupSync = sync;
    }

    /*
     * Adds an item to the toolbar at the given index.
     *
     * @param item - Normalized item to add
     * @param index - Insertion position (default: end)
     */
    public addItem(item: ToolbarItemModel, index?: number): void {
        const parentId: string| undefined = this.hostElement?.parentElement?.id?.replace(/_wrapper$/, '');
        item.id = `${parentId}_${item.id}`;
        // Same model as the initial render, so the added item gets its click binding and slot.
        const toolbarItem: ItemModel = this.toToolbarItemModel(item, this.actionHandler);
        const insertIndex: number = (index !== undefined) ? index : -1;
        if (this.renderedItems) {
            this.renderedItems.splice(insertIndex >= 0 ? insertIndex : this.renderedItems.length, 0, item);
        }
        if (this.ej2Toolbar) {
            if (insertIndex >= 0) {
                this.ej2Toolbar.addItems([toolbarItem], insertIndex);
            } else {
                this.ej2Toolbar.addItems([toolbarItem]);
            }
        }
        if (item.controlType !== 'button' && item.controlType !== 'template' && item.controlType !== 'separator' && this.actionHandler) {
            this.renderNestedControl(item, this.actionHandler);
        }
        const el: HTMLElement | null = this.resolveItemElement(item.id);
        if (el) {
            this.itemElements[item.id] = el;
            if (item.shortcut) {
                el.setAttribute('aria-keyshortcuts', item.shortcut);
            }
        }
        // Ensure the shared tooltip is live (idempotent — no-op if already initialized).
        this.initTooltips();
    }

    /**
     * Removes an item from the toolbar, destroying any nested EJ2 instance.
     *
     * @param {string} itemId - The stable item ID to remove
     * @param {number} position - Toolbar position of the item; used for items without an id-derived element (separators)
     * @returns {void}
     * @private
     */
    public removeItem(itemId: string, position: number = -1): void {
        if (this.renderedItems) {
            this.renderedItems = this.renderedItems.filter((item: ToolbarItemModel) => item.id !== itemId);
        }
        const el: HTMLElement | undefined = this.itemElements[itemId as string];
        if (!el && position >= 0 && this.ej2Toolbar) {
            this.ej2Toolbar.removeItems(position);
            return;
        }
        if (el) {
            // Destroy nested instance if present
            const nested: NestedItemInstance = this.nestedItems[itemId as string];
            if (nested) {
                if (nested instanceof EJ2Toolbar || nested instanceof DropDownButton ||
                    nested instanceof SplitButton || nested instanceof ColorPicker) {
                    nested.destroy();
                }
                delete this.nestedItems[itemId as string];
            }
            // Destroy tooltip if present
            this.destroyTooltip(itemId);
            // Remove the element from the toolbar
            if (this.ej2Toolbar) {
                this.ej2Toolbar.removeItems(el);
            }
            delete this.itemElements[itemId as string];
        }
    }

    /*
     * Returns the toolbar item element for the given ID.
     *
     * @param itemId - The stable item ID (built-in name like 'Bold' or full id)
     * @returns {HTMLElement | null} The toolbar item element, or null if not present
     */
    public getItemElement(itemId: string): HTMLElement | null {
        const cached: HTMLElement | undefined = this.itemElements[itemId as string];
        if (cached && this.hostElement && this.hostElement.contains(cached)) {
            return cached;
        }
        return this.resolveLiveItem(itemId);
    }

    public getFontNameDropdownWidth(): string {
        return this.parent.fontFamily.width;
    }

    /**
     * Updates the icon and the tooltip of a rendered toolbar item.
     *
     * The shared tooltip reads its content from the `data-content` attribute
     * once the item has been hovered, because the tooltip moves `title` to
     * `data-content` and clears `title`. Both attributes are therefore kept in
     * sync, so the tooltip shows the new text whether the item was hovered
     * before the update or not.
     *
     * The tooltip text of a built-in item is the label and the shortcut, as in
     * `Bold (Ctrl+B)`. The shortcut hint is passed in, because the hint of an
     * item can differ per state: the item that enters full screen shows the
     * shortcut that enters it, the item that leaves full screen shows the key
     * that leaves it.
     *
     * @param {string} itemName - The built-in item name or the full item id
     * @param {string | null} iconCss - The icon classes to apply, or null to keep the current icon
     * @param {string} tooltipText - The tooltip text and accessible name
     * @param {string | null} shortcutHint - The shortcut hint to show, or null to keep the hint of the item
     * @hidden
     * @returns {void}
     */
    public updateItemIconAndTooltip(
        itemName: string, iconCss: string | null, tooltipText: string, shortcutHint?: string | null): void {
        const element: HTMLElement | null = this.getItemElement(itemName);
        if (!element) {
            return;
        }
        if (iconCss) {
            const iconElement: HTMLElement | null = element.querySelector('.e-btn-icon') as HTMLElement | null;
            if (iconElement) {
                const iconClasses: string[] = iconCss.split(/\s+/).filter((name: string): boolean => name.length > 0);
                iconElement.classList.remove('e-maximize', 'e-minimize');
                iconClasses.forEach((name: string): void => {
                    iconElement.classList.add(name);
                });
            }
        }
        const text: string = this.buildTooltipText(element, tooltipText, shortcutHint);
        element.setAttribute('title', text);
        // The tooltip reads `data-content` once it has shown the item, so it has
        // to be updated as well or the old text stays visible.
        element.setAttribute('data-content', text);
        const button: HTMLElement | null = element.querySelector('button') as HTMLElement | null;
        if (button) {
            button.setAttribute('aria-label', text);
        }
    }

    /*
     * Builds the tooltip text of an item from its label and its shortcut hint.
     *
     * The tooltip of a built-in item is the label followed by the shortcut, as
     * in `Bold (Ctrl+B)`. The hint is taken from the caller when it is given.
     * Otherwise the hint that is already part of the rendered tooltip text is
     * kept, so an update that does not change the shortcut keeps it.
     *
     * @param element - The toolbar item element.
     * @param label - The new label of the item.
     * @param shortcutHint - The shortcut hint to show, or null to keep the hint of the item.
     * @returns The tooltip text with the shortcut hint.
     */
    private buildTooltipText(element: HTMLElement, label: string, shortcutHint?: string | null): string {
        if (shortcutHint) {
            return label + ' (' + shortcutHint + ')';
        }
        const current: string | null = element.getAttribute('data-content') || element.getAttribute('title');
        if (!current) {
            return label;
        }
        const match: RegExpMatchArray | null = current.match(/^(.*)\s\(([^()]*)\)$/);
        if (!match) {
            return label;
        }
        return label + ' (' + match[2] + ')';
    }

    /*
     * Resolves a toolbar item element by name or ID.
     *
     * @param {string} itemName - The id or built-in name (case-sensitive)
     * @returns {HTMLElement | null} The live `.e-toolbar-item` element, or null
     */
    public resolveLiveItem(itemName: string): HTMLElement | null {
        if (!this.hostElement) {
            return null;
        }

        /* 1) Exact-id cache hit. */
        const cached: HTMLElement | undefined = this.itemElements[itemName as string];
        if (cached && this.hostElement.contains(cached)) {
            return cached;
        }

        /* 2) Cache suffix match (built-in name -> 'rte_Bold'). */
        const ids: string[] = Object.keys(this.itemElements);
        const suffix: string = '_' + itemName;
        for (let i: number = 0; i < ids.length; i++) {
            const key: string = ids[i as number];
            if (key === itemName || key.endsWith(suffix)) {
                const el: HTMLElement | undefined = this.itemElements[key as string];
                if (el && this.hostElement.contains(el)) {
                    return el;
                }
            }
        }
        return null;
    }

    /*
     * Escapes an ID for safe use in a CSS selector.
     *
     * @param {string} value - The unescaped id
     * @returns {string} The escaped selector fragment
     */
    private escapeSelector(value: string): string {
        if (typeof (CSS as { escape?: (s: string) => string }) !== 'undefined' &&
            typeof (CSS as { escape?: (s: string) => string }).escape === 'function') {
            return (CSS as { escape: (s: string) => string }).escape(value);
        }
        // Manual fallback for environments without CSS.escape
        return value.replace(/([!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, '\\$1');
    }

    /*
     * Returns the DropDownButton nested control for the given item id. Tries the
     * live DOM first (most reliable), then falls back to the cache.
     *
     * @param {string} itemId - The toolbar item id (the prefixed or unprefixed built-in name)
     * @returns {DropDownButton | null} The nested DropDownButton, or null
     */
    public getDropDown(itemId: string): DropDownButton | null {
        return this.findNestedByName<DropDownButton>(itemId, 'e-dropdown-btn');
    }

    /*
     * Returns the SplitButton nested control for the given item id.
     *
     * @param {string} itemId - The item id
     * @returns {SplitButton | null} The nested SplitButton, or null
     */
    public getSplitButton(itemId: string): SplitButton | null {
        return this.findNestedByName<SplitButton>(itemId, 'e-split-btn');
    }

    /*
     * Returns the ColorPicker nested control for the given item id.
     *
     * @param {string} itemId - The item id
     * @returns {ColorPicker | null} The nested ColorPicker, or null
     */
    public getColorPicker(itemId: string): ColorPicker | null {
        return this.findNestedByName<ColorPicker>(itemId, 'e-colorpicker-wrapper');
    }

    /**
     * Finds a nested EJ2 control by item ID.
     *
     * @param {string} itemId - Full or built-in item ID
     * @param {string} markerClass - EJ2 marker class
     * @returns {T | null} Matching control instance
     */
    private findNestedByName<T>(itemId: string, markerClass: string): T | null {
        /* 1) Exact id in the cache. */
        const cached: NestedItemInstance | undefined = this.nestedItems[itemId as string];
        if (cached) {
            return cached as unknown as T;
        }
        /* 2) Suffix match in the cache. itemId is always a built-in literal here,
         *    never user input — eslint-safe to index with bracket notation. */
        const suffix: string = '_' + itemId;
        const keys: string[] = Object.keys(this.nestedItems);
        for (let i: number = 0; i < keys.length; i++) {
            const k: string = keys[i as number];
            if (k === itemId || k.endsWith(suffix)) {
                const inst: NestedItemInstance | undefined = this.nestedItems[k as string];
                if (inst) {
                    return inst as unknown as T;
                }
            }
        }
        return null;
    }

    /*
     * Returns the item elements map (id -> HTMLElement). Used by status updaters.
     *
     * @returns {{ [itemId: string]: HTMLElement }} The item elements map
     */
    public getItemElements(): { [itemId: string]: HTMLElement } {
        return this.itemElements;
    }

    /*
     * Destroys the renderer, all nested EJ2 instances, and the EJ2 toolbar.
     */
    public destroy(): void {
        // Clear the popup sync callback before destroy.
        this.popupSync = null;
        const nestedIds: string[] = Object.keys(this.nestedItems);
        for (let i: number = 0; i < nestedIds.length; i++) {
            const id: string = nestedIds[i as number];
            const inst: NestedItemInstance = this.nestedItems[id as string];
            if (inst instanceof EJ2Toolbar || inst instanceof DropDownButton ||
                inst instanceof SplitButton || inst instanceof ColorPicker) {
                inst.destroy();
            }
        }
        this.nestedItems = {};
        this.itemElements = {};

        // Destroy the shared tooltip (single instance for the whole toolbar)
        this.destroySharedTooltip();
        this.tooltips = {};

        if (this.ej2Toolbar) {
            this.ej2Toolbar.destroy();
            if (this.ej2Toolbar.element) {
                const tbWrapper: HTMLElement = this.ej2Toolbar.element;
                const tbElement: HTMLElement = tbWrapper.parentElement as HTMLElement;
                if (tbWrapper && tbWrapper.classList.contains('e-rte-ui-toolbar')) {
                    detach(tbWrapper);
                }
                if (tbElement && tbElement.classList.contains('e-rte-ui-toolbar-wrapper')) {
                    detach(tbElement);
                }
            }
            this.ej2Toolbar = null;
        }
        this.hostElement = null;
        this.actionHandler = null;
        this.isRendered = false;
        this.isBottomToolbar = null;
    }

    /*
     * Builds the flat ItemModel array for the initial Toolbar render.
     * Complex toolbar items (dropdown, splitButton, colorPicker) use 'Input' type
     * so the Toolbar reserves a slot for the nested instance.
     */
    private buildToolbarItems(items: ToolbarItemModel[], actionHandler: IActionHandler): ItemModel[] {
        const result: ItemModel[] = [];
        for (let i: number = 0; i < items.length; i++) {
            const item: ToolbarItemModel = items[i as number];
            const parentId: string| undefined = this.hostElement?.parentElement?.id?.replace(/_wrapper$/, '');
            item.id = `${parentId}_${item.id}`;
            result.push(this.toToolbarItemModel(item, actionHandler));
        }
        return result;
    }

    /*
     * Converts a normalized item to an EJ2 Toolbar ItemModel.
     * Button items get a direct click binding.
     * Complex items use 'Input' type so the toolbar preserves a container slot.
     */
    private toToolbarItemModel(item: ToolbarItemModel, actionHandler: IActionHandler): ItemModel {
        if (item.controlType === 'separator') {
            return { type: 'Separator' };
        }
        if (item.controlType === 'button') {
            // eslint-disable-next-line @typescript-eslint/no-this-alias
            const self: ToolbarRenderer = this;
            const capturedItem: ToolbarItemModel = item;
            const parent: RichTextEditorUI = this.parent;
            return {
                id: item.id,
                prefixIcon: item.toolbarItem.prefixIcon,
                tooltipText: item.toolbarItem.tooltipText,
                text: item.toolbarItem.text,
                type: 'Button',
                click: function (e: object): void {
                    self.actionHandler?.handleItemClick(capturedItem.id, capturedItem, e as Event, parent);
                }
            };
        }
        if (item.controlType === 'dropdown' || item.controlType === 'splitButton') {
            return {
                id: item.id,
                type: 'Input',
                template: `<button id="${item.id}"></button>`,
                tooltipText: item.toolbarItem.tooltipText
            };
        }
        if (item.controlType === 'colorPicker') {
            return {
                id: item.id,
                type: 'Input',
                template: `<span id="${item.id}"></span>`,
                tooltipText: item.toolbarItem.tooltipText
            };
        }
        return item;
    }

    /*
     * Renders the appropriate nested control for complex item types into the
     * 'Input' slot previously created in the Toolbar.
     *
     * Per spec §26: if control construction fails, the item stays visible-but-disabled
     * and emits a MISSING_FEATURE_MODULE diagnostic — never removed from the toolbar.
     */
    private renderNestedControl(item: ToolbarItemModel, actionHandler: IActionHandler): void {
        const slotEl: HTMLElement | null = this.resolveItemElement(item.id);
        if (!slotEl) {
            return;
        }
        try {
            if (item.controlType === 'dropdown') {
                this.renderDropDown(item, slotEl, actionHandler);
            } else if (item.controlType === 'splitButton') {
                this.renderSplitButton(item, slotEl, actionHandler);
            } else if (item.controlType === 'colorPicker') {
                this.renderColorPicker(item, slotEl, actionHandler);
            }
        } catch (e) {
            // Per spec §26: stay visible but disabled; emit diagnostic
            this.markMissingFeature(item, slotEl);
        }
    }

    private itemNameMap: { [key: string]: string } = {
        'fontcolor': 'Font Color',
        'backgroundcolor': 'Background Color',
        'formats': 'Formats',
        'alignments': 'Alignments',
        'callout': 'Callout',
        'bulletformatlist': 'Bullet Format List',
        'numberformatlist': 'Number Format List',
        'fontname': 'Font Name',
        'fontsize': 'Font Size',
        'lineheight': 'Line Height'
    };

    /**
     * Mutates the LineHeight dropdown's items in place so the renderer's
     * captured items array and the DropDownButton's items reference stay
     * in sync — required for the `select` event to find the custom
     * sub-item.
     *
     * @returns {void}
     */
    public syncLineHeightCustomItem(): void {
        const lineHeightConfig: { supportAllValues?: boolean; items?: { text?: string; value?: string }[] } | undefined =
            this.parent.lineHeight;
        if (!lineHeightConfig || !lineHeightConfig.supportAllValues) {
            return;
        }
        const state: FormattingState = this.parent.formattingStateService.getCurrentState();
        const current: string | null = state ? state.lineHeight : null;
        const ddb: DropDownButton = this.getDropDown('LineHeight');
        const baseItems: ActionItemModel[] = ddb.items as ActionItemModel[];
        const customId: string = 'CustomLineHeight';
        // Strip any previously-injected custom row.
        for (let i: number = baseItems.length - 1; i >= 0; i--) {
            if (baseItems[i as number].id === customId) {
                baseItems.splice(i, 1);
            }
        }
        // No active selection, or value matches a configured preset: keep the
        // dropdown as configured presets only.
        const needCustom: boolean = !!(current && current !== 'Default' && !lineHeightConfig.items.some(
            (it: { text?: string; value?: string }): boolean => it.value === current || it.text === current
        ));
        if (needCustom && current) {
            baseItems.push({
                id: customId,
                text: 'Custom: {0}'.replace('{0}', current),
                command: 'setLineHeight',
                value: { lineHeight: current }
            });
        }
        ddb.setProperties({ items: baseItems });
    }

    private setAriaLabel(dropDownElement: Element, itemName: string, popupElement?: Element): void {
        const displayLabel: string = this.itemNameMap[itemName.toLowerCase()] || itemName;
        if (dropDownElement) {
            const currentLabel: string = dropDownElement.getAttribute('aria-label') || '';
            const dropdownPlaceholders: string[] = ['', 'dropdownbutton'];
            const splitPlaceholders: string[] = ['', 'splitbutton', 'colorpicker'];
            if (dropdownPlaceholders.indexOf(currentLabel) !== -1) {
                const specialDropdownItems: Set<string> = new Set([
                    'backgroundcolor',
                    'fontcolor',
                    'bulletformatlist',
                    'numberformatlist'
                ]);
                const ariaLabel: string = specialDropdownItems.has(itemName.toLowerCase())
                    ? `More ${displayLabel} Options`
                    : `${displayLabel}`;
                dropDownElement.setAttribute('aria-label', ariaLabel);
            } else if (splitPlaceholders.indexOf(currentLabel) !== -1) {
                dropDownElement.setAttribute('aria-label', `${displayLabel}`);
            }
        }
        if (popupElement) {
            const currentPopupLabel: string = popupElement.getAttribute('aria-label') || '';
            const popupPlaceholders: string[] = ['', 'dropdown menu'];

            if (popupPlaceholders.indexOf(currentPopupLabel) !== -1) {
                popupElement.setAttribute('aria-label', `${displayLabel} Menu`);
            }
        }
    }

    /**
     * Replaces the captured items array with the lineHeight dropdown's
     * configured items when the user has supplied their own list, so the
     * dropdown shows only the configured presets.
     *
     * @param {ActionItemModel[]} capturedItems - The captured items to mutate in place
     * @returns {void}
     */
    private applyLineHeightItems(capturedItems: ActionItemModel[]): void {
        const configured: ActionItemModel[] = this.getLineHeightItems();
        capturedItems.length = 0;
        for (let i: number = 0; i < configured.length; i++) {
            capturedItems.push(configured[i as number]);
        }
    }

    /**
     * Returns the configured `lineHeight.items` in the shape the select handler runs.
     *
     * @returns {ActionItemModel[]} Items.
     * @private
     */
    public getLineHeightItems(): ActionItemModel[] {
        return (this.parent.lineHeight.items || []).map(
            (it: { text: string; id?: string; value?: string; command?: string }): ActionItemModel => ({
                id: it.id || it.value,
                text: it.text,
                command: it.command || 'setLineHeight',
                value: { lineHeight: it.value }
            })
        );
    }

    /**
     * Returns the dropdown items configured on the editor (`fontSize.items`,
     * `fontFamily.items`, `format.items`) in the shape the select handler runs,
     * or `null` for other dropdowns. An item that matches a built-in entry keeps
     * that entry's localized text and css class.
     *
     * @param {string} kind - Toolbar item name: `FontSize`, `FontName` or `Formats`.
     * @param {ActionItemModel[]} defaults - Built-in entries of the dropdown.
     * @returns {ActionItemModel[] | null} Items, or null.
     * @private
     */
    public getConfiguredItems(kind: string, defaults: ActionItemModel[]): ActionItemModel[] | null {
        type ConfiguredItem = { text: string; id?: string; value?: string; command?: string; cssClass?: string };
        let source: ConfiguredItem[] | undefined;
        let toValue: (item: ConfiguredItem) => unknown;
        let command: string;
        if (kind === 'FontSize') {
            source = this.parent.fontSize && this.parent.fontSize.items as ConfiguredItem[];
            command = 'setFontSize';
            toValue = (it: ConfiguredItem): unknown => ({ size: it.value || it.text });
        } else if (kind === 'FontName') {
            source = this.parent.fontFamily && this.parent.fontFamily.items as ConfiguredItem[];
            command = 'setFontFamily';
            toValue = (it: ConfiguredItem): unknown => ({ family: it.value || it.text });
        } else if (kind === 'Formats') {
            source = this.parent.format && this.parent.format.items as ConfiguredItem[];
            command = '';
            toValue = (): unknown => undefined;
        } else {
            return null;
        }
        if (!source || !Array.isArray(source) || source.length === 0) {
            return null;
        }
        return source.map((it: ConfiguredItem): ActionItemModel => {
            const value: unknown = toValue(it);
            const match: ActionItemModel & { cssClass?: string } = (defaults as (ActionItemModel & { cssClass?: string })[]).filter(
                (d: ActionItemModel) => kind === 'Formats'
                    ? (it.command ? d.command === it.command : (d.id === it.id || d.id === it.text))
                    : d.command === (it.command || command) && JSON.stringify(d.value) === JSON.stringify(value))[0];
            const itemCommand: string = it.command || (match ? match.command : command);
            // A configured entry that names a built-in entry (same text as its id) shows the localized text.
            const builtIn: boolean = !!match && it.text === match.id;
            const mapped: ActionItemModel & { cssClass?: string } = {
                id: it.id || (match ? match.id : it.text),
                text: builtIn ? match.text : it.text,
                command: itemCommand
            };
            if (value !== undefined) {
                mapped.value = value;
            }
            const css: string | undefined = it.cssClass || (match ? match.cssClass : undefined);
            if (css) {
                mapped.cssClass = css;
            }
            return mapped;
        });
    }

    /**
     * Applies the configured `width` of the font size, font family or format
     * dropdown to its button.
     *
     * @param {string} kind - Toolbar item name.
     * @param {HTMLElement} element - Dropdown button element.
     * @returns {void}
     * @private
     */
    public applyDropdownWidth(kind: string, element: HTMLElement): void {
        const model: { width?: string | number } | undefined = kind === 'FontSize' ? this.parent.fontSize
            : kind === 'FontName' ? this.parent.fontFamily : kind === 'Formats' ? this.parent.format : undefined;
        if (model && model.width !== undefined && model.width !== null && model.width !== '' && element) {
            element.style.width = typeof model.width === 'number' ? model.width + 'px' : String(model.width);
        }
    }

    /**
     * Runs before the lineHeight dropdown opens: syncs the custom sub-item
     * (when `supportAllValues` is enabled and the active selection carries
     * a non-preset value) into the dropdown's items array.
     *
     * @returns {void}
     */
    private onLineHeightDropdownBeforeOpen(): void {
        this.syncLineHeightCustomItem();
    }

    /*
     * Creates and appends a DropDownButton into the given slot element.
     */
    private renderDropDown(item: ToolbarItemModel, slotEl: HTMLElement, actionHandler: IActionHandler): void {
        const btn: HTMLButtonElement = slotEl.querySelector('button');
        btn.classList.add(classes.CLS_DROPDOWN_BTN);
        const css: string = classes.CLS_DROPDOWN_POPUP + ' ' + classes.CLS_EDITOR_ELEMENTS;
        const capturedId: string = item.id;
        const captureKind: string = item.source as string;
        // For LineHeight, the configured `lineHeight.items` overrides the
        // default items coming from the static config when set. When the
        // user has not configured items, the static default set is used.
        const capturedItems: ActionItemModel[] = item.toolbarItem.items.slice();
        if (captureKind === 'LineHeight') {
            this.applyLineHeightItems(capturedItems);
        } else {
            const configured: ActionItemModel[] | null = this.getConfiguredItems(captureKind, capturedItems);
            if (configured) {
                capturedItems.length = 0;
                for (let i: number = 0; i < configured.length; i++) {
                    capturedItems.push(configured[i as number]);
                }
            }
        }
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const selfRenderer: ToolbarRenderer = this;
        const parent: RichTextEditorUI = this.parent;
        const ddb: DropDownButton = new DropDownButton({
            content: capturedItems[0] && item.renderMode !== 'iconContent' ? this.dropdownContent(capturedItems[0].text, item) : '',
            cssClass: css,
            iconCss:
                item.renderMode === 'iconContent' && item.toolbarItem?.prefixIcon
                    ? item.toolbarItem.prefixIcon
                    : (item.toolbarItem?.prefixIcon &&
                        (item.toolbarItem.prefixIcon.includes('e-table-columns') || item.toolbarItem.prefixIcon.includes('e-table-rows') || item.toolbarItem.prefixIcon.includes('e-display') || item.toolbarItem.prefixIcon.includes('e-lineHeight'))
                        ? item.toolbarItem.prefixIcon
                        : (capturedItems[0] && item.renderMode === 'textContent' ? capturedItems[0].iconCss : '')),
            // EJ2 resolves select (including keyboard/focusout) by UL child index.
            // Reserve the children supplied by the table header decorator: one per switch plus the separator.
            items: captureKind === 'Row' ?
                [{ separator: true }, { separator: true }, { separator: true }, ...capturedItems] :
                captureKind === 'Column' ? [{ separator: true }, { separator: true }, ...capturedItems] : capturedItems,
            select: function (args: object): void {
                // Read the live items from the DropDownButton so any custom
                // sub-item added in beforeOpen is visible to enrichSelectArgs.
                const live: ActionItemModel[] = ddb.items as ActionItemModel[];
                actionHandler.handleSelect(capturedId, enrichSelectArgs(args, live));
            },
            beforeItemRender: this.beforeDropDownItemRender.bind(this),
            beforeOpen: (e: BeforeOpenCloseMenuEventArgs): void => {
                if (captureKind === 'LineHeight') {
                    selfRenderer.onLineHeightDropdownBeforeOpen();
                }
                // Read the latest popup sync callback for late-bound status updates.
                const sync: ToolbarPopupSync | null = selfRenderer.popupSync;
                const popupElement: HTMLElement = e.element as HTMLElement;
                if (sync) {
                    sync(captureKind, popupElement);
                }
                if (actionHandler && parent) {
                    actionHandler.hideTablePopup(parent, capturedId);
                    actionHandler.closeAllDialogsAndHideQuickToolbars(parent, selfRenderer.getToolbarContext());
                }
                if (captureKind === 'Row' || captureKind === 'Column') {
                    // Replace the rendered placeholders, not the ItemModels: the
                    // switch row and separator must retain these two item slots.
                    const reserved: number = captureKind === 'Row' ? 3 : 2;
                    for (let i: number = 0; i < reserved; i++) {
                        popupElement.removeChild(popupElement.children[0]);
                    }
                }
                // Notify the editor so that feature extensions can decorate the
                // popup (for example the Table header switches). The DropDownButton
                // passes the popup list element (`<ul>`) as `e.element`.
                selfRenderer.parent.notify(events.toolbarDropdownOpen, {
                    kind: captureKind,
                    popup: popupElement
                });
            },
            close: () => {
                this.parent.baseEditorCore.focusEditorView();
            }
        });
        ddb.appendTo(btn);
        if (captureKind === 'TrackChanges') {
            ddb.dropDown.viewPortElement = parent.element;
        }
        this.applyDropdownWidth(captureKind, ddb.element);
        const popupElement: HTMLElement = document.getElementById(ddb.element.id + '-popup');
        this.setAriaLabel(ddb.element, item.source as string, popupElement);
        this.nestedItems[item.id] = ddb;
    }

    /*
     * Creates and appends a SplitButton into the given slot element.
     */
    private renderSplitButton(item: ToolbarItemModel, slotEl: HTMLElement, actionHandler: IActionHandler): void {
        const btn: HTMLButtonElement = slotEl.querySelector('button');
        const capturedId: string = item.id;
        const capturedKind: string = item.source as string;
        const parent: RichTextEditorUI = this.parent;
        let capturedItems: ActionItemModel[] = item.toolbarItem.items || [];
        if (item.source === 'NumberFormatList' && this.parent.listSettings?.numberFormatListItems?.length ) {
            capturedItems = this.parent.listSettings.numberFormatListItems.map((listItem: NumberFormatListItem) => {
                if (typeof listItem !== 'string') {
                    return {
                        id: listItem.text,
                        text: listItem.text,
                        command: 'setListStyle',
                        value: {listType: listItem.listType}
                    } as ActionItemModel;
                }
                return NumberFormatLists.find((item: NumberFormatList) => item.listType === listItem) as unknown as ActionItemModel;
            });
        }
        if ( item.source === 'BulletFormatList' && this.parent.listSettings?.bulletFormatListItems?.length ) {
            capturedItems = this.parent.listSettings.bulletFormatListItems.map((listItem: BulletFormatListItem) => {
                if (typeof listItem !== 'string') {
                    return {
                        id: listItem.text,
                        text: listItem.text,
                        command: 'setListStyle',
                        value: {listType: listItem.listType}
                    } as ActionItemModel;
                }
                return BulletFormatLists.find((item: BulletFormatList) => item.listType === listItem) as unknown as ActionItemModel;
            });
        }
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const self: ToolbarRenderer = this;
        const capturedItem: ToolbarItemModel = item;
        const sb: SplitButton = new SplitButton({
            cssClass: classes.CLS_DROPDOWN_POPUP + ' ' + classes.CLS_DROPDOWN_BTN + ' ' + classes.CLS_EDITOR_ELEMENTS ,
            content: capturedItems[0].text && item.renderMode && item.renderMode === 'textContent' ? capturedItems[0].text : '',
            items: capturedItems,
            iconCss: capturedItems[0] && item.renderMode && item.renderMode === 'iconContent' ? item.toolbarItem.prefixIcon : '',
            click: function (e: object): void {
                if (actionHandler && parent) {
                    actionHandler.hideTablePopup(parent, capturedId);
                    actionHandler.closeAllDialogsAndHideQuickToolbars(parent, self.getToolbarContext());
                }
                if (self.actionHandler) {
                    self.actionHandler.handleItemClick(capturedId, capturedItem, e as Event, parent);
                }
            },
            select: function (args: object): void {
                actionHandler.handleSelect(capturedId, enrichSelectArgs(args, capturedItems));
            },
            beforeOpen: (e: BeforeOpenCloseMenuEventArgs): void => {
                // Read the current popup sync callback for late-bound updates.
                const sync: ToolbarPopupSync | null = self.popupSync;
                if (sync) {
                    sync(capturedKind, e && e.element ? e.element : null);
                }
                if (actionHandler && parent) {
                    actionHandler.hideTablePopup(parent, capturedId);
                    actionHandler.closeAllDialogsAndHideQuickToolbars(parent, self.getToolbarContext());
                }
            }
        });
        sb.appendTo(btn);
        const popupElement: HTMLElement = document.getElementById(sb.element.id + '_dropdownbtn-popup');
        this.setAriaLabel(sb.element, item.source as string, popupElement);
        this.setAriaLabel(sb.element.nextElementSibling as HTMLElement, item.source as string);
        this.nestedItems[item.id] = sb;
    }

    /*
     * Creates and appends a ColorPicker into the given slot element.
     */
    private renderColorPicker(item: ToolbarItemModel, slotEl: HTMLElement, actionHandler: IActionHandler): void {
        const colorPickerTypeName: string = item.editorColorPickerType || 'BackgroundColor';
        const colorPickerType: ColorPickerType = colorPickerTypeName.toLowerCase() === 'fontcolor' ? 'FontColor' : 'BackgroundColor';
        const capturedId: string = item.id;
        const editor: RichTextEditorUI = this.parent;
        /* `prefixIcon` is a string of one-or-more CSS classes. Splitting
         * on whitespace yields the class names. */
        const prefixIcon: string = item.toolbarItem.prefixIcon || '';
        const prefixClasses: string[] = prefixIcon.length > 0 ? prefixIcon.split(/\s+/) : [];
        const host: HTMLElement = this.getOrCreateColorPickerHost(slotEl, item.id);
        host.setAttribute('role', 'button');
        const cp: ColorPicker = this.createColorPicker(host, colorPickerType, {
            created: (): void => {
                const colorPickerDiv: HTMLElement = slotEl.querySelector('.e-colorpicker-wrapper') as HTMLElement;
                if (!colorPickerDiv) {
                    return;
                }
                colorPickerDiv.tabIndex = -1;
                const colorPickerElem: HTMLElement = colorPickerDiv.querySelector('.e-split-colorpicker') as HTMLElement;
                const spanEle: HTMLElement = createElement('span');
                if (prefixClasses.length > 0) {
                    spanEle.classList.add(...prefixClasses);
                }
                if (colorPickerElem) {
                    colorPickerElem.prepend(spanEle);
                }
            },
            change: (colorPickerArgs: IColorPickerEventArgs) => {
                const colorpickerValue: string = colorPickerArgs.currentValue.rgba;
                colorPickerArgs.item = {
                    command : item.command,
                    value: colorpickerValue
                };
                actionHandler.handleChange(capturedId, colorPickerArgs, editor);
            },
            beforeOpen: (): void => {
                if (actionHandler && editor) {
                    actionHandler.hideTablePopup(editor, capturedId);
                    actionHandler.closeAllDialogsAndHideQuickToolbars(editor, this.getToolbarContext());
                }
            }
        });
        const popupElement: HTMLElement = document.getElementById(cp.element.parentElement?.querySelectorAll('button')[1].id + '-popup');
        this.setAriaLabel(cp.element.parentElement?.querySelectorAll('button')[1] as HTMLElement, item.source as string, popupElement);
        this.setAriaLabel(cp.element.parentElement?.querySelectorAll('button')[0] as HTMLElement, item.source as string);
        this.nestedItems[item.id] = cp;
    }

    /**
     * Creates the Font Color / Background Color picker used by the toolbar items and by the
     * Cell Properties dialog, so every editor color picker shares one configuration.
     *
     * @param {HTMLElement} host - Element the picker is rendered into.
     * @param {ColorPickerType} type - Picker type.
     * @param {ColorPickerModel} options - Handlers (`created`, `change`, `beforeOpen`) and an optional initial `value`.
     * @returns {ColorPicker} The rendered picker.
     * @hidden
     */
    public createColorPicker(host: HTMLElement, type: ColorPickerType, options: ColorPickerModel): ColorPicker {
        const colorConfig: FontColorModel | BackgroundColorModel = this.resolveColorConfig(type, this.parent);
        const typeClass: string = type === 'FontColor' ? 'e-rte-ui-font-colorpicker' : 'e-rte-ui-background-colorpicker';
        const cp: ColorPicker = new ColorPicker({
            beforeTileRender: (args: PaletteTileEventArgs): void => {
                addClass([args.element], ['e-icons', 'e-custom-tile']);
            },
            cssClass: 'e-rte-ui-dropdown e-rte-ui-dropdown-popup ' + typeClass + ' ' + classes.CLS_EDITOR_ELEMENTS,
            value: colorConfig.default,
            mode: colorConfig.mode,
            columns: colorConfig.columns,
            presetColors: this.flattenPresetColors(colorConfig, type),
            showRecentColors: colorConfig.showRecentColors,
            modeSwitcher: colorConfig.modeSwitcher,
            showButtons: false,
            noColor: true,
            ...options
        });
        cp.appendTo(host);
        return cp;
    }

    private isQuickPopupNestedControl(controlType: ToolbarItemModel['controlType']): boolean {
        return controlType === 'dropdown' || controlType === 'splitButton' || controlType === 'colorPicker';
    }

    private cleanupQuickPopupHost(itemId: string): void {
        const slotEl: HTMLElement | null = this.resolveItemElement(itemId);
        if (!slotEl) {
            return;
        }
        this.removeTransientButtons(slotEl, itemId);
        const colorPickerWrapper: HTMLElement | null = slotEl.querySelector('.e-colorpicker-wrapper');
        if (colorPickerWrapper && colorPickerWrapper.parentNode) {
            colorPickerWrapper.parentNode.removeChild(colorPickerWrapper);
        }
        const colorPickerHost: HTMLElement | null = slotEl.querySelector('#' + this.escapeSelector(itemId));
        if (colorPickerHost) {
            colorPickerHost.innerHTML = '';
        }
    }

    private prepareQuickPopupHost(item: ToolbarItemModel, slotEl: HTMLElement): void {
        this.cleanupQuickPopupHost(item.id);
        if (item.controlType === 'colorPicker') {
            this.getOrCreateColorPickerHost(slotEl, item.id);
        }
    }

    private removeTransientButtons(slotEl: HTMLElement, itemId: string): void {
        const existingButton: HTMLElement | null = slotEl.querySelector('#' + this.escapeSelector(itemId + '_btn'));
        if (existingButton && existingButton.parentNode) {
            existingButton.parentNode.removeChild(existingButton);
        }
    }

    private getOrCreateColorPickerHost(slotEl: HTMLElement, itemId: string): HTMLElement {
        let host: HTMLElement | null = slotEl.querySelector('#' + this.escapeSelector(itemId));
        if (!host) {
            host = createElement('span', { id: itemId });
            slotEl.appendChild(host);
        }
        return host;
    }

    /**
     * Returns the color configuration for the specified picker type.
     *
     * @param {ColorPickerType} type - Picker type.
     * @param {RichTextEditor} editor - Parent editor instance.
     * @returns {FontColorModel | BackgroundColorModel} Resolved color settings.
     */
    private resolveColorConfig(type: ColorPickerType, editor: RichTextEditorUI): FontColorModel | BackgroundColorModel {
        return (type === 'FontColor' ? editor?.fontColor : editor?.backgroundColor) || {};
    }

    // eslint-disable-next-line valid-jsdoc
    /**
     * Returns preset colors for the EJ2 ColorPicker. The picker-type-specific
     * default (`DEFAULT_FONTCOLOR_PRESETS` or `DEFAULT_BGCOLOR_PRESETS`) is used
     * when no custom `preset` is configured on the model.
     *
     * @param {FontColorModel | BackgroundColorModel} config - Color configuration.
     * @param {ColorPickerType} type - Picker type used to pick the default preset.
     * @returns {{ [key: string]: string[] }} Preset colors.
     */
    private flattenPresetColors(
        config: FontColorModel | BackgroundColorModel,
        type: ColorPickerType
    ): { [key: string]: string[] } {
        if (config && config.preset) {
            return config.preset;
        }
        return type === 'FontColor' ? DEFAULT_FONTCOLOR_PRESETS : DEFAULT_BGCOLOR_PRESETS;
    }

    /**
     * Updates the existing color picker (font or background) configuration.
     *
     * @param {ColorPickerType} type - Which picker to update (`'FontColor'` or `'BackgroundColor'`).
     * @param {FontColorModel | BackgroundColorModel} newColor - New color settings.
     * @param {FontColorModel | BackgroundColorModel} oldColor - Previous settings (optional).
     * @returns {void}
     */
    public updateColor(type: ColorPickerType, newColor: FontColorModel | BackgroundColorModel,
                       oldColor?: FontColorModel | BackgroundColorModel): void {
        const picker: ColorPicker | null = this.getColorPicker(type);
        if (!picker || typeof (picker as { setProperties?: unknown }).setProperties !== 'function') {
            return;
        }
        const newColorMap: Record<string, unknown> = newColor as Record<string, unknown>;
        const oldColorMap: Record<string, unknown> | null = oldColor
            ? (oldColor as Record<string, unknown>)
            : null;
        for (const key of Object.keys(newColor)) {
            switch (key) {
            case 'default': {
                if ((newColor as FontColorModel).default !== undefined) {
                    (picker as { setProperties: (p: object) => void }).setProperties(
                        { value: (newColor as FontColorModel).default }
                    );
                }
                break;
            }
            case 'mode':
                (picker as unknown as { showButtons: boolean }).showButtons =
                        (newColor as FontColorModel).mode === 'Picker';
                (picker as { setProperties: (p: object) => void }).setProperties(
                    { mode: (newColor as FontColorModel).mode }
                );
                break;
            case 'columns':
                (picker as { setProperties: (p: object) => void }).setProperties(
                    { columns: (newColor as FontColorModel).columns }
                );
                break;
            case 'preset':
                (picker as { setProperties: (p: object) => void }).setProperties(
                    { presetColors: (newColor as FontColorModel).preset }
                );
                break;
            case 'modeSwitcher':
                (picker as { setProperties: (p: object) => void }).setProperties(
                    { modeSwitcher: (newColor as FontColorModel).modeSwitcher }
                );
                break;
            case 'showRecentColors':
                (picker as { setProperties: (p: object) => void }).setProperties(
                    { showRecentColors: (newColor as FontColorModel).showRecentColors }
                );
                break;
            }
        }
    }

    /*
     * Marks an item as having a missing feature module.
     * The item stays visible and disabled; a diagnostic code is reported.
     *
     * @param item - The item that failed to construct
     * @param slotEl - The DOM element for the item
     */
    private markMissingFeature(item: ToolbarItemModel, slotEl: HTMLElement): void {
        slotEl.setAttribute('aria-disabled', 'true');
        slotEl.classList.add(ToolbarRenderer.DISABLED_CLASS);
        slotEl.setAttribute('data-diagnostic', MISSING_FEATURE_MODULE);
        this.itemElements[item.id] = slotEl;
    }

    /*
     * Renders nested controls and caches toolbar item elements after mount.
     *
     * @param {ToolbarItemModel[]} items - Rendered toolbar items
     * @returns {void}
     */
    private collectItemElements(items: ToolbarItemModel[], actionHandler: IActionHandler): void {
        if (!this.hostElement || !this.actionHandler) {
            return;
        }
        for (let i: number = 0; i < items.length; i++) {
            const item: ToolbarItemModel = items[i as number];
            /* Separators have no id-derived slot; templates own their own DOM. */
            if (item.controlType === 'separator' || item.controlType === 'template') {
                continue;
            }
            /* Render nested EJ2 controls (dropdowns, split buttons, color pickers). */
            if (item.controlType !== 'button') {
                this.renderNestedControl(item, actionHandler);
            }
            const el: HTMLElement | null = this.resolveItemElement(item.id);
            if (el) {
                this.itemElements[item.id] = el;
                if (item.shortcut) {
                    el.setAttribute('aria-keyshortcuts', item.shortcut);
                }
                if (item.command === 'undo' || item.command === 'redo') {
                    el.classList.add(CLS_OVERLAY);
                }
            }
        }
    }

    /*
     * Resolves the toolbar item element for the given item ID.
     *
     * @param {string} itemId - Full item ID
     * @returns {HTMLElement | null}
     */
    private resolveItemElement(itemId: string): HTMLElement | null {
        if (!this.hostElement) {
            return null;
        }

        const inner: HTMLElement | null =
            this.hostElement.querySelector('#' + this.escapeSelector(itemId));

        return inner
            ? inner.closest('.e-toolbar-item') as HTMLElement
            : null;
    }

    /*
     * Initializes a single, shared EJ2 Tooltip for the entire toolbar.
     *
     * Per design: tooltip rendering happens once after items are rendered, not per-item.
     * The tooltip uses a CSS selector target so it works for all current and future
     * items that carry a native `title` attribute (which `findTooltipTarget` ensures
     * is set on every interactive toolbar item).
     *
     * Safe to call multiple times — destroys any prior shared instance first.
     */
    private initTooltips(): void {
        if (!this.parent || !this.hostElement) {
            return;
        }
        // Tear down any prior shared instance so we never leak Tooltip components.
        this.destroySharedTooltip();
        const tipHost: HTMLElement = this.hostElement.parentElement
            ? this.hostElement.parentElement
            : this.hostElement;
        this.sharedTooltip = new Tooltip({
            target: '#' + this.parent.element.id + '_toolbar_wrapper [title]',
            showTipPointer: true,
            openDelay: 400,
            opensOn: 'Hover',
            //cssClass: this.parent.getCssClass(),
            windowCollision: true,
            position: this.isBottomToolbar ? 'TopCenter' : 'BottomCenter'
        });
        this.sharedTooltip.appendTo(tipHost);
    }

    /*
     * Destroys the shared Tooltip instance, if any.
     */
    private destroySharedTooltip(): void {
        if (this.sharedTooltip) {
            this.sharedTooltip.destroy();
            this.sharedTooltip = null;
        }
    }

    /*
     * Destroys the tooltip instance for the given item ID, if any.
     *
     * @param itemId - The stable item ID whose tooltip should be removed
     */
    private destroyTooltip(itemId: string): void {
        const tip: Tooltip | undefined = this.tooltips[itemId as string];
        if (tip) {
            tip.destroy();
            delete this.tooltips[itemId as string];
        }
    }

    private beforeDropDownItemRender(args: MenuEventArgs): void {
        if (this.parent.readOnly || !this.parent.enabled) {
            return;
        }
        const item: any = args.item as any;
        if (item.cssClass) {
            addClass([args.element], item.cssClass);
        }
    }

    private dropdownContent(content: string, item: ToolbarItemModel): string {
        let renderContent: string = content;
        const ddbContentwidth: string = this.parent.fontFamily.width;
        if (item.renderMode && item.renderMode === 'customContent') {
            const commandName: string = item.command.toLowerCase();
            if (commandName === 'fontname') {
                renderContent = 'Font Name';
            } else {
                renderContent = 'Font Size';
            }
        }
        return ('<span class="e-rte-ui-dropdown-btn-text-wrapper" ' + ((item.command === 'fontName' && ddbContentwidth) ? 'style="width: ' + ddbContentwidth + '"' : '') + '>' +
            '<span class="e-rte-ui-dropdown-btn-text">' + renderContent + '</span></span>');
    }

    public enableToolbarItems(items: string | string[], isEnable: boolean): void {
        if (!this.ej2Toolbar) {
            return;
        }
        const itemList: string[] = Array.isArray(items) ? items : [items];
        for (let i: number = 0; i < itemList.length; i++) {
            const item: string = itemList[i as number];
            const itemElement: HTMLElement | null = this.getItemElement(item);
            if (itemElement) {
                this.ej2Toolbar.enableItems(itemElement, isEnable);
            }
        }
    }
}

/**
 * Adds command metadata to dropdown selection args.
 *
 * Looks up the selected sub-item and attaches its
 * command and value before forwarding the event.
 *
 * @param { object} args - Selection event args
 * @param { ActionItemModel[] } capturedItems - Available sub-items
 * @returns { an } Enriched event args
 */
function enrichSelectArgs(
    args: object,
    capturedItems: ActionItemModel[]
): { command?: string; value?: unknown } {
    if (!args) {
        return {};
    }
    /* EJ2 dispatches its `select` events with `MenuEventArgs` shape. The
     * safest way to read the chosen sub-item id without `any` is to
     * narrow through `Record<string, unknown>` and re-check the shape. */
    const record: Record<string, unknown> = args as Record<string, unknown>;
    const item: unknown = record['item'];
    if (!item || typeof item !== 'object') {
        return { command: undefined, value: undefined };
    }
    const itemRecord: Record<string, unknown> = item as Record<string, unknown>;
    const itemId: unknown = itemRecord['id'];
    if (typeof itemId !== 'string' || itemId.length === 0) {
        return { command: undefined, value: undefined };
    }
    for (let i: number = 0; i < capturedItems.length; i++) {
        const sub: ActionItemModel = capturedItems[i as number];
        if (sub && sub.id === itemId) {
            const result: { command?: string; value?: unknown } = {};
            if (typeof sub.command === 'string' && sub.command.length > 0) {
                result.command = sub.command;
            }
            if (typeof sub.value !== 'undefined') {
                result.value = sub.value;
            }
            return result;
        }
    }
    return { command: undefined, value: undefined };
}

/** Internal — imported from toolbar-item-normalizer via module extension */
interface ToolbarItemModel {
    id: string;
    source: ToolbarItem;
    controlType: 'button' | 'dropdown' | 'splitButton' | 'colorPicker' | 'template' | 'separator';
    editorColorPickerType: 'FontColor' | 'BackgroundColor';
    shortcut?: string;
    command?: string;
    /* The toolbar item is the EJ2 `ItemModel` widened with the optional
     * popup `items` array. Modeled inline so the type name follows the
     * `ToolbarItem` family naming convention used elsewhere in this module. */
    toolbarItem: ItemModel & { items?: ActionItemModel[] };
    template?: string;
    renderMode?: string;
    value?: unknown;
}

/**
 * Menu item model for dropdown and split-button popups.
 * Supports optional command and value metadata.
 */
export interface ActionItemModel {
    id: string;
    text: string;
    command?: string;
    value?: unknown;
    iconCss?: string;
}

/** Minimal interface to decouple from the full ToolbarActionHandler class */
export interface IActionHandler {
    handleItemClick(itemId: string, item: ToolbarItemModel, event: Event, parent?: RichTextEditorUI): void;
    handleSelect(itemId: string, args: object): void;
    handleChange(itemId: string, args: IColorPickerEventArgs, parent?: RichTextEditorUI): void;
    hideTablePopup(parent: RichTextEditorUI, command: string): void;
    closeAllDialogsAndHideQuickToolbars(parent: RichTextEditorUI, skipQuickToolbarContext?: 'Image' | 'Audio' | 'Video' | 'Table' | 'Link' | 'Text' | null): void;
}

/**
 * Any EJ2 instance hosted inside a toolbar item slot.
 * Covers the toolbar, dropdown button, split button, color picker,
 * and a raw HTML element fallback.
 */
type NestedItemInstance = EJ2Toolbar | DropDownButton | SplitButton | ColorPicker | HTMLElement;

/** Diagnostic code emitted when a nested item fails to construct */
const MISSING_FEATURE_MODULE: string = 'MISSING_FEATURE_MODULE';

/**
 *Callback invoked before a toolbar popup opens to sync its state with the current editor selection.
 */
export interface ToolbarPopupSync {
    (kind: string, popup: HTMLElement | null | undefined): void;
}
