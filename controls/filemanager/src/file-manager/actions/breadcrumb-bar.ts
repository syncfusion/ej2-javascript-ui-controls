import { EventHandler, closest, isNullOrUndefined, KeyboardEvents, KeyboardEventArgs } from '@syncfusion/ej2-base';
import { getValue, addClass, removeClass, remove, createElement, DragEventArgs } from '@syncfusion/ej2-base';
import { TextBox, ChangedEventArgs } from '@syncfusion/ej2-inputs';
import { IFileManager, NotifyArgs, ReadArgs, FileOpenEventArgs, FileOpenAction } from '../base/interface';
import { DropDownButton, MenuEventArgs, ItemModel } from '@syncfusion/ej2-splitbuttons';
import { read } from '../common/operations';
import { getLocaleText, searchWordHandler } from '../common/utility';
import * as events from '../base/constant';
import * as CLS from '../base/classes';
import { SearchSettingsModel } from '../models';

/**
 * A breadcrumb item of the overflow sub-menu.
 *
 * `utext` carries the path of the segment that the item navigates to. The
 * `DropDownButton` `ItemModel` contract does not declare it, so it is added
 * here as an extension of the dependency's item shape.
 */
interface BreadCrumbSubMenuItem extends ItemModel {
    /** The path of the breadcrumb segment that the item navigates to. */
    utext?: string;
}

/**
 * The minimum width that has to be left free when a breadcrumb segment is
 * moved into the overflow sub-menu. Below this width the segment is
 * collapsed into the sub-menu instead of being shown.
 */
const OVERFLOW_MINIMUM_WIDTH: number = 40;

/**
 * BreadCrumbBar module
 *
 * Renders the current path as clickable breadcrumb segments, keeps an
 * integrated search box next to them, and collapses the segments that do not
 * fit into an overflow sub-menu.
 */
export class BreadCrumbBar {

    /* Internal variables */

    /**
     * The File Manager instance that owns this module.
     */
    private parent: IFileManager;

    /**
     * The current path of the File Manager.
     */
    public addressPath: string = '';

    /**
     * The path of the breadcrumb segment that was navigated to last.
     */
    public addressBarLink: string = '';

    /**
     * The TextBox instance that renders the search input next to the segments.
     */
    public searchObj: TextBox;

    /**
     * The DropDownButton that renders the collapsed breadcrumb segments.
     */
    private subMenuObj: DropDownButton;

    /**
     * The keyboard handler bound to the breadcrumb navigation element.
     */
    private keyboardModule: KeyboardEvents;

    /**
     * The timer that debounces the search while typing.
     */
    private searchTimer: number = null;

    /**
     * The keyboard key configuration of the breadcrumb navigation element.
     */
    private keyConfigs: { [key: string]: string };

    /**
     * The width of the search wrapper cached while the mobile filter is open.
     */
    private searchWrapWidth: number = null;

    /**
     * The bound `mousedown` handler of the search box clear button.
     */
    private boundSearchChangeHandler: (args?: ChangedEventArgs) => void;

    /**
     * The bound `keyup` handler of the search box.
     */
    private boundOnKeyUp: (args?: Event) => void;

    /**
     * The search icon that reveals the search box on mobile.
     */
    private searchIcon: Element | null = null;

    /**
     * The element that follows the search box in the DOM.
     */
    private searchSibling: Element | null = null;

    /**
     * Set to `true` when the `fileOpen` event of a drag-and-drop navigation is cancelled.
     */
    public breadcrumbFileOpenArgsCancel: boolean = false;

    /**
     * constructor for addressbar module
     *
     * @hidden
     * @param {IFileManager} parent - specifies parent element.
     * @private
     *
     */
    constructor(parent?: IFileManager) {
        this.parent = parent;
        this.keyConfigs = {
            enter: 'enter'
        };
        this.boundSearchChangeHandler = this.searchChangeHandler.bind(this);
        this.boundOnKeyUp = this.onKeyUp.bind(this);
        this.render();
    }

    /**
     * Applies the search settings to the search box whenever the
     * `searchSettings` property of the File Manager changes.
     *
     * @param {NotifyArgs} e - The property-change notification. `e.module`
     * names the module that owns the change and `e.newProp` carries the
     * changed property values.
     * @returns {void}
     */
    private onPropertyChanged(e: NotifyArgs): void {
        if (e.module !== this.getModuleName() && e.module !== 'common') {
            return;
        }
        for (const prop of Object.keys(e.newProp)) {
            const value: SearchSettingsModel = e.newProp.searchSettings;
            switch (prop) {
            case 'searchSettings':
                if (!isNullOrUndefined(value.allowSearchOnTyping)) {
                    this.searchEventBind(value.allowSearchOnTyping);
                }
                if (this.parent.breadcrumbbarModule.searchObj.value && this.parent.breadcrumbbarModule.searchObj.value !== '' &&
                        !(!isNullOrUndefined(value.allowSearchOnTyping) && isNullOrUndefined(value.filterType) &&
                            isNullOrUndefined(value.ignoreCase))) {
                    searchWordHandler(this.parent, this.parent.breadcrumbbarModule.searchObj.value, false);
                }
                break;
            }
        }
    }

    /**
     * Renders the breadcrumb navigation element and binds its listeners.
     *
     * @returns {void}
     */
    private render(): void {
        this.setBreadcrumbNavAttributes();
        this.addEventListener();
    }

    /**
     * Sets the ARIA label of the breadcrumb navigation element.
     *
     * @returns {void}
     */
    private setBreadcrumbNavAttributes(): void {
        const navElement: HTMLElement = this.parent && this.parent.breadCrumbNavElement;
        if (navElement) {
            navElement.setAttribute('aria-label', 'Breadcrumb');
        }
    }

    /**
     * Rebuilds the breadcrumb segments for the current path of the File Manager.
     *
     * @param {ReadArgs} [args] - The read arguments of the request that changed
     * the path. When `args.isFileOpenPrevent` is set the rebuild is skipped so
     * that a cancelled drag-and-drop navigation keeps the previous segments.
     * @returns {void}
     */
    public onPathChange(args?: ReadArgs): void {
        if (args && args.isFileOpenPrevent) {
            return;
        }
        const pathNames: string[] = this.parent.pathNames;
        if (pathNames.length === 0) {
            return;
        }
        const paths: string[] = this.parent.path.split('/');
        const addressbarUL: HTMLElement = this.parent.createElement('ul', { className: 'e-addressbar-ul' });
        for (let i: number = 0; i < pathNames.length; i++) {
            addressbarUL.appendChild(this.createBreadCrumbItem(pathNames, paths, i));
        }
        this.replaceAddressBar(addressbarUL);
        this.updateBreadCrumbBar(addressbarUL);
    }

    /**
     * Creates the list item of a single breadcrumb segment.
     *
     * @param {string[]} pathNames - The names of every segment of the current path.
     * @param {string[]} paths - The path of every segment of the current path,
     * split on the `/` separator.
     * @param {number} index - The zero based index of the segment to create.
     * @returns {HTMLElement} The list item that holds the segment link.
     */
    private createBreadCrumbItem(pathNames: string[], paths: string[], index: number): HTMLElement {
        const addressbarLI: HTMLElement = this.parent.createElement('li', { className: 'e-address-list-item' });
        addressbarLI.setAttribute('data-utext', this.getSegmentPath(paths, index));
        if (index !== 0) {
            const icon: HTMLElement = createElement('span', { className: CLS.ICONS });
            addressbarLI.appendChild(icon);
        }
        addressbarLI.setAttribute('aria-label', pathNames.slice(0, index + 1).join(' / '));
        addressbarLI.appendChild(this.createBreadCrumbLink(pathNames, index));
        return addressbarLI;
    }

    /**
     * Builds the navigable path of a breadcrumb segment.
     *
     * @param {string[]} paths - The path of every segment of the current path,
     * split on the `/` separator.
     * @param {number} index - The zero based index of the segment.
     * @returns {string} The path of the segment, terminated by a `/` separator.
     */
    private getSegmentPath(paths: string[], index: number): string {
        let segmentPath: string = '';
        for (let i: number = 0; i <= index; i++) {
            segmentPath = segmentPath + paths[i as number] + '/';
        }
        return segmentPath;
    }

    /**
     * Creates the anchor element of a breadcrumb segment.
     *
     * @param {string[]} pathNames - The names of every segment of the current path.
     * @param {number} index - The zero based index of the segment to create.
     * @returns {HTMLElement} The anchor element that navigates to the segment.
     */
    private createBreadCrumbLink(pathNames: string[], index: number): HTMLElement {
        const addressATag: HTMLElement = createElement('a', { className: CLS.LIST_TEXT });
        addressATag.setAttribute('tabindex', '0');
        if (index === pathNames.length - 1) {
            addressATag.setAttribute('aria-current', 'page');
        }
        addressATag.setAttribute('role', 'link');
        addressATag.innerText = pathNames[index as number];
        return addressATag;
    }

    /**
     * Replaces the rendered breadcrumb segments with the given list element.
     *
     * @param {HTMLElement} addressbarUL - The list element that holds the new segments.
     * @returns {void}
     */
    private replaceAddressBar(addressbarUL: HTMLElement): void {
        const ulElement: Element = this.parent.breadCrumbNavElement.querySelector('.e-addressbar-ul');
        if (!isNullOrUndefined(ulElement)) {
            if (!isNullOrUndefined(this.subMenuObj)) {
                this.subMenuObj.destroy();
            }
            remove(ulElement);
        }
        const searchWrap: Element = this.parent.breadCrumbNavElement.querySelector('.e-search-wrap');
        if (!searchWrap) {
            this.parent.breadCrumbNavElement.insertBefore(addressbarUL, searchWrap);
        } else {
            this.parent.breadCrumbNavElement.appendChild(addressbarUL);
        }
    }

    /* istanbul ignore next */
    /**
     * Fits the breadcrumb segments into the available width and collapses the
     * ones that do not fit into an overflow sub-menu.
     *
     * @param {HTMLElement} addresBarUL - The list element that holds the rendered segments.
     * @returns {void}
     */
    private updateBreadCrumbBar(addresBarUL: HTMLElement): void {
        const liElements: NodeListOf<Element> = addresBarUL.querySelectorAll('li');
        const ulElement: Element = this.parent.breadCrumbNavElement.querySelector('.e-addressbar-ul');
        const style: CSSStyleDeclaration = window.getComputedStyle(ulElement, null);
        const pRight: number = parseFloat(style.getPropertyValue('padding-right'));
        const pLeft: number = parseFloat(style.getPropertyValue('padding-left'));
        let breadCrumbBarWidth: number = (<HTMLElement>ulElement).offsetWidth - pRight - pLeft;
        const addressbarUL: HTMLElement = this.parent.createElement('ul', { className: 'e-addressbar-ul' });
        const liElementsWidths: number[] = this.getElementWidths(liElements);
        const liElementsWidth: number = this.getTotalWidth(liElementsWidths);
        if (!isNullOrUndefined(ulElement)) {
            remove(ulElement);
        }
        this.createSearchBox();
        const searchWrap: HTMLElement = this.parent.breadCrumbNavElement.querySelector('.e-search-wrap');
        breadCrumbBarWidth = breadCrumbBarWidth - (this.searchWrapWidth ? this.searchWrapWidth : searchWrap.offsetWidth);
        if (liElementsWidth > breadCrumbBarWidth) {
            this.collapseOverflowItems(addressbarUL, liElements, liElementsWidths, breadCrumbBarWidth);
            this.parent.breadCrumbNavElement.insertBefore(addressbarUL, searchWrap);
        } else {
            this.parent.breadCrumbNavElement.insertBefore(addresBarUL, searchWrap);
        }
    }

    /* istanbul ignore next */
    /**
     * Collects the rendered width of every breadcrumb segment.
     *
     * @param {NodeListOf<Element>} liElements - The rendered breadcrumb segments.
     * @returns {number[]} The width of every segment, in render order.
     */
    private getElementWidths(liElements: NodeListOf<Element>): number[] {
        const liElementsWidths: number[] = [];
        for (let i: number = 0; i < liElements.length; i++) {
            liElementsWidths.push(liElements[i as number].clientWidth);
        }
        return liElementsWidths;
    }

    /* istanbul ignore next */
    /**
     * Sums up the rendered width of every breadcrumb segment.
     *
     * @param {number[]} liElementsWidths - The width of every rendered segment.
     * @returns {number} The sum of the width of all segments.
     */
    private getTotalWidth(liElementsWidths: number[]): number {
        let totalWidth: number = 0;
        for (let i: number = 0; i < liElementsWidths.length; i++) {
            totalWidth = totalWidth + liElementsWidths[i as number];
        }
        return totalWidth;
    }

    /* istanbul ignore next */
    /**
     * Moves the segments that do not fit into the available width into an
     * overflow sub-menu that is rendered as the first item of the bar.
     *
     * @param {HTMLElement} addressbarUL - The list element that receives the visible segments.
     * @param {NodeListOf<Element>} liElements - The rendered breadcrumb segments.
     * @param {number[]} liElementsWidths - The width of every rendered segment.
     * @param {number} breadCrumbBarWidth - The width that the segments have to fit into.
     * @returns {void}
     */
    private collapseOverflowItems(addressbarUL: HTMLElement, liElements: NodeListOf<Element>,
                                  liElementsWidths: number[], breadCrumbBarWidth: number): void {
        let i: number = liElements.length;
        while (i--) {
            const diff: number = breadCrumbBarWidth - liElementsWidths[i as number];
            if (diff > OVERFLOW_MINIMUM_WIDTH) {
                addressbarUL.insertBefore(liElements[i as number], addressbarUL.querySelector('li'));
                breadCrumbBarWidth = diff;
            } else {
                this.createOverflowMenu(addressbarUL, liElements, i);
                break;
            }
        }
    }

    /* istanbul ignore next */
    /**
     * Creates the overflow sub-menu that holds the segments that do not fit.
     *
     * @param {HTMLElement} addressbarUL - The list element that receives the sub-menu.
     * @param {NodeListOf<Element>} liElements - The rendered breadcrumb segments.
     * @param {number} index - The index of the last segment that does not fit.
     * @returns {void}
     */
    private createOverflowMenu(addressbarUL: HTMLElement, liElements: NodeListOf<Element>, index: number): void {
        const items: BreadCrumbSubMenuItem[] = [];
        for (let j: number = 0; j <= index; j++) {
            const liElement: Element = liElements[j as number];
            items.push({
                text: (<HTMLElement>liElement).innerText,
                utext: liElement.getAttribute('data-utext')
            });
        }
        const subMenuLi: HTMLElement = this.parent.createElement('li', { className: 'e-breadcrumb-menu' });
        const attributes: Object = { className: 'e-breadcrumb-submenu' };
        const subMenuSpan: HTMLElement = this.parent.createElement('button', attributes);
        subMenuLi.appendChild(subMenuSpan);
        addressbarUL.insertBefore(subMenuLi, addressbarUL.querySelector('li'));
        this.subMenuObj = new DropDownButton({
            items: items,
            cssClass: 'e-caret-hide e-submenu',
            iconCss: CLS.ICON_BREADCRUMB,
            iconPosition: 'Top',
            enableHtmlSanitizer: this.parent.enableHtmlSanitizer,
            beforeItemRender: this.addSubMenuAttributes.bind(this),
            select: this.subMenuSelectOperations.bind(this)
        });
        this.subMenuObj.isStringTemplate = true;
        this.subMenuObj.appendTo(subMenuSpan);
    }

    /* istanbul ignore next */
    /**
     * Creates the search box that is rendered next to the breadcrumb segments.
     *
     * @returns {void}
     */
    private createSearchBox(): void {
        const searchContainer: HTMLElement = this.parent.createElement('div');
        searchContainer.setAttribute('class', 'e-search-wrap');
        const id: string = this.parent.element.id + CLS.SEARCH_ID;
        const searchInput: HTMLElement = createElement('input', { id: id,
            attrs: { autocomplete: 'off', 'aria-label': getLocaleText(this.parent, 'Search') } });
        searchContainer.appendChild(searchInput);
        const searchEle: Element = this.parent.breadCrumbNavElement.querySelector('.e-search-wrap .e-input');
        if (isNullOrUndefined(searchEle)) {
            this.parent.breadCrumbNavElement.appendChild(searchContainer);
            this.searchIcon = createElement('span', { className: 'e-icons e-fe-search' });
            EventHandler.add(this.searchIcon, 'click', this.onShowInput, this);
            searchInput.parentElement.insertBefore(this.searchIcon, searchInput);
            this.searchObj = new TextBox({
                value: '',
                showClearButton: true,
                placeholder: getLocaleText(this.parent, 'Search'),
                focus: this.onFocus.bind(this),
                blur: this.onBlur.bind(this)
            });
            this.searchObj.appendTo('#' + this.parent.element.id + CLS.SEARCH_ID);
            this.searchEventBind(this.parent.searchSettings.allowSearchOnTyping);
            this.searchSibling = this.searchObj.element.nextElementSibling;
            EventHandler.add(this.searchSibling, 'mousedown', this.boundSearchChangeHandler, this);
            EventHandler.add(this.searchObj.element, 'keyup', this.boundOnKeyUp, this);
        }
    }

    /* istanbul ignore next */
    /**
     * Adds the focus class to the search wrapper when the search box is focused.
     *
     * @returns {void}
     */
    private onFocus(): void {
        const wrap: Element = closest(this.searchObj.element, '.e-search-wrap');
        wrap.classList.add('e-focus');
    }

    /* istanbul ignore next */
    /**
     * Notifies the File Manager that the column that has to be searched changed.
     *
     * @returns {void}
     */
    private onKeyUp(): void {
        this.parent.notify(events.pathColumn, { args: this.parent });
    }

    /* istanbul ignore next */
    /**
     * Removes the focus class from the search wrapper when the search box loses focus.
     *
     * @returns {void}
     */
    private onBlur(): void {
        const wrap: Element = closest(this.searchObj.element, '.e-search-wrap');
        wrap.classList.remove('e-focus');
    }

    /* istanbul ignore next */
    /**
     * Navigates to the path of the sub-menu item that was selected.
     *
     * @param {MenuEventArgs} event - The select event of the overflow sub-menu.
     * `event.element` holds the clicked item.
     * @returns {void}
     */
    private subMenuSelectOperations(event: MenuEventArgs): void {
        const args: Object = { target: event.element };
        this.addressPathClickHandler(<Event>args);
    }

    /* istanbul ignore next */
    /**
     * Adds the path of a sub-menu item to the item element so that the path
     * can be read back when the item is selected.
     *
     * @param {MenuEventArgs} args - The before-item-render event of the overflow
     * sub-menu. `args.item` holds the item data and `args.element` the rendered item.
     * @returns {void}
     */
    private addSubMenuAttributes(args: MenuEventArgs): void {
        args.element.setAttribute('data-utext', getValue('utext', args.item));
        const anchor: HTMLElement = this.parent.createElement('a', { className: 'e-list-text' });
        args.element.appendChild(anchor);
    }

    /**
     * Binds the search box to the `input` event when searching on typing is
     * allowed and to the `change` event otherwise.
     *
     * @param {boolean} allow - `true` to search while typing, `false` to search
     * only after the search box lost focus.
     * @returns {void}
     */
    private searchEventBind(allow: boolean): void {
        if (allow) {
            this.searchObj.input = this.searchChangeHandler.bind(this);
            this.searchObj.change = null;
        } else {
            this.searchObj.change = this.searchChangeHandler.bind(this);
            this.searchObj.input = null;
        }
    }

    /**
     * Filters the current view with the text that was entered in the search box.
     *
     * @param {ChangedEventArgs} [args] - The change event of the search box.
     * `args.value` holds the entered text.
     * @returns {void}
     */
    private searchChangeHandler(args?: ChangedEventArgs): void {
        if (!isNullOrUndefined(args.value)) {
            this.parent.isFiltered = false;
            if (this.parent.searchSettings.allowSearchOnTyping) {
                window.clearTimeout(this.searchTimer);
                this.searchTimer = window.setTimeout(() => { searchWordHandler(this.parent, args.value, false); }, 300);
            } else {
                searchWordHandler(this.parent, args.value, false);
            }
        }
    }

    /**
     * Navigates to the path of the breadcrumb segment that was clicked.
     *
     * @param {Event} e - The click or keyboard event of the breadcrumb bar.
     * `e.target` holds the clicked segment.
     * @param {FileOpenAction} [action] - The action that triggered the
     * navigation. Defaults to `FileOpenAction.DoubleClick`.
     * @returns {void}
     */
    private addressPathClickHandler(e: Event, action: FileOpenAction = FileOpenAction.DoubleClick): void {
        const li: HTMLElement = (<HTMLElement>e.target);
        if (li.nodeName === 'LI' || li.nodeName === 'A') {
            const node: Element = li.nodeName === 'LI' ? li.children[0] : li;
            if (!isNullOrUndefined(node)) {
                this.parent.isFiltered = false;
                const currentPath: string = this.updatePath((<HTMLElement>node));
                this.parent.itemData = [getValue(this.parent.pathId[this.parent.pathId.length - 1], this.parent.feParent)];
                this.triggerFileOpen(this.parent.itemData[0], action);
                read(this.parent, events.pathChanged, currentPath);
                const treeNodeId: string = this.parent.pathId[this.parent.pathId.length - 1];
                this.parent.notify(events.updateTreeSelection, { module: 'treeview', selectedNode: treeNodeId });
            }
        }
    }

    /**
     * Triggers the `fileOpen` event for the navigated folder.
     *
     * @param {Object} data - The data of the folder that is opened.
     * @param {FileOpenAction} [action] - The action that triggered the navigation.
     * @returns {void}
     */
    private triggerFileOpen(data: Object, action?: FileOpenAction): void {
        const eventArgs: FileOpenEventArgs = { cancel: false, fileDetails: data, module: 'BreadCrumbBar', action: action };
        delete eventArgs.cancel;
        this.parent.trigger('fileOpen', eventArgs);
    }

    /* istanbul ignore next */
    /**
     * Shows or hides the search box on mobile devices.
     *
     * @returns {void}
     */
    private onShowInput(): void {
        if (this.parent.isMobile) {
            if (this.parent.element.classList.contains(CLS.FILTER)) {
                removeClass([this.parent.element], CLS.FILTER);
                this.searchWrapWidth = null;
            } else {
                const searchWrap: HTMLElement = this.parent.breadCrumbNavElement.querySelector('.e-search-wrap');
                this.searchWrapWidth = searchWrap.offsetWidth;
                addClass([this.parent.element], CLS.FILTER);
                this.searchObj.element.focus();
            }
        }
    }

    /**
     * Updates the path of the File Manager to the path of the clicked segment.
     *
     * @param {HTMLElement} list - The clicked segment element.
     * @returns {string} The new path of the File Manager.
     */
    private updatePath(list: HTMLElement): string {
        const li: Element = closest(list, 'li');
        const liElementId: string = li.getAttribute('data-utext');
        this.addressBarLink = liElementId;
        const link: string[] = this.addressBarLink.split('/');
        const ids: string[] = this.parent.pathId;
        const names: string[] = this.parent.pathNames;
        this.parent.pathId = [];
        this.parent.pathNames = [];
        let newpath: string = '';
        for (let i: number = 0, len: number = link.length - 1; i < len; i++) {
            this.parent.pathId.push(ids[i as number]);
            this.parent.pathNames.push(names[i as number]);
            newpath += link[i as number] + '/';
        }
        this.parent.setProperties({ path: newpath }, true);
        return newpath;
    }

    /**
     * Refreshes the breadcrumb segments and clears the search box.
     *
     * @returns {void}
     */
    private onUpdatePath(): void {
        this.onPathChange();
        this.removeSearchValue();
    }

    /**
     * Refreshes the breadcrumb segments after a file was created.
     *
     * @returns {void}
     */
    private onCreateEnd(): void {
        this.onPathChange();
    }

    /**
     * Refreshes the breadcrumb segments after a file was renamed.
     *
     * @returns {void}
     */
    private onRenameEnd(): void {
        this.onPathChange();
    }

    /* istanbul ignore next */
    /**
     * Refreshes the breadcrumb segments after a file was deleted.
     *
     * @returns {void}
     */
    private onDeleteEnd(): void {
        this.onUpdatePath();
    }

    /* istanbul ignore next */
    /**
     * Clears the text that was entered in the search box.
     *
     * @returns {void}
     */
    private removeSearchValue(): void {
        this.parent.isFiltered = false;
        if (this.searchObj && (this.searchObj.value !== '' || this.searchObj.element.value !== '')) {
            this.searchObj.value = '';
            this.searchObj.element.value = '';
            this.searchObj.dataBind();
        }
    }

    /**
     * Refreshes the breadcrumb segments when the layout of the File Manager changed.
     *
     * @returns {void}
     */
    private onResize(): void {
        this.onPathChange();
    }

    /**
     * Refreshes the breadcrumb segments after files were pasted.
     *
     * @returns {void}
     */
    private onPasteEnd(): void {
        this.onPathChange();
    }

    /**
     * Binds the listeners of the breadcrumb bar to the File Manager.
     *
     * @returns {void}
     */
    private addEventListener(): void {
        this.keyboardModule = new KeyboardEvents(
            this.parent.breadCrumbBarNavigation,
            {
                keyAction: this.keyActionHandler.bind(this),
                keyConfigs: this.keyConfigs,
                eventName: 'keydown'
            }
        );
        this.parent.on(events.modelChanged, this.onPropertyChanged, this);
        EventHandler.add(this.parent.breadCrumbBarNavigation, 'click', this.addressPathClickHandler, this);
        this.parent.on(events.destroy, this.destroy, this);
        this.parent.on(events.pathChanged, this.onUpdatePath, this);
        this.parent.on(events.finalizeEnd, this.onUpdatePath, this);
        this.parent.on(events.refreshEnd, this.onUpdatePath, this);
        this.parent.on(events.openEnd, this.onUpdatePath, this);
        this.parent.on(events.createEnd, this.onCreateEnd, this);
        this.parent.on(events.renameEnd, this.onRenameEnd, this);
        this.parent.on(events.deleteEnd, this.onDeleteEnd, this);
        this.parent.on(events.splitterResize, this.onResize, this);
        this.parent.on(events.pasteEnd, this.onPasteEnd, this);
        this.parent.on(events.resizeEnd, this.onResize, this);
        this.parent.on(events.searchTextChange, this.onSearchTextChange, this);
        this.parent.on(events.dropInit, this.onDropInit, this);
        this.parent.on(events.layoutRefresh, this.onResize, this);
        this.parent.on(events.dropPath, this.onPathChange, this);
    }

    /**
     * Navigates to the focused breadcrumb segment when the Enter key is pressed.
     *
     * @param {KeyboardEventArgs} e - The keyboard event of the breadcrumb bar.
     * `e.action` holds the name of the pressed key combination.
     * @returns {void}
     */
    private keyActionHandler(e: KeyboardEventArgs): void {
        switch (e.action) {
        case 'enter':
            this.addressPathClickHandler(e, FileOpenAction.KeyboardEnter);
            break;
        }
    }

    /**
     * Unbinds the listeners of the breadcrumb bar from the File Manager.
     *
     * @returns {void}
     */
    private removeEventListener(): void {
        this.keyboardModule.destroy();
        this.parent.off(events.pathChanged, this.onUpdatePath);
        this.parent.off(events.finalizeEnd, this.onUpdatePath);
        this.parent.off(events.refreshEnd, this.onUpdatePath);
        this.parent.off(events.openEnd, this.onUpdatePath);
        this.parent.off(events.pasteEnd, this.onPasteEnd);
        this.parent.off(events.createEnd, this.onCreateEnd);
        this.parent.off(events.renameEnd, this.onRenameEnd);
        this.parent.off(events.deleteEnd, this.onDeleteEnd);
        this.parent.off(events.splitterResize, this.onResize);
        this.parent.off(events.resizeEnd, this.onResize);
        this.parent.off(events.searchTextChange, this.onSearchTextChange);
        this.parent.off(events.dropInit, this.onDropInit);
        this.parent.off(events.layoutRefresh, this.onResize);
        this.parent.off(events.dropPath, this.onPathChange);

        if (this.parent.breadCrumbBarNavigation) {
            EventHandler.remove(this.parent.breadCrumbBarNavigation, 'click', this.addressPathClickHandler);
        }
        if (this.searchIcon) {
            EventHandler.remove(this.searchIcon, 'click', this.onShowInput);
        }
        if (this.searchSibling) {
            EventHandler.remove(this.searchSibling, 'mousedown', this.boundSearchChangeHandler);
        }
        if (this.searchObj && this.searchObj.element) {
            EventHandler.remove(this.searchObj.element, 'keyup', this.boundOnKeyUp);
        }
    }

    /* istanbul ignore next */
    /**
     * Prepares the path of the folder that a file is dropped onto.
     *
     * @param {DragEventArgs} args - The drag event of the drop operation.
     * `args.target` holds the breadcrumb segment that is dropped onto.
     * @returns {void}
     */
    private onDropInit(args: DragEventArgs): void {
        if (this.parent.targetModule === this.getModuleName()) {
            const liEle: Element = args.target.closest('li');
            const savedPath: string = this.parent.path;
            const savedPathNames: string[] = this.parent.pathNames.slice();
            const savedPathId: string[] = this.parent.pathId.slice();
            this.parent.dropPath = this.updatePath(<HTMLElement>(liEle.children[0]));
            this.parent.dropData = getValue(this.parent.pathId[this.parent.pathId.length - 1], this.parent.feParent);
            const eventArgs: FileOpenEventArgs = { cancel: false, fileDetails: this.parent.dropData, module: 'BreadCrumbBar', action: FileOpenAction.DragAndDrop};
            this.parent.trigger('fileOpen', eventArgs, (fileOpenArgs: FileOpenEventArgs) => {
                if (fileOpenArgs.cancel) {
                    this.breadcrumbFileOpenArgsCancel = fileOpenArgs.cancel;
                    this.parent.setProperties({ path: savedPath }, true);
                    this.parent.pathNames = savedPathNames;
                    this.parent.pathId = savedPathId;
                }
            });
            const treeNodeId: string = this.parent.pathId[this.parent.pathId.length - 1];
            this.parent.notify(events.updateTreeSelection, { module: 'treeview', selectedNode: treeNodeId });
        }
    }

    /**
     * For internal use only - Get the module name.
     *
     * @returns {string} - returns the module name
     * @private
     */
    private getModuleName(): string {
        return 'breadcrumbbar';
    }

    /**
     * Destroys the breadcrumb bar and releases the resources that it holds.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.parent.isDestroyed) { return; }
        this.removeEventListener();
        /* istanbul ignore next */
        if (!isNullOrUndefined(this.subMenuObj)) {
            this.subMenuObj.destroy();
        }
        if (!isNullOrUndefined(this.searchObj)) {
            this.searchObj.destroy();
        }
    }

    /**
     * Updates the placeholder of the search box with the name of the current folder.
     *
     * @param {ReadArgs} args - The read arguments of the request that changed the
     * path. `args.cwd.name` holds the name of the current folder.
     * @returns {void}
     */
    private onSearchTextChange(args: ReadArgs): void {
        this.searchObj.element.placeholder = (this.parent.searchSettings.placeholder != null) ? this.parent.searchSettings.placeholder : getLocaleText(this.parent, 'Search') + ' ' + getLocaleText(this.parent, args.cwd.name.toString());
    }
}
