/* eslint-disable @typescript-eslint/no-explicit-any */
import { Toolbar as BaseToolbar, ItemModel, ClickEventArgs, MenuEventArgs, DisplayMode } from '@syncfusion/ej2-navigations';
import { select, isNullOrUndefined as isNOU, closest, selectAll } from '@syncfusion/ej2-base';
import { createDialog } from '../pop-up/dialog';
import { MoveDialog } from '../pop-up/move-dialog';
import * as events from '../base/constant';
import * as CLS from '../base/classes';
import { IFileManager, NotifyArgs, ToolbarClickEventArgs, ToolbarCreateEventArgs } from '../base/interface';
import { refresh, getPathObject, getLocaleText, getCssClass, sortbyClickHandler } from '../common/utility';
import { createDeniedDialog, updateLayout } from '../common/utility';
import { GetDetails } from '../common/operations';
import { DropDownButton, ItemModel as SplitButtonItemModel } from '@syncfusion/ej2-splitbuttons';
import { cutFiles, copyFiles, pasteHandler, hasEditAccess } from '../common/index';
import { doDownload, createNewFolder, uploadItem } from '../common/index';
import { ToolbarItem, ToolbarItemModel } from '../models';

/**
 * Type that describes a toolbar click action. Receives the owning FileManager
 * and the resolved file/folder details for the action. Returns nothing.
 *
 * @param parent - The owning FileManager instance.
 * @param details - Selected file/folder details array used by the action.
 */
type ToolbarAction = (parent: IFileManager, details: Object[]) => void;

/**
 * Optional context passed to an `ItemBuilder`: carries the user-supplied
 * override (when present) and the parent FileManager reference so builders
 * that need to read parent state can do so without relying on `this`.
 */
interface ItemBuilderContext {
    /**
     * The parent FileManager instance driving the toolbar.
     */
    parent: IFileManager;

    /**
     * The user-supplied override for this item, or `undefined` when no override
     * is configured.
     */
    propItem?: ToolbarItemModel;
}

/**
 * Type that builds a toolbar `ItemModel` for a built-in named item.
 *
 * @param itemId - The DOM id to assign to the rendered item.
 * @param itemText - The localized label to render.
 * @param itemTooltip - The localized tooltip text for the item.
 * @param mode - Display mode for the item (Both/Overflow) used by `showTextOn`.
 * @param context - Optional override context (carries `propItem`).
 */
type ItemBuilder = (
    itemId: string,
    itemText: string,
    itemTooltip: string,
    mode: DisplayMode,
    context?: ItemBuilderContext
) => ItemModel;

/**
 * Built-in toolbar items that are hidden when nothing is selected, shown when a
 * single file/folder is selected.
 */
const SINGLE_SELECTION_ITEMS: string[] = ['Delete', 'Rename', 'Download', 'Cut', 'Copy', 'Move'];

/**
 * Built-in toolbar items that are hidden when nothing is selected, shown when
 * multiple files/folders are selected.
 */
const MULTIPLE_SELECTION_ITEMS: string[] = ['Delete', 'Download', 'Cut', 'Copy', 'Move', 'Refresh'];

/**
 * Built-in toolbar items shown when nothing is selected and hidden once a
 * selection exists.
 */
const NO_SELECTION_ITEMS: string[] = ['NewFolder', 'Upload', 'SortBy', 'Refresh'];

/**
 * Built-in toolbar items hidden by default after the toolbar renders.
 */
const DEFAULT_HIDDEN_ITEMS: string[] = ['Delete', 'Rename', 'Download', 'Cut', 'Copy', 'Paste', 'Move'];

/**
 * Toolbar module
 *
 * Owns the FileManager toolbar instance: builds the item model list, wires up
 * click/keyboard handling, applies enable/disable state per selection, and
 * keeps the SortBy and View drop-downs in sync with model state.
 */
export class Toolbar {

    /* Internal variables */

    /**
     * Reference to the parent FileManager instance.
     */
    private parent: IFileManager;

    /**
     * Resolved `ItemModel` array currently rendered by the underlying EJ2 Toolbar.
     */
    private items: ItemModel[];

    /**
     * SortBy drop-down button instance, or undefined if the SortBy item is not
     * part of the current toolbar configuration.
     */
    private buttonObj: DropDownButton;

    /**
     * View (LargeIcons/Details) drop-down button instance, or undefined if the
     * View item is not part of the current toolbar configuration.
     */
    private layoutBtnObj: DropDownButton;

    /**
     * Built-in items hidden by default; shown only when a selection exists.
     */
    private default: string[] = DEFAULT_HIDDEN_ITEMS;

    /**
     * Items shown for a single selection.
     */
    private single: string[] = SINGLE_SELECTION_ITEMS;

    /**
     * Items shown for a multi selection.
     */
    private multiple: string[] = MULTIPLE_SELECTION_ITEMS;

    /**
     * Items shown when nothing is selected.
     */
    private selection: string[] = NO_SELECTION_ITEMS;

    /* public variable */

    /**
     * The underlying EJ2 Toolbar instance managed by this module.
     */
    public toolbarObj: BaseToolbar;

    /**
     * Constructor for the Toolbar module.
     *
     * What this method does and what is the input and the output parameters:
     * Stores the parent FileManager reference, performs the initial render and
     * registers all event listeners.
     *
     * @param {IFileManager} parent - The owning FileManager instance.
     * @returns {void}
     * @hidden
     * @private
     */
    constructor(parent?: IFileManager) {
        this.parent = parent;
        this.render();
        this.addEventListener();
    }

    /**
     * Renders the EJ2 Toolbar by resolving the configured items, firing the
     * `toolbarCreate` event so consumers can mutate the item list, and then
     * appending the toolbar to the DOM.
     *
     * What this method does and what is the input and the output parameters:
     * Reads `parent.toolbarSettings.items` (or `parent.toolbarItems` when
     * provided), resolves the icon/label config for each item, triggers
     * `toolbarCreate`, and appends the toolbar to the host element. No inputs,
     * no return value.
     *
     * @returns {void}
     */
    private render(): void {
        const items: string[] = this.parent.toolbarSettings.items.map((item: string) => item.trim());
        this.items = this.toolbarItemData(this.getItems(items));
        const eventArgs: ToolbarCreateEventArgs = { items: this.items };
        this.parent.trigger('toolbarCreate', eventArgs, (toolbarCreateArgs: ToolbarCreateEventArgs) => {
            this.items = toolbarCreateArgs.items;
            this.toolbarObj = new BaseToolbar({
                items: this.items,
                created: this.toolbarCreateHandler.bind(this),
                overflowMode: 'Popup',
                clicked: this.onClicked.bind(this),
                enableHtmlSanitizer: this.parent.enableHtmlSanitizer,
                enableRtl: this.parent.enableRtl
            });
            this.toolbarObj.isStringTemplate = true;
            this.toolbarObj.root = this.parent.root ? this.parent.root : this.parent;
            this.toolbarObj.appendTo('#' + this.parent.element.id + CLS.TOOLBAR_ID);
        });
    }

    /**
     * Returns the index of the toolbar item whose DOM id corresponds to the
     * given tool name, or `-1` if it is not present.
     *
     * What this method does and what is the input and the output parameters:
     * Looks up the item by its rendered DOM id. Input is the toolbar item name
     * (e.g. `NewFolder`); output is the matching index in `this.items` or `-1`.
     *
     * @param {string} item - The toolbar item name to look up (case-insensitive).
     * @returns {number} The index of the matching item, or `-1` if not found.
     */
    public getItemIndex(item: string): number {
        const itemId: string = this.getId(item);
        for (let i: number = 0; i < this.items.length; i++) {
            if (this.items[i as number].id === itemId) {
                return i;
            }
        }
        return -1;
    }

    /**
     * Resolves the effective list of toolbar item names for the current
     * configuration, falling back to `parent.toolbarItems` when custom items are
     * supplied.
     *
     * What this method does and what is the input and the output parameters:
     * Appends `SelectAll` for touch devices when multi-selection is enabled,
     * and overrides the resolved list with `parent.toolbarItems` names when the
     * user has supplied custom toolbar items. Input is the configured item
     * names; output is the names to materialize into `ItemModel`s.
     *
     * @param {string[]} items - Configured toolbar item names.
     * @returns {string[]} The effective list of item names to render.
     */
    private getItems(items: string[]): string[] {
        let currItems: string[] = items.slice();
        if (this.parent.isDevice && this.parent.allowMultiSelection) { currItems.push('SelectAll'); }
        if (this.parent.toolbarItems.length > 0) {
            currItems = this.parent.toolbarItems.map((item: ToolbarItem) => item.name);
        }
        return currItems;
    }

    /**
     * Handles the EJ2 Toolbar `clicked` event by resolving the selected tool,
     * firing `toolbarClick`, and dispatching the matching action.
     *
     * What this method does and what is the input and the output parameters:
     * Derives the tool key from the clicked item id, gathers the relevant
     * selection (or the current folder for refresh/new/upload), raises
     * `toolbarClick`, and routes to the registered action. Input is the EJ2
     * `ClickEventArgs`; no return value.
     *
     * @param {ClickEventArgs} args - The EJ2 Toolbar click event arguments.
     * @returns {void}
     */
    /* istanbul ignore next */
    private onClicked(args: ClickEventArgs): void {
        if (isNOU(args.item) || !args.item.id) { return; }
        const tool: string = args.item.id.substr((this.parent.element.id + '_tb_').length);
        const details: Object[] = this.resolveClickDetails(tool);
        const eventArgs: ToolbarClickEventArgs = { cancel: false, fileDetails: details, item: args.item };
        this.parent.trigger('toolbarClick', eventArgs, (toolbarClickArgs: ToolbarClickEventArgs) => {
            if (toolbarClickArgs.cancel) { return; }
            if (tool === 'sortby') {
                if (this.isSortByPopupClick(args)) { args.cancel = true; }
                return;
            }
            this.dispatchToolbarAction(tool, details);
        });
    }

    /**
     * Returns the file/folder details that apply to a toolbar click. Folder-
     * scoped tools (`refresh`, `newfolder`, `upload`) operate on the current
     * folder path; all other tools operate on the user's selection.
     *
     * What this method does and what is the input and the output parameters:
     * Builds a single-element array from the current path for folder-scoped
     * tools, otherwise notifies the selection module and returns the
     * currently selected items. Input is the resolved tool key; output is the
     * details array.
     *
     * @param {string} tool - The tool key derived from the clicked item id.
     * @returns {Object[]} The file/folder details relevant to the click.
     */
    private resolveClickDetails(tool: string): Object[] {
        if (tool === 'refresh' || tool === 'newfolder' || tool === 'upload') {
            const folderDetails: Object[] = [getPathObject(this.parent)];
            this.parent.itemData = folderDetails;
            return folderDetails;
        }
        this.parent.notify(events.selectedData, {});
        return this.parent.itemData;
    }

    /**
     * Determines whether a SortBy click originated from its overflow popup so
     * the default click handler can be cancelled.
     *
     * What this method does and what is the input and the output parameters:
     * Walks up from the click target looking for an `e-toolbar-popup` ancestor
     * under a `e-tb-item` container. Input is the EJ2 `ClickEventArgs`; output
     * is `true` when the click came from the popup.
     *
     * @param {ClickEventArgs} args - The EJ2 Toolbar click event arguments.
     * @returns {boolean} `true` if the click originated from the popup.
     */
    private isSortByPopupClick(args: ClickEventArgs): boolean {
        const target: Element = closest((args.originalEvent.target as Element), '.' + CLS.TB_ITEM);
        return !!(target && target.classList.contains('e-toolbar-popup'));
    }

    /**
     * Dispatches a click on a built-in toolbar item to its registered action.
     *
     * What this method does and what is the input and the output parameters:
     * Looks up the action for the given tool key and invokes it with the parent
     * FileManager reference and the resolved details. Unknown keys are silently
     * ignored to preserve custom-item behavior. Input is the tool key and the
     * relevant details; no return value.
     *
     * @param {string} tool - The tool key (e.g. `newfolder`, `cut`).
     * @param {Object[]} details - The selection/folder details for the action.
     * @returns {void}
     */
    private dispatchToolbarAction(tool: string, details: Object[]): void {
        /* eslint-disable-next-line security/detect-object-injection */
        const action: ToolbarAction | undefined = TOOLBAR_ACTIONS[tool];
        if (action) {
            action(this.parent, details);
        }
    }

    /**
     * Toolbar `created` handler. Initialises the SortBy and View drop-downs,
     * hides the default-hidden items, applies initial enable state, and wires
     * keyboard handlers on each rendered button.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value. Side effects: creates `buttonObj` /
     * `layoutBtnObj`, hides default items, calls `parent.refreshLayout()`.
     *
     * @returns {void}
     */
    private toolbarCreateHandler(): void {
        this.createSortByButton();
        this.createViewLayoutButton();
        this.hideItems(this.default, true);
        this.hideStatus();
        this.mergeReactPortals();
        this.attachKeyboardHandlers();
        this.parent.refreshLayout();
    }

    /**
     * Creates the SortBy drop-down button when its placeholder exists in the
     * toolbar.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value. When the SortBy placeholder exists, builds
     * the option items reflecting the current sort field/order and instantiates
     * the DropDownButton. No-op otherwise.
     *
     * @returns {void}
     */
    private createSortByButton(): void {
        if (isNOU(select('#' + this.getId('SortBy'), this.parent.element))) {
            return;
        }
        const items: SplitButtonItemModel[] = this.buildSortByItems();
        this.buttonObj = new DropDownButton({
            items: items,
            cssClass: getCssClass(this.parent, CLS.ROOT_POPUP),
            select: sortbyClickHandler.bind(this, this.parent as IFileManager),
            enableHtmlSanitizer: this.parent.enableHtmlSanitizer,
            enableRtl: this.parent.enableRtl,
            iconCss: CLS.ICON_SHORTBY
        });
        this.buttonObj.isStringTemplate = true;
        this.buttonObj.appendTo('#' + this.getId('SortBy'));
    }

    /**
     * Builds the SortBy drop-down items reflecting the current `sortBy` /
     * `sortOrder` state on the FileManager.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs. Output is the array of `SplitButtonItemModel` items including
     * the ascending/descending/none order separators.
     *
     * @returns {SplitButtonItemModel[]} The SortBy drop-down items.
     */
    private buildSortByItems(): SplitButtonItemModel[] {
        const sortBy: string = this.parent.sortBy;
        const sortOrder: string = this.parent.sortOrder;
        const dateActive: boolean = sortBy === 'dateModified' || sortBy === 'dateCreated';
        return [
            { id: this.getPupupId('name'), text: getLocaleText(this.parent, 'Name'),
                iconCss: sortBy === 'name' ? CLS.TB_OPTION_DOT : '' },
            { id: this.getPupupId('size'), text: getLocaleText(this.parent, 'Size'),
                iconCss: sortBy === 'size' ? CLS.TB_OPTION_DOT : '' },
            { id: this.getPupupId('date'), text: getLocaleText(this.parent, 'DateModified'),
                iconCss: (dateActive || sortBy === '_fm_modified') ? CLS.TB_OPTION_DOT : '' },
            { separator: true },
            { id: this.getPupupId('ascending'), text: getLocaleText(this.parent, 'Ascending'),
                iconCss: sortOrder === 'Ascending' ? CLS.TB_OPTION_TICK : '' },
            { id: this.getPupupId('descending'), text: getLocaleText(this.parent, 'Descending'),
                iconCss: sortOrder === 'Descending' ? CLS.TB_OPTION_TICK : '' },
            { id: this.getPupupId('none'), text: getLocaleText(this.parent, 'None'),
                iconCss: sortOrder === 'None' ? CLS.TB_OPTION_TICK : '' }
        ];
    }

    /**
     * Creates the View (LargeIcons/Details) drop-down button when its
     * placeholder exists in the toolbar.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value. When the View placeholder exists, builds the
     * items and instantiates the DropDownButton with a `beforeItemRender`
     * template that swaps in the menu icon span. No-op otherwise.
     *
     * @returns {void}
     */
    private createViewLayoutButton(): void {
        if (isNOU(select('#' + this.getId('View'), this.parent.element))) {
            return;
        }
        const items: SplitButtonItemModel[] = this.buildViewLayoutItems();
        this.layoutBtnObj = new DropDownButton({
            iconCss: this.parent.view === 'Details' ? CLS.ICON_GRID : CLS.ICON_LARGE,
            cssClass: getCssClass(this.parent, 'e-caret-hide ' + CLS.ROOT_POPUP),
            items: items,
            select: this.layoutChange.bind(this),
            enableRtl: this.parent.enableRtl,
            content: '<span class="e-tbar-btn-text">' + getLocaleText(this.parent, 'View') + '</span>',
            beforeItemRender: this.renderViewLayoutItem.bind(this)
        });
        this.layoutBtnObj.isStringTemplate = true;
        this.layoutBtnObj.appendTo('#' + this.getId('View'));
    }

    /**
     * Builds the View drop-down items reflecting the current view mode.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs. Output is the array of LargeIcons/Details `SplitButtonItemModel`s
     * with the appropriate tick icon applied.
     *
     * @returns {SplitButtonItemModel[]} The View drop-down items.
     */
    private buildViewLayoutItems(): SplitButtonItemModel[] {
        return [
            {
                id: this.getPupupId('large'),
                text: getLocaleText(this.parent, 'View-LargeIcons'),
                iconCss: this.parent.view === 'Details' ? '' : CLS.TB_OPTION_TICK
            },
            {
                id: this.getPupupId('details'),
                text: getLocaleText(this.parent, 'View-Details'),
                iconCss: this.parent.view === 'Details' ? CLS.TB_OPTION_TICK : ''
            }
        ];
    }

    /**
     * `beforeItemRender` handler for the View drop-down. Renders the menu icon
     * span plus the item label into the item element.
     *
     * What this method does and what is the input and the output parameters:
     * Mutates `args.element.innerHTML` to inject the appropriate icon span.
     * Input is the EJ2 `MenuEventArgs`; no return value.
     *
     * @param {MenuEventArgs} args - The EJ2 menu item render arguments.
     * @returns {void}
     */
    private renderViewLayoutItem(args: MenuEventArgs): void {
        const tickIcon: string = args.item.iconCss;
        const viewText: boolean = args.item.text === getLocaleText(this.parent, 'View-LargeIcons');
        const iconClass: string = tickIcon ? ' e-menu-icon ' + tickIcon : '';
        const iconSpan: string = viewText
            ? '<span class="' + CLS.ICON_LARGE + ' ' + CLS.MENU_ICON + '"></span>'
            : '<span class="' + CLS.ICON_GRID + ' ' + CLS.MENU_ICON + '"></span>';
        args.element.innerHTML = '<span class="' + iconClass + '"></span>' + iconSpan + args.item.text;
        const span: HTMLElement = args.element.firstChild as HTMLElement;
        if (span && span.className === '') {
            args.element.removeChild(span);
        }
    }

    /**
     * Merges the toolbar's React portal references onto the parent so wrapper
     * platforms can re-render their templates.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value. Concat-safe operation; falls back gracefully
     * when either side lacks portal arrays.
     *
     * @returns {void}
     */
    private mergeReactPortals(): void {
        const parentPortals: any[] | undefined = (this.parent as any).portals;
        const toolbarPortals: any[] | undefined = (this.toolbarObj as any).portals;
        if (parentPortals && toolbarPortals) {
            (this.parent as any).portals = parentPortals.concat(toolbarPortals);
            (this.parent as any).renderReactTemplates();
        }
    }

    /**
     * Attaches Enter-key handling on each rendered toolbar button so that
     * keydown/keyup do not double-fire click events.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value. Suppresses the default Enter behavior on
     * non-popup buttons and triggers `.click()` on keyup.
     *
     * @returns {void}
     */
    private attachKeyboardHandlers(): void {
        const btnElements: HTMLInputElement[] = (selectAll('.e-btn', this.toolbarObj.element) as HTMLInputElement[]);
        for (let btnCount: number = 0; btnCount < btnElements.length; btnCount++) {
            const btn: HTMLInputElement = btnElements[btnCount as number];
            /* istanbul ignore next */
            btn.onkeydown = (e: KeyboardEvent) => {
                if (e.keyCode === 13 && !(<HTMLElement>e.target).classList.contains('e-fe-popup')) {
                    e.preventDefault();
                }
            };
            btn.onkeyup = (e: KeyboardEvent) => {
                if (e.keyCode === 13 && !(<HTMLElement>e.target).classList.contains('e-fe-popup')) {
                    btn.click();
                }
            };
        }
    }

    /**
     * Refreshes the SortBy drop-down icon state from the current `sortBy` /
     * `sortOrder` model values.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value. Mutates `this.buttonObj.items` in place to
     * reflect the active sort option.
     *
     * @returns {void}
     */
    private updateSortByButton(): void {
        if (!this.buttonObj) { return; }
        const sortBy: string = this.parent.sortBy;
        const sortOrder: string = this.parent.sortOrder;
        const dateActive: boolean = sortBy === 'dateModified' || sortBy === 'dateCreated';
        const items: SplitButtonItemModel[] = this.buttonObj.items;
        this.applyItemIcon(items, this.getPupupId('name'), sortBy === 'name' ? CLS.TB_OPTION_DOT : '');
        this.applyItemIcon(items, this.getPupupId('size'), sortBy === 'size' ? CLS.TB_OPTION_DOT : '');
        this.applyItemIcon(
            items, this.getPupupId('date'),
            (dateActive || sortBy === '_fm_modified') ? CLS.TB_OPTION_DOT : ''
        );
        this.applyItemIcon(items, this.getPupupId('ascending'), sortOrder === 'Ascending' ? CLS.TB_OPTION_TICK : '');
        this.applyItemIcon(items, this.getPupupId('descending'), sortOrder === 'Descending' ? CLS.TB_OPTION_TICK : '');
        this.applyItemIcon(items, this.getPupupId('none'), sortOrder === 'None' ? CLS.TB_OPTION_TICK : '');
    }

    /**
     * Sets the `iconCss` of the drop-down item whose id matches `id`.
     *
     * What this method does and what is the input and the output parameters:
     * Mutates `items` in place. No return value. Silently skips ids that are
     * not found to preserve prior behavior.
     *
     * @param {SplitButtonItemModel[]} items - The drop-down items to mutate.
     * @param {string} id - The item id to match.
     * @param {string} iconCss - The icon class to apply (empty string clears it).
     * @returns {void}
     */
    private applyItemIcon(items: SplitButtonItemModel[], id: string, iconCss: string): void {
        for (let i: number = 0; i < items.length; i++) {
            if (items[i as number].id === id) {
                items[i as number].iconCss = iconCss;
                return;
            }
        }
    }

    /**
     * Returns the DOM id used by drop-down button items for the given key.
     *
     * What this method does and what is the input and the output parameters:
     * Builds the id by combining the FileManager element id with the lowercased
     * key. Input is the item key; output is the resolved DOM id.
     *
     * @param {string} id - The drop-down item key (e.g. `name`, `large`).
     * @returns {string} The DOM id for the drop-down item.
     */
    private getPupupId(id: string): string {
        return this.parent.element.id + '_ddl_' + id.toLowerCase();
    }

    /**
     * Handles selection of an item in the View drop-down and updates the
     * FileManager view mode.
     *
     * What this method does and what is the input and the output parameters:
     * Swaps between `LargeIcons` and `Details` based on the selected item.
     * Input is the EJ2 `MenuEventArgs`; no return value.
     *
     * @param {MenuEventArgs} args - The EJ2 menu select event arguments.
     * @returns {void}
     */
    private layoutChange(args: MenuEventArgs): void {
        if (this.parent.view === 'Details') {
            if (args.item.id === this.getPupupId('large')) {
                updateLayout(this.parent, 'LargeIcons');
            }
        } else {
            if (args.item.id === this.getPupupId('details')) {
                updateLayout(this.parent, 'Details');
            }
        }
    }

    /**
     * Resolves an `ItemModel` array from the configured item names, honoring
     * user-supplied `toolbarItems` overrides.
     *
     * What this method does and what is the input and the output parameters:
     * For each name, builds the matching built-in `ItemModel` (icon, label,
     * tooltip, template) and overlays any user override via `getItemModel`.
     * Input is the item names array; output is the resolved `ItemModel[]`.
     *
     * @param {string[]} data - The resolved toolbar item names.
     * @returns {ItemModel[]} The `ItemModel`s to feed to EJ2 Toolbar.
     */
    private toolbarItemData(data: string[]): ItemModel[] {
        const mode: DisplayMode = this.parent.isMobile ? 'Overflow' : 'Both';
        const items: ItemModel[] = [];
        for (let i: number = 0; i < data.length; i++) {
            const name: string = data[i as number];
            const override: ToolbarItemModel | undefined = this.getToolbarItemOverride(i);
            const item: ItemModel = this.buildItemModel(name, mode, { parent: this.parent, propItem: override });
            items.push(override ? Object.assign({}, item, override) : item);
        }
        this.localizeItemTemplates(items);
        return items;
    }

    /**
     * Builds the `ItemModel` for a single toolbar item name.
     *
     * What this method does and what is the input and the output parameters:
     * Dispatches to the registered `ItemBuilder` for built-in names and falls
     * back to a default id/text/tooltip/template item for unknown names.
     * Input is the item name, display mode and optional override context;
     * output is the resolved `ItemModel`.
     *
     * @param {string} name - The toolbar item name (e.g. `Upload`, `|`).
     * @param {DisplayMode} mode - Display mode for the item.
     * @param {ItemBuilderContext} [context] - Optional context carrying the parent and override.
     * @returns {ItemModel} The resolved item model.
     */
    private buildItemModel(name: string, mode: DisplayMode, context?: ItemBuilderContext): ItemModel {
        if (name === '|') {
            return { type: 'Separator' };
        }
        const itemId: string = this.getId(name);
        const itemText: string = getLocaleText(this.parent, name);
        const itemTooltip: string = getLocaleText(this.parent, 'Tooltip-' + name);
        /* eslint-disable-next-line security/detect-object-injection */
        const builder: ItemBuilder | undefined = ITEM_BUILDERS[name];
        const ctx: ItemBuilderContext = context || { parent: this.parent };
        if (builder) {
            return builder.call(this, itemId, itemText, itemTooltip, mode, ctx);
        }
        return { id: itemId, text: itemText, tooltipText: itemTooltip, template: '' };
    }

    /**
     * Returns the user-supplied override `ToolbarItemModel` for the given index,
     * or `undefined` when no overrides are configured.
     *
     * What this method does and what is the input and the output parameters:
     * Reads `parent.toolbarItems` by index. Input is the data-array index;
     * output is the override or `undefined`.
     *
     * @param {number} index - The index into the resolved item-name array.
     * @returns {ToolbarItemModel | undefined} The override, if any.
     */
    private getToolbarItemOverride(index: number): ToolbarItemModel | undefined {
        if (this.parent.toolbarItems.length === 0) { return undefined; }
        /* eslint-disable-next-line security/detect-object-injection */
        return this.getItemModel(this.parent.toolbarItems[index]);
    }

    /**
     * Replaces the placeholder tool key in item templates with the localized
     * label, so wrapper platforms receive correctly localized button content.
     *
     * What this method does and what is the input and the output parameters:
     * Mutates each `ItemModel.template` string in place. Input is the resolved
     * `ItemModel[]`; no return value.
     *
     * @param {ItemModel[]} items - The items whose templates to localize.
     * @returns {void}
     */
    private localizeItemTemplates(items: ItemModel[]): void {
        for (const item of items) {
            if (item && typeof item.template === 'string') {
                item.template = item.template.replace(
                    />((?:Upload|SortBy|View|Refresh|NewFolder|Cut|Copy|Paste|Move|Delete|Rename|Download|SelectAll|Details))</g,
                    (_match: string, key: string): string => '>' + getLocaleText(this.parent, key) + '<'
                );
            }
        }
    }

    /**
     * Returns a sanitized copy of the user-supplied `ToolbarItemModel`,
     * omitting fields that match their defaults so they do not override
     * built-in defaults unintentionally.
     *
     * What this method does and what is the input and the output parameters:
     * Copies the explicit fields supplied by the user. Input is the source
     * `ToolbarItemModel`; output is the sanitized copy.
     *
     * @param {ToolbarItemModel} propItem - The source `ToolbarItemModel`.
     * @returns {ToolbarItemModel} A sanitized copy of the source.
     */
    private getItemModel(propItem: ToolbarItemModel): ToolbarItemModel {
        const item: ToolbarItemModel = {};
        if (propItem.id) { item.id = propItem.id; }
        if (propItem.text) { item.text = propItem.text; }
        if (propItem.tooltipText) { item.tooltipText = propItem.tooltipText; }
        if (propItem.prefixIcon) { item.prefixIcon = propItem.prefixIcon; }
        if (propItem.cssClass) { item.cssClass = propItem.cssClass; }
        if (propItem.showTextOn !== 'Both') { item.showTextOn = propItem.showTextOn; }
        if (propItem.template) { item.template = propItem.template; }
        if (propItem.disabled) { item.disabled = propItem.disabled; }
        if (propItem.width !== 'auto') { item.width = propItem.width; }
        if (propItem.suffixIcon) { item.suffixIcon = propItem.suffixIcon; }
        if (propItem.align !== 'Left') { item.align = propItem.align; }
        if (propItem.overflow !== 'None') { item.overflow = propItem.overflow; }
        if (propItem.htmlAttributes) { item.htmlAttributes = propItem.htmlAttributes; }
        if (propItem.type !== 'Button') { item.type = propItem.type; }
        if (propItem.visible !== true) { item.visible = propItem.visible; }
        if (propItem.showAlwaysInPopup) { item.showAlwaysInPopup = propItem.showAlwaysInPopup; }
        if (propItem.tabIndex !== -1) { item.tabIndex = propItem.tabIndex; }
        return item;
    }

    /**
     * Returns the DOM id used by toolbar items for the given key.
     *
     * What this method does and what is the input and the output parameters:
     * Combines the FileManager element id with the lowercased key. Input is
     * the item key; output is the DOM id.
     *
     * @param {string} id - The toolbar item key (e.g. `NewFolder`).
     * @returns {string} The DOM id for the toolbar item.
     */
    private getId(id: string): string {
        return this.parent.element.id + '_tb_' + id.toLowerCase();
    }

    /**
     * Subscribes to FileManager events that drive the toolbar's lifecycle.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value. Wires `modelChanged`, `selectionChanged`,
     * `layoutChange`, `showPaste`, `hidePaste`, `destroy`, and `sortByChange`.
     *
     * @returns {void}
     */
    private addEventListener(): void {
        this.parent.on(events.modelChanged, this.onPropertyChanged, this);
        this.parent.on(events.selectionChanged, this.onSelectionChanged, this);
        this.parent.on(events.layoutChange, this.onLayoutChange, this);
        this.parent.on(events.showPaste, this.showPaste, this);
        this.parent.on(events.hidePaste, this.hidePaste, this);
        this.parent.on(events.destroy, this.destroy, this);
        this.parent.on(events.sortByChange, this.updateSortByButton, this);
    }

    /**
     * Re-renders the toolbar when `toolbarSettings.items` or `toolbarItems`
     * are updated at runtime.
     *
     * What this method does and what is the input and the output parameters:
     * Resolves the new item set, fires `toolbarCreate`, destroys the existing
     * drop-downs, and rebinds the toolbar. Input is the model-change event
     * args; no return value.
     *
     * @param {NotifyArgs} e - The FileManager model-change event arguments.
     * @returns {void}
     */
    private reRenderToolbar(e: NotifyArgs): void {
        const itemsToProcess: string[] = this.resolveItemsForRerender(e);
        if (itemsToProcess.length === 0) { return; }
        this.items = this.toolbarItemData(this.getItems(itemsToProcess));
        const eventArgs: ToolbarCreateEventArgs = { items: this.items };
        this.parent.trigger('toolbarCreate', eventArgs, (toolbarCreateArgs: ToolbarCreateEventArgs) => {
            if (this.buttonObj) { this.buttonObj.destroy(); }
            if (this.layoutBtnObj) { this.layoutBtnObj.destroy(); }
            this.items = toolbarCreateArgs.items;
            this.toolbarObj.items = this.items;
            this.toolbarObj.dataBind();
            this.toolbarCreateHandler();
        });
    }

    /**
     * Returns the resolved item-name array for a re-render, preferring custom
     * `toolbarItems` and falling back to `toolbarSettings.items`.
     *
     * What this method does and what is the input and the output parameters:
     * Input is the model-change event args; output is the array of names to
     * pass to `toolbarItemData`.
     *
     * @param {NotifyArgs} e - The FileManager model-change event arguments.
     * @returns {string[]} The resolved item names for the re-render.
     */
    private resolveItemsForRerender(e: NotifyArgs): string[] {
        if (this.parent.toolbarItems.length > 0) {
            return this.parent.toolbarItems.map((item: ToolbarItem) => item.name);
        }
        if (e.newProp.toolbarSettings && e.newProp.toolbarSettings.items !== undefined) {
            return e.newProp.toolbarSettings.items.map((item: string) => item.trim());
        }
        return [];
    }

    /**
     * Updates toolbar item visibility based on the current selection state.
     *
     * What this method does and what is the input and the output parameters:
     * Hides selection-dependent items when nothing is selected, shows the
     * single-selection items for one selected item, or the multi-selection
     * items for multiple. Also updates the Selection status text. No inputs,
     * no return value.
     *
     * @returns {void}
     */
    private onSelectionChanged(): void {
        const selected: number = this.parent.selectedItems.length;
        this.hideStatus();
        this.hideItems(this.single, true);
        this.hideItems(this.selection, false);
        if (selected === 1) {
            this.hideItems(this.single, false);
            this.hideItems(this.selection, true);
        } else if (selected > 1) {
            this.hideItems(this.multiple, false);
            this.hideItems(this.selection, true);
        }
        this.updateSelectionStatus(selected);
    }

    /**
     * Updates the Selection status text/count shown in the toolbar, when
     * applicable.
     *
     * What this method does and what is the input and the output parameters:
     * Shows the count of selected items or hides the status when nothing is
     * selected / virtualization is enabled. Input is the current selection
     * count; no return value.
     *
     * @param {number} selectedCount - Number of currently selected items.
     * @returns {void}
     */
    private updateSelectionStatus(selectedCount: number): void {
        const ele: Element = select('#' + this.getId('Selection'), this.toolbarObj.element);
        if (selectedCount === 0 || !ele || this.parent.enableVirtualization) { return; }
        const labelKey: string = selectedCount === 1 ? 'Item-Selection' : 'Items-Selection';
        const txt: string = selectedCount + ' ' + getLocaleText(this.parent, labelKey);
        select('.e-tbar-btn-text', ele).textContent = txt;
        this.toolbarObj.hideItem(ele.parentElement, false);
    }

    /**
     * Hides or shows each named toolbar item based on the `toHide` flag.
     *
     * What this method does and what is the input and the output parameters:
     * Iterates the supplied names, looks up the corresponding DOM element and
     * delegates to `toolbarObj.hideItem`. Inputs are the names and the desired
     * visibility state; no return value.
     *
     * @param {string[]} tools - The toolbar item names to update.
     * @param {boolean} toHide - `true` to hide the items, `false` to show.
     * @returns {void}
     */
    private hideItems(tools: string[], toHide: boolean): void {
        for (let i: number = 0; i < tools.length; i++) {
            const ele: Element = select('#' + this.getId(tools[i as number]), this.parent.element);
            if (ele) { this.toolbarObj.hideItem(ele.parentElement, toHide); }
        }
    }

    /**
     * Hides the Selection status item if it exists.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value.
     *
     * @returns {void}
     */
    private hideStatus(): void {
        const ele: Element = select('#' + this.getId('Selection'), this.toolbarObj.element);
        if (ele) { this.toolbarObj.hideItem(ele.parentElement, true); }
    }

    /**
     * Shows the Paste toolbar item.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value.
     *
     * @returns {void}
     */
    private showPaste(): void {
        this.hideItems(['Paste'], false);
    }

    /**
     * Hides the Paste toolbar item.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value.
     *
     * @returns {void}
     */
    private hidePaste(): void {
        this.hideItems(['Paste'], true);
    }

    /**
     * Updates the View drop-down button to reflect a layout change event.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value. Mutates `this.layoutBtnObj.iconCss` and the
     * icon of each layout item.
     *
     * @returns {void}
     */
    private onLayoutChange(): void {
        if (!this.layoutBtnObj) { return; }
        this.layoutBtnObj.iconCss = this.parent.view === 'Details' ? CLS.ICON_GRID : CLS.ICON_LARGE;
        const items: SplitButtonItemModel[] = this.layoutBtnObj.items;
        this.applyItemIcon(items, this.getPupupId('large'), this.parent.view === 'LargeIcons' ? CLS.TB_OPTION_TICK : '');
        this.applyItemIcon(items, this.getPupupId('details'), this.parent.view === 'Details' ? CLS.TB_OPTION_TICK : '');
    }

    /**
     * Unsubscribes from all events registered by `addEventListener`.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value.
     *
     * @returns {void}
     */
    private removeEventListener(): void {
        this.parent.off(events.modelChanged, this.onPropertyChanged);
        this.parent.off(events.selectionChanged, this.onSelectionChanged);
        this.parent.off(events.layoutChange, this.onLayoutChange);
        this.parent.off(events.showPaste, this.showPaste);
        this.parent.off(events.hidePaste, this.hidePaste);
        this.parent.off(events.destroy, this.destroy);
        this.parent.off(events.sortByChange, this.updateSortByButton);
    }

    /**
     * For internal use only - Get the module name.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs; output is the module name string.
     *
     * @returns {string} - returns module name.
     * @private
     */
    private getModuleName(): string {
        return 'toolbar';
    }

    /**
     * Reacts to FileManager property changes relevant to the toolbar.
     *
     * What this method does and what is the input and the output parameters:
     * Updates the drop-down cssClass for `cssClass`, refreshes overflow on
     * dimension changes, and re-renders the toolbar on items changes. Input is
     * the model-change event args; no return value.
     *
     * @param {NotifyArgs} e - The FileManager model-change event arguments.
     * @returns {void}
     */
    private onPropertyChanged(e: NotifyArgs): void {
        if (e.module !== this.getModuleName() && e.module !== 'common') {
            /* istanbul ignore next */
            return;
        }
        for (const prop of Object.keys(e.newProp)) {
            switch (prop) {
            case 'cssClass':
                if (this.buttonObj) {
                    this.buttonObj.cssClass = getCssClass(this.parent, CLS.ROOT_POPUP);
                }
                if (this.layoutBtnObj) {
                    this.layoutBtnObj.cssClass = getCssClass(this.parent, 'e-caret-hide ' + CLS.ROOT_POPUP);
                }
                break;
            case 'height':
            case 'width':
                this.toolbarObj.refreshOverflow();
                break;
            case 'toolbarSettings':
            case 'toolbarItems':
                this.reRenderToolbar(e);
                break;
            }
        }
    }

    /**
     * Tears down the toolbar: detaches listeners, destroys the drop-downs and
     * the underlying EJ2 Toolbar, and refreshes the layout.
     *
     * What this method does and what is the input and the output parameters:
     * No inputs, no return value. Idempotent — bails out if the parent is
     * already destroyed.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.parent.isDestroyed) { return; }
        this.removeEventListener();
        if (this.buttonObj) { this.buttonObj.destroy(); }
        if (this.layoutBtnObj) { this.layoutBtnObj.destroy(); }
        this.toolbarObj.destroy();
        this.parent.refreshLayout();
    }

    /**
     * Enables or disables the named toolbar items.
     *
     * What this method does and what is the input and the output parameters:
     * Looks up each named item by DOM id and delegates to `toolbarObj.enableItems`.
     * Unknown names are silently skipped. Inputs are the item names and the
     * enable flag; no return value.
     *
     * @param {string[]} items - Toolbar item names to enable/disable.
     * @param {boolean} [isEnable] - `true` to enable, `false` to disable. Defaults to `true`.
     * @returns {void}
     */
    public enableItems(items: string[], isEnable?: boolean): void {
        for (let i: number = 0; i < items.length; i++) {
            const ele: Element = select('#' + this.getId(items[i as number]), this.parent.element);
            if (ele) {
                this.toolbarObj.enableItems(ele.parentElement, isEnable);
            }
        }
    }
}

/**
 * Build a simple `ItemModel` with an id/text/tooltip/icon and `showTextOn` set.
 *
 * What this function does and what is the input and the output parameters:
 * Small factory used by `ITEM_BUILDERS`. Input is the id/text/tooltip/mode
 * and the icon class; output is the built `ItemModel`.
 *
 * @param {string} itemId - DOM id for the rendered item.
 * @param {string} itemText - Localized label for the item.
 * @param {string} itemTooltip - Localized tooltip text.
 * @param {DisplayMode} mode - Display mode for `showTextOn`.
 * @param {string} icon - The icon class to assign to `prefixIcon`.
 * @returns {ItemModel} The built `ItemModel`.
 */
function buildIconItem(itemId: string, itemText: string, itemTooltip: string, mode: DisplayMode, icon: string): ItemModel {
    return { id: itemId, text: itemText, tooltipText: itemTooltip, prefixIcon: icon, showTextOn: mode };
}

/**
 * Lookup table mapping built-in toolbar item names to their `ItemBuilder`.
 * The `this` context inside each builder is the `Toolbar` instance (callers
 * use `builder.call(this, ...)`).
 */
const ITEM_BUILDERS: Record<string, ItemBuilder> = {
    Upload: (id: string, text: string, tip: string, mode: DisplayMode) =>
        buildIconItem(id, text, tip, mode, CLS.ICON_UPLOAD),
    Refresh: (id: string, text: string, tip: string, mode: DisplayMode) =>
        buildIconItem(id, text, tip, mode, CLS.ICON_REFRESH),
    NewFolder: (id: string, text: string, tip: string, mode: DisplayMode) =>
        buildIconItem(id, text, tip, mode, CLS.ICON_NEWFOLDER),
    Cut: (id: string, text: string, tip: string, mode: DisplayMode) =>
        buildIconItem(id, text, tip, mode, CLS.ICON_CUT),
    Copy: (id: string, text: string, tip: string, mode: DisplayMode) =>
        buildIconItem(id, text, tip, mode, CLS.ICON_COPY),
    Paste: (id: string, text: string, tip: string, mode: DisplayMode) =>
        buildIconItem(id, text, tip, mode, CLS.ICON_PASTE),
    Delete: (id: string, text: string, tip: string, mode: DisplayMode) =>
        buildIconItem(id, text, tip, mode, CLS.ICON_DELETE),
    Rename: (id: string, text: string, tip: string, mode: DisplayMode) =>
        buildIconItem(id, text, tip, mode, CLS.ICON_RENAME),
    Download: (id: string, text: string, tip: string, mode: DisplayMode) =>
        buildIconItem(id, text, tip, mode, CLS.ICON_DOWNLOAD),
    Move: (id: string, text: string, tip: string, mode: DisplayMode) =>
        buildIconItem(id, text, tip, mode, CLS.ICON_MOVE),
    SelectAll: (id: string, text: string, tip: string, mode: DisplayMode) =>
        buildIconItem(id, text, tip, mode, CLS.ICON_SELECTALL),
    SortBy: function (id: string, text: string, tip: string, _mode: DisplayMode, context?: ItemBuilderContext): ItemModel {
        const effectiveText: string = (context && context.propItem && context.propItem.text) ? context.propItem.text : text;
        const spanElement: string = '<span class="e-tbar-btn-text e-tbar-ddb-text">' + effectiveText + '</span>';
        return {
            id: id,
            tooltipText: tip,
            template: '<button id="' + id + '" class="e-tbar-btn e-tbtn-txt" tabindex="-1">' + spanElement + '</button>'
        };
    },
    Selection: (id: string, text: string, tip: string) => ({
        id: id, text: text, tooltipText: tip, suffixIcon: CLS.ICON_CLEAR, overflow: 'Show', align: 'Right'
    }),
    View: function (id: string, text: string, tip: string, _mode: DisplayMode, context: ItemBuilderContext): ItemModel {
        const parent: IFileManager = context.parent;
        const propText: string | undefined = context.propItem && context.propItem.text;
        const viewText: string = propText ? propText : getLocaleText(parent, 'View');
        return {
            id: id, tooltipText: tip,
            prefixIcon: parent.view === 'Details' ? CLS.ICON_GRID : CLS.ICON_LARGE,
            overflow: 'Show', align: 'Right', text: text, showTextOn: 'Overflow',
            template: '<button id="' + id + '" class="e-tbar-btn e-tbtn-txt" tabindex="-1" aria-label=' +
                viewText + '></button>'
        };
    },
    Details: (id: string, text: string, tip: string) => ({
        id: id, tooltipText: tip, prefixIcon: CLS.ICON_DETAILS, overflow: 'Show', align: 'Right',
        text: text, showTextOn: 'Overflow'
    })
};

/**
 * Click-action dispatch table for built-in toolbar tools. Keys are the lower-
 * case tool keys derived from item ids; values are `(parent, details) => void`
 * actions executed by `dispatchToolbarAction`.
 */
const TOOLBAR_ACTIONS: Record<string, ToolbarAction> = {
    newfolder: (parent: IFileManager) => { createNewFolder(parent); },
    cut: (parent: IFileManager) => { cutFiles(parent); },
    copy: (parent: IFileManager) => { copyFiles(parent); },
    delete: (parent: IFileManager, details: Object[]) => {
        for (let i: number = 0; i < details.length; i++) {
            if (!hasEditAccess(details[i as number])) {
                createDeniedDialog(parent, details[i as number], events.permissionEdit);
                return;
            }
        }
        createDialog(parent, 'Delete');
    },
    details: (parent: IFileManager) => {
        parent.notify(events.detailsInit, {});
        let sItems: string[] = parent.selectedItems;
        if (parent.activeModule === 'navigationpane') {
            sItems = [];
        }
        GetDetails(parent, sItems, parent.path, 'details');
    },
    paste: (parent: IFileManager) => {
        parent.folderPath = '';
        pasteHandler(parent);
    },
    refresh: (parent: IFileManager) => { refresh(parent); },
    download: (parent: IFileManager) => { doDownload(parent); },
    rename: (parent: IFileManager, details: Object[]) => {
        if (!hasEditAccess(details[0])) {
            createDeniedDialog(parent, details[0], events.permissionEdit);
        } else {
            parent.notify(events.renameInit, {});
            createDialog(parent, 'Rename');
        }
    },
    upload: (parent: IFileManager) => { uploadItem(parent); },
    selectall: (parent: IFileManager) => { parent.notify(events.selectAllInit, {}); },
    selection: (parent: IFileManager) => { parent.notify(events.clearAllInit, {}); },
    move: (parent: IFileManager) => {
        if (isNOU(parent.moveDialogObj)) {
            parent.moveDialogObj = new MoveDialog(parent);
        }
        parent.moveDialogObj.open();
    }
};
