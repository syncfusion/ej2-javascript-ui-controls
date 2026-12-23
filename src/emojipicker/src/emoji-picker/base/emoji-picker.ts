import { Component, INotifyPropertyChanged, NotifyPropertyChanges, Property, Collection, Event, EmitType } from '@syncfusion/ej2-base';
import { EventHandler, KeyboardEventArgs, L10n, addClass, removeClass, attributes, closest, detach, compile } from '@syncfusion/ej2-base';
import { getUniqueID, isNullOrUndefined, formatUnit, extend, deleteObject } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { Popup } from '@syncfusion/ej2-popups';
import { TextBox, InputEventArgs } from '@syncfusion/ej2-inputs';
import { EmojiPickerItem } from '../models/models';
import { EmojiPickerItemModel } from '../models/models-model';
import { emojiPickerClassNames as CLS, emojiPickerLocale, EMOJI_PICKER_RECENT_ID, EMOJI_PICKER_RECENT_ICON } from '../common/config';
import { emojiData } from '../common/emoji-data';
import { EmojiSearch } from '../actions/search';
import { RecentItems } from '../actions/recent';
import { CategoryToolbar } from '../renderer/toolbar';
import { EmojiGrid } from '../renderer/grid';
import { EmojiPickerModel } from './emoji-picker-model';
import { EmojiSelectEventArgs, EmojiSelectSource, EmojiPickerBeforeOpenCloseEventArgs } from './interface';
import { EmojiPickerOpenCloseEventArgs, EmojiSearchEventArgs, EmojiCategory } from './interface';

/**
 * The Emoji Picker component renders a button that opens a popup with a categorized, searchable emoji palette.
 * Selecting an emoji raises the `select` event; the application decides where the emoji is inserted.
 * ```html
 * <button id="element"></button>
 * ```
 * ```typescript
 * <script>
 * var emojiPickerObj = new EmojiPicker({ select: function (args) { console.log(args.item.value); } });
 * emojiPickerObj.appendTo("#element");
 * </script>
 * ```
 */
@NotifyPropertyChanges
export class EmojiPicker extends Component<HTMLButtonElement> implements INotifyPropertyChanged {
    /**
     * Popup instance of the Emoji Picker.
     *
     * @hidden
     */
    public popup: Popup;
    protected button: Button;
    private l10n: L10n;
    private searchModule: EmojiSearch;
    private recent: RecentItems;
    private categoryToolbar: CategoryToolbar;
    private grid: EmojiGrid;
    private textBox: TextBox;
    private wrapper: HTMLElement;
    private header: HTMLElement;
    private searchInput: HTMLInputElement;
    private toolbarElement: HTMLElement;
    private titleElement: HTMLElement;
    private contentElement: HTMLElement;
    private noResultElement: HTMLElement;
    private liveElement: HTMLElement;
    private liveEmojiElement: HTMLElement;
    private liveTextElement: HTMLElement;
    private categories: EmojiCategory[] = [];
    private itemLookup: { [key: string]: EmojiPickerItemModel } = {};
    private allItems: EmojiPickerItemModel[] = [];
    private activeCategoryName: string;
    private selectedValue: string = null;
    private query: string = '';
    private isContentRendered: boolean = false;
    private isRecentChanged: boolean = false;
    private liveToggle: boolean = false;
    private delegateMousedownHandler: Function;
    private scrollFrame: number = null;
    private windowResizeBound: () => void;

    /**
     * Specifies the element relative to which the popup is positioned.
     * It can be an element or a selector string of the element. If not specified or not found,
     * the host element is used as the positioning reference.
     *
     * @default null
     * @aspType string
     */
    @Property(null)
    public relateTo: HTMLElement | string;

    /**
     * Specifies whether to render the built-in button that toggles the popup visibility.
     *
     * @default true
     */
    @Property(true)
    public showButton: boolean;

    /**
     * Specifies whether focus returns to the host element when the popup closes
     * through item selection or the Escape key.
     *
     * @default true
     */
    @Property(true)
    public focusOnClose: boolean;

    /**
     * Defines class/multiple classes separated by a space for the Emoji Picker button and popup.
     *
     * @default ""
     */
    @Property('')
    public cssClass: string;

    /**
     * Specifies whether the Emoji Picker is disabled.
     *
     * @default false
     */
    @Property(false)
    public disabled: boolean;

    /**
     * Defines class/multiple classes separated by a space for the icon of the Emoji Picker button.
     * The button shows only this icon; its accessible name is the localized `emojiPicker` text.
     *
     * @default "e-icons e-emoji"
     */
    @Property('e-icons e-emoji')
    public iconCss: string;

    /**
     * Specifies the items of the Emoji Picker. When it is empty, the built-in emoji set is used.
     * Items that have a `groupBy` value are shown in categories with the category toolbar.
     * Items without a `groupBy` value are shown in one flat grid.
     *
     * @default []
     */
    @Collection<EmojiPickerItemModel>([], EmojiPickerItem)
    public items: EmojiPickerItemModel[];

    /**
     * Specifies whether the search box is shown in the popup.
     *
     * @default true
     */
    @Property(true)
    public enableSearch: boolean;

    /**
     * Specifies whether the recently selected items are shown as the first category.
     * Recent items are tracked per instance; set `enablePersistence` to keep them across page loads.
     *
     * @default true
     */
    @Property(true)
    public showRecent: boolean;

    /**
     * Specifies the template of an item. It can be a template string, a selector of a template element or a function.
     *
     * @default null
     * @aspType string
     */
    @Property(null)
    public itemTemplate: string | Function;

    /**
     * Specifies the width of the popup. It can be a number in pixels or a valid CSS unit.
     * When it is `auto`, the width defined by the theme is used.
     *
     * @default "auto"
     * @aspType string
     */
    @Property('auto')
    public popupWidth: string | number;

    /**
     * Specifies the height of the popup. It can be a number in pixels or a valid CSS unit.
     * When it is `auto`, the height defined by the theme is used.
     *
     * @default "auto"
     * @aspType string
     */
    @Property('auto')
    public popupHeight: string | number;

    /**
     * Triggers once the component rendering is completed.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Event>;

    /**
     * Triggers before the popup opens. Set `cancel` to `true` to keep it closed.
     *
     * @event beforeOpen
     */
    @Event()
    public beforeOpen: EmitType<EmojiPickerBeforeOpenCloseEventArgs>;

    /**
     * Triggers after the popup opens.
     *
     * @event open
     */
    @Event()
    public open: EmitType<EmojiPickerOpenCloseEventArgs>;

    /**
     * Triggers before the popup closes. Set `cancel` to `true` to keep it open.
     *
     * @event beforeClose
     */
    @Event()
    public beforeClose: EmitType<EmojiPickerBeforeOpenCloseEventArgs>;

    /**
     * Triggers after the popup closes.
     *
     * @event close
     */
    @Event()
    public close: EmitType<EmojiPickerOpenCloseEventArgs>;

    /**
     * Triggers when an item is selected. Set `cancel` to `true` to ignore the selection.
     *
     * @event select
     */
    @Event()
    public select: EmitType<EmojiSelectEventArgs>;

    /**
     * Triggers when the search text changes.
     *
     * @event search
     */
    @Event()
    public search: EmitType<EmojiSearchEventArgs>;

    /**
     * Triggers when the component is destroyed.
     *
     * @event destroyed
     */
    @Event()
    public destroyed: EmitType<Event>;

    /**
     * Constructor for creating the widget.
     *
     * @param {EmojiPickerModel} options - Specifies the Emoji Picker model.
     * @param {string | HTMLButtonElement} element - Specifies the element.
     * @hidden
     */
    public constructor(options?: EmojiPickerModel, element?: string | HTMLButtonElement) {
        super(options, <string | HTMLButtonElement>element);
    }

    protected preRender(): void {
        this.l10n = new L10n('emojipicker', emojiPickerLocale, this.locale);
        this.searchModule = new EmojiSearch();
    }

    /**
     * Get the properties to be maintained in the persisted state.
     *
     * @returns {string} - Persist data
     */
    public getPersistData(): string {
        return this.addOnPersist([]);
    }

    /**
     * Get component name.
     *
     * @returns {string} - Module name
     * @private
     */
    public getModuleName(): string {
        return 'emoji-picker';
    }

    /**
     * Initialize the component rendering.
     *
     * @returns {void}
     * @private
     */
    public render(): void {
        this.initialize();
        if (!this.disabled) {
            this.wireEvents();
        }
        this.renderComplete();
    }

    /**
     * Opens the popup when it is closed, and closes it when it is open.
     *
     * @returns {void}
     */
    public toggle(): void {
        if (this.isOpen()) {
            this.closePopup();
        } else {
            this.openPopup();
        }
    }

    /**
     * Opens the popup.
     *
     * @returns {void}
     */
    public show(): void {
        if (!this.isOpen() && !this.disabled) {
            this.openPopup();
        }
    }

    /**
     * Closes the popup.
     *
     * @returns {void}
     */
    public hide(): void {
        if (this.isOpen()) {
            this.closePopup();
        }
    }

    /**
     * Sets the focus to the Emoji Picker button.
     *
     * @returns {void}
     */
    public focusIn(): void {
        this.element.focus();
    }

    /**
     * Destroys the widget.
     *
     * @returns {void}
     */
    public destroy(): void {
        const isOpen: boolean = this.isOpen();
        super.destroy();
        this.destroyContent();
        if (!this.disabled) {
            this.unWireEvents();
        }
        const popupElement: HTMLElement = this.popup.element;
        EventHandler.remove(popupElement, 'click', this.popupClickHandler);
        EventHandler.remove(popupElement, 'keydown', this.popupKeyHandler);
        EventHandler.remove(popupElement, 'mouseover focusin', this.hoverHandler);
        this.popup.destroy();
        removeClass([popupElement], ['e-popup-open', 'e-popup-close']);
        detach(popupElement);
        this.popup = null;
        if (isOpen) {
            removeClass([this.element], CLS.ACTIVE);
        }
        if (this.button) {
            this.button.destroy();
            this.button = null;
        }
        const classList: string[] = [CLS.ROOT].concat(this.getCssClasses(this.cssClass));
        removeClass([this.element], classList);
        ['aria-haspopup', 'aria-expanded', 'aria-owns', 'aria-label', 'type'].forEach((key: string) => {
            this.element.removeAttribute(key);
        });
        if (!this.element.getAttribute('class')) {
            this.element.removeAttribute('class');
        }
    }

    /**
     * Called internally if any of the property value changed.
     *
     * @param {EmojiPickerModel} newProp - Specifies new properties
     * @param {EmojiPickerModel} oldProp - Specifies old properties
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: EmojiPickerModel, oldProp: EmojiPickerModel): void {
        if (this.button) {
            this.button.setProperties(this.getButtonModel(newProp));
        }
        let isRefresh: boolean = false;
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'showButton':
                if (!this.disabled) {
                    this.unWireEvents();
                }
                if (this.button) {
                    this.button.destroy();
                    this.button = null;
                }
                if (this.showButton) {
                    this.createButton();
                }
                if (!this.disabled) {
                    this.wireEvents();
                }
                break;
            case 'relateTo':
                this.popup.setProperties({ relateTo: this.getAnchor() });
                this.windowResize();
                break;
            case 'disabled':
                if (newProp.disabled) {
                    this.unWireEvents();
                    this.hide();
                } else {
                    this.wireEvents();
                }
                break;
            case 'cssClass':
                removeClass([this.popup.element], this.getCssClasses(oldProp.cssClass));
                addClass([this.popup.element], this.getCssClasses(newProp.cssClass));
                break;
            case 'enableRtl':
                this.popup.setProperties({ enableRtl: newProp.enableRtl });
                isRefresh = true;
                break;
            case 'popupWidth':
            case 'popupHeight':
                this.setPopupSize();
                this.windowResize();
                break;
            case 'locale':
                this.l10n.setLocale(newProp.locale);
                this.updateAriaLabel();
                this.popup.element.setAttribute('aria-label', this.l10n.getConstant('emojiPicker'));
                isRefresh = true;
                break;
            case 'enablePersistence':
                this.recent.setStorageKey(this.getStorageKey());
                isRefresh = true;
                break;
            case 'items':
            case 'enableSearch':
            case 'showRecent':
            case 'itemTemplate':
                isRefresh = true;
                break;
            }
        }
        if (isRefresh) {
            this.refreshContent();
        }
    }

    /**
     * Creates the optional host Button.
     *
     * @returns {void}
     */
    private createButton(): void {
        this.button = new Button({
            iconCss: this.iconCss, cssClass: this.cssClass, disabled: this.disabled,
            enableRtl: this.enableRtl, enablePersistence: this.enablePersistence
        });
        this.button.createElement = this.createElement;
        this.button.appendTo(this.element);
    }

    /**
     * Resolves the external anchor with the backward-compatible host fallback.
     * A selector string that matches no element, or is invalid, falls back to the host element.
     *
     * @returns {HTMLElement} - Popup anchor.
     */
    private getAnchor(): HTMLElement {
        if (typeof this.relateTo === 'string') {
            try {
                return (document.querySelector(this.relateTo) as HTMLElement) || this.element;
            } catch (e) {
                return this.element;
            }
        }
        return this.relateTo || this.element;
    }

    private initialize(): void {
        if (this.showButton) {
            this.createButton();
        }
        if (!this.element.id) {
            this.element.id = getUniqueID('e-' + this.getModuleName());
        }
        attributes(this.element, { 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'type': 'button' });
        this.updateAriaLabel();
        this.recent = new RecentItems(this.getStorageKey());
        this.createPopup();
    }

    private createPopup(): void {
        const div: HTMLElement = this.createElement('div', { className: CLS.POPUP, id: this.element.id + '-popup' });
        document.body.appendChild(div);
        this.popup = new Popup(div, {
            relateTo: this.getAnchor(),
            collision: { X: 'fit', Y: 'flip' },
            position: { X: 'left', Y: 'bottom' },
            targetType: 'relative',
            enableRtl: this.enableRtl
        });
        attributes(this.popup.element, { 'role': 'dialog', 'aria-label': this.l10n.getConstant('emojiPicker') });
        addClass([this.popup.element], this.getCssClasses(this.cssClass));
        this.setPopupSize();
        this.popup.hide();
        EventHandler.add(this.popup.element, 'click', this.popupClickHandler, this);
        EventHandler.add(this.popup.element, 'keydown', this.popupKeyHandler, this);
        EventHandler.add(this.popup.element, 'mouseover focusin', this.hoverHandler, this);
    }

    private setPopupSize(): void {
        const popupElement: HTMLElement = this.popup.element;
        const isAutoWidth: boolean = isNullOrUndefined(this.popupWidth) || this.popupWidth === 'auto';
        const isAutoHeight: boolean = isNullOrUndefined(this.popupHeight) || this.popupHeight === 'auto';
        popupElement.style.width = isAutoWidth ? '' : formatUnit(this.popupWidth);
        popupElement.style.height = isAutoHeight ? '' : formatUnit(this.popupHeight);
        popupElement.classList[isAutoWidth ? 'remove' : 'add'](CLS.POPUP + '-width');
        popupElement.classList[isAutoHeight ? 'remove' : 'add'](CLS.POPUP + '-height');
    }

    private renderContent(): void {
        const idPrefix: string = this.popup.element.id;
        this.wrapper = this.createElement('div', { className: CLS.WRAPPER });
        if (this.enableSearch) {
            this.renderSearch(idPrefix);
        }
        this.toolbarElement = this.createElement('div', { className: CLS.TOOLBAR, id: idPrefix + '-toolbar' });
        this.titleElement = this.createElement('div', { className: CLS.TITLE, id: idPrefix + '-title', attrs: { 'aria-hidden': 'true' } });
        this.contentElement = this.createElement('div', { className: CLS.CONTENT });
        const gridElement: HTMLElement = this.createElement('div', { className: CLS.GRID, id: idPrefix + '-grid' });
        this.noResultElement = this.createElement('div', { className: CLS.NO_RESULT + ' ' + CLS.HIDE });
        this.noResultElement.textContent = this.l10n.getConstant('noResultsFound');
        const footer: HTMLElement = this.createElement('div', { className: CLS.FOOTER });
        this.liveElement = this.createElement('div', {
            className: CLS.LIVE, attrs: { 'aria-live': 'polite', 'aria-atomic': 'true', 'role': 'status' }
        });
        this.liveEmojiElement = this.createElement('span', { className: CLS.FOOTER_EMOJI });
        this.liveTextElement = this.createElement('span', { className: CLS.FOOTER_TEXT });
        this.liveElement.appendChild(this.liveEmojiElement);
        this.liveElement.appendChild(this.liveTextElement);
        const hint: HTMLElement = this.createElement('span', { className: CLS.FOOTER_HINT });
        hint.textContent = this.l10n.getConstant('escToClose');
        footer.appendChild(this.liveElement);
        footer.appendChild(hint);
        this.contentElement.appendChild(gridElement);
        this.contentElement.appendChild(this.noResultElement);
        this.wrapper.appendChild(this.toolbarElement);
        this.wrapper.appendChild(this.titleElement);
        this.wrapper.appendChild(this.contentElement);
        this.wrapper.appendChild(footer);
        this.popup.element.appendChild(this.wrapper);
        if (this.searchInput) {
            this.searchInput.setAttribute('aria-controls', gridElement.id);
        }
        this.grid = new EmojiGrid(gridElement, idPrefix, this.createElement);
        this.grid.setSelected(this.selectedValue);
        this.grid.setTemplate(this.compileTemplate());
        this.categoryToolbar = new CategoryToolbar(this.toolbarElement, this.categoryHandler.bind(this));
        this.updateCategories();
        this.showCategory(this.getActiveCategory());
        EventHandler.add(this.contentElement, 'scroll', this.contentScroll, this);
        this.isContentRendered = true;
    }

    private renderSearch(idPrefix: string): void {
        this.header = this.createElement('div', { className: CLS.HEADER });
        this.searchInput = this.createElement('input', {
            id: idPrefix + '-search',
            attrs: { 'type': 'text', 'autocomplete': 'off', 'aria-label': this.l10n.getConstant('searchEmoji') }
        }) as HTMLInputElement;
        this.header.appendChild(this.searchInput);
        this.wrapper.appendChild(this.header);
        this.textBox = new TextBox({
            placeholder: this.l10n.getConstant('searchEmoji'),
            showClearButton: true,
            cssClass: CLS.SEARCH,
            enableRtl: this.enableRtl,
            input: this.searchHandler.bind(this),
            change: this.searchChangeHandler.bind(this)
        });
        this.textBox.createElement = this.createElement;
        this.textBox.appendTo(this.searchInput);
    }

    private destroyContent(): void {
        if (!this.isContentRendered) {
            return;
        }
        if (this.textBox) {
            this.textBox.destroy();
            this.textBox = null;
        }
        EventHandler.remove(this.contentElement, 'scroll', this.contentScroll);
        this.cancelScrollFrame();
        this.categoryToolbar.destroy();
        this.grid.destroy();
        detach(this.wrapper);
        this.wrapper = null;
        this.header = null;
        this.searchInput = null;
        this.categoryToolbar = null;
        this.grid = null;
        this.query = '';
        this.isContentRendered = false;
    }

    private refreshContent(): void {
        if (!this.isContentRendered) {
            return;
        }
        const isOpen: boolean = this.isOpen();
        this.destroyContent();
        this.renderContent();
        if (isOpen) {
            this.categoryToolbar.refreshOverflow();
            this.focusFirstElement();
            this.windowResize();
        }
    }

    private compileTemplate(): Function {
        if (!this.itemTemplate) {
            return null;
        }
        if (typeof this.itemTemplate === 'string') {
            try {
                const templateElement: Element = document.querySelector(this.itemTemplate);
                if (templateElement) {
                    return compile(templateElement.innerHTML.trim());
                }
            } catch (e) {
                return compile(this.itemTemplate);
            }
        }
        return compile(this.itemTemplate);
    }

    private getSourceItems(): EmojiPickerItemModel[] {
        const items: EmojiPickerItemModel[] = this.items && this.items.length ? this.items : emojiData;
        return items.filter((item: EmojiPickerItemModel) => !isNullOrUndefined(item) && typeof item.value === 'string' && item.value !== '');
    }

    private updateCategories(): void {
        const idPrefix: string = this.element.id + '-category-';
        const groups: EmojiCategory[] = [];
        const groupMap: { [key: string]: EmojiCategory } = Object.create(null);
        const ungrouped: EmojiPickerItemModel[] = [];
        this.allItems = this.getSourceItems();
        this.itemLookup = Object.create(null);
        for (let i: number = 0; i < this.allItems.length; i++) {
            const item: EmojiPickerItemModel = this.allItems[i as number];
            if (!Object.prototype.hasOwnProperty.call(this.itemLookup, item.value)) {
                this.itemLookup[item.value] = item;
            }
            if (item.groupBy) {
                let group: EmojiCategory = groupMap[item.groupBy];
                if (!group) {
                    group = { id: idPrefix + groups.length, name: item.groupBy, icon: item.value, items: [] };
                    groupMap[item.groupBy] = group;
                    groups.push(group);
                }
                group.items.push(item);
            } else {
                ungrouped.push(item);
            }
        }
        if (ungrouped.length) {
            const name: string = this.l10n.getConstant('other');
            groups.push({ id: idPrefix + groups.length, name: name, icon: ungrouped[0].value, items: ungrouped });
        }
        this.recent.prune(this.itemLookup);
        this.categories = [];
        if (this.showRecent && this.recent.values.length) {
            this.categories.push({
                id: idPrefix + EMOJI_PICKER_RECENT_ID, name: this.l10n.getConstant('recentlyUsed'), icon: EMOJI_PICKER_RECENT_ICON,
                items: this.recent.values.map((value: string) => this.itemLookup[`${value}`])
            });
        }
        this.categories = this.categories.concat(groups);
        this.isRecentChanged = false;
        const showToolbar: boolean = this.categories.length > 1 || groups.length !== 1 || ungrouped.length === 0;
        const isFlat: boolean = !showToolbar || !this.categories.length;
        if (isFlat) {
            this.categoryToolbar.destroy();
        } else {
            this.categoryToolbar.render(this.categories, this.l10n.getConstant('emojiCategories'), this.enableRtl);
        }
        this.toolbarElement.classList[isFlat ? 'add' : 'remove'](CLS.HIDE);
        this.wrapper.classList[isFlat ? 'add' : 'remove'](CLS.FLAT);
    }

    private getActiveCategory(): EmojiCategory {
        const active: EmojiCategory = this.categories.filter((category: EmojiCategory) => category.name === this.activeCategoryName)[0];
        return active || this.categories[0] || null;
    }

    private showCategory(category: EmojiCategory): void {
        const name: string = category ? category.name : this.l10n.getConstant('emojiPicker');
        this.activeCategoryName = category ? category.name : null;
        this.categoryToolbar.setActive(category ? category.id : null);
        if (this.isGrouped()) {
            this.titleElement.style.display = 'none';
            this.grid.renderGroups(this.categories, this.l10n.getConstant('emojiPicker'));
            this.scrollToCategory(category.id);
        } else {
            const items: EmojiPickerItemModel[] = category ? category.items : [];
            this.titleElement.style.display = '';
            this.titleElement.textContent = name;
            this.grid.render(items, name);
            this.contentElement.scrollTop = 0;
        }
        this.noResultElement.classList[this.grid.items.length ? 'add' : 'remove'](CLS.HIDE);
        this.renderReactItemTemplates();
    }

    /**
     * Returns whether the grid renders all categories as scrolled groups.
     *
     * @returns {boolean} - `true` when the grid is grouped.
     */
    private isGrouped(): boolean {
        return !this.wrapper.classList.contains(CLS.FLAT);
    }

    /**
     * Scrolls the content so the group of the given category is in view.
     *
     * @param {string} id - Specifies the category identifier.
     * @returns {void}
     */
    private scrollToCategory(id: string): void {
        const group: HTMLElement = this.grid.getGroup(id);
        if (group) {
            this.contentElement.scrollTop = group.getBoundingClientRect().top - this.grid.element.getBoundingClientRect().top;
        }
    }

    private showSearchResults(items: EmojiPickerItemModel[]): void {
        const name: string = this.l10n.getConstant('searchResults');
        this.titleElement.style.display = '';
        this.titleElement.textContent = name;
        this.categoryToolbar.setActive(null);
        this.grid.render(items, name);
        this.contentElement.scrollTop = 0;
        this.noResultElement.classList[items.length ? 'add' : 'remove'](CLS.HIDE);
        this.renderReactItemTemplates();
        this.announce(items.length ? this.l10n.getConstant('resultsFound').replace('{0}', items.length.toString())
            : this.l10n.getConstant('noResultsFound'));
    }

    private renderReactItemTemplates(): void {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (this.itemTemplate && (this as any).isReact) {
            this.renderReactTemplates();
        }
    }

    private announce(text: string): void {
        this.liveToggle = !this.liveToggle;
        this.liveEmojiElement.textContent = '';
        this.liveTextElement.textContent = text + (this.liveToggle ? ' ' : '');
    }

    /**
     * Announces the hovered or focused emoji in the live region.
     *
     * @param {Event} e - Specifies the delegated mouseover or focusin event.
     * @returns {void}
     */
    private hoverHandler(e: Event): void {
        const index: number = this.grid ? this.grid.getIndex(e.target as Element) : -1;
        if (index < 0) {
            return;
        }
        const item: EmojiPickerItemModel = this.grid.items[index as number];
        const value: string = this.itemTemplate ? item.value : this.grid.getCell(index).textContent;
        const name: string = isNullOrUndefined(item.name) || item.name === '' ? value : item.name;
        const message: string = name === value ? value : value + ' ' + name;
        // Deduplicate: repeated mouseover/focusin of the same cell must not re-announce.
        if (this.liveElement.textContent === message) {
            return;
        }
        this.liveEmojiElement.textContent = name === value ? value : value + ' ';
        this.liveTextElement.textContent = name === value ? '' : name;
    }

    /**
     * Updates the active toolbar category while the grouped grid is scrolled.
     *
     * @returns {void}
     */
    private contentScroll(): void {
        if (this.scrollFrame === null) {
            this.scrollFrame = requestAnimationFrame((): void => this.updateActiveCategory());
        }
    }

    private updateActiveCategory(): void {
        this.scrollFrame = null;
        if (!this.isContentRendered || this.query || !this.isGrouped()) {
            return;
        }
        const content: HTMLElement = this.contentElement;
        const atBottom: boolean = content.scrollTop > 0 && content.scrollTop + content.clientHeight >= content.scrollHeight - 1;
        const id: string = atBottom ? this.categories[this.categories.length - 1].id
            : this.grid.getVisibleCategory(content.scrollTop);
        if (id && id !== this.categoryToolbar.activeId) {
            const category: EmojiCategory = this.categories.filter((item: EmojiCategory) => item.id === id)[0];
            this.activeCategoryName = category.name;
            this.categoryToolbar.setActive(id);
        }
    }

    private cancelScrollFrame(): void {
        if (this.scrollFrame !== null) {
            cancelAnimationFrame(this.scrollFrame);
            this.scrollFrame = null;
        }
    }

    private categoryHandler(category: EmojiCategory): void {
        if (this.query) {
            this.clearSearch(false);
            this.showCategory(category);
        } else {
            this.activeCategoryName = category.name;
            this.categoryToolbar.setActive(category.id);
            this.scrollToCategory(category.id);
        }
    }

    private searchHandler(args: InputEventArgs): void {
        this.filterItems(args.value);
    }

    private searchChangeHandler(args: { value: string }): void {
        if (!args.value && this.query) {
            this.filterItems('');
        }
    }

    private filterItems(value: string): void {
        this.query = value;
        let items: EmojiPickerItemModel[] = [];
        if (EmojiSearch.normalize(this.query)) {
            items = this.searchModule.filter(this.allItems, this.query);
            this.showSearchResults(items);
        } else {
            this.query = '';
            this.showCategory(this.getActiveCategory());
            this.announce(this.l10n.getConstant('resultsFound').replace('{0}', this.allItems.length.toString()));
        }
        const eventArgs: EmojiSearchEventArgs = { query: this.query, items: items };
        this.trigger('search', eventArgs);
    }

    private clearSearch(showCategory: boolean = true): void {
        this.query = '';
        this.searchInput.value = '';
        this.textBox.setProperties({ value: '' }, true);
        addClass([this.header.querySelector('.e-clear-icon')], 'e-clear-icon-hide');
        if (showCategory) {
            this.showCategory(this.getActiveCategory());
        }
        this.announce(this.l10n.getConstant('resultsFound').replace('{0}', this.allItems.length.toString()));
    }

    private selectItem(index: number, e: Event): void {
        const item: EmojiPickerItemModel = this.grid.items[index as number];
        let source: EmojiSelectSource = 'Category';
        if (this.query) {
            source = 'Search';
        } else {
            const group: HTMLElement = closest(this.grid.getCell(index), '.' + CLS.GROUP) as HTMLElement;
            if (group && group.getAttribute('data-category') === this.element.id + '-category-' + EMOJI_PICKER_RECENT_ID) {
                source = 'Recent';
            }
        }
        const eventArgs: EmojiSelectEventArgs = { item: item, element: this.grid.getCell(index), source: source, event: e, cancel: false };
        this.trigger('select', eventArgs, (observedArgs: EmojiSelectEventArgs) => {
            if (!observedArgs.cancel) {
                this.selectedValue = item.value;
                this.grid.setSelected(item.value);
                this.recordRecent(item);
                this.closePopup(e, this.element);
            }
        });
    }

    private openPopup(e: Event = null): void {
        if (!this.isContentRendered) {
            this.renderContent();
        } else if (this.isRecentChanged) {
            this.updateCategories();
            this.showCategory(this.getActiveCategory());
        }
        const eventArgs: EmojiPickerBeforeOpenCloseEventArgs = { element: this.popup.element, event: e, cancel: false };
        this.trigger('beforeOpen', eventArgs, (observedArgs: EmojiPickerBeforeOpenCloseEventArgs) => {
            if (observedArgs.cancel) {
                return;
            }
            this.popup.show(null, this.getAnchor());
            addClass([this.element], CLS.ACTIVE);
            attributes(this.element, { 'aria-expanded': 'true', 'aria-owns': this.popup.element.id });
            if (this.enableRtl) {
                this.setRtlPosition();
            }
            this.categoryToolbar.refreshOverflow();
            this.contentElement.scrollTop = 0;
            const category: EmojiCategory = this.categories[0];
            if (category) {
                this.activeCategoryName = category.name;
                this.categoryToolbar.setActive(category.id);
            }
            this.grid.setTabStop(0);
            this.focusFirstElement();
            const openArgs: EmojiPickerOpenCloseEventArgs = { element: this.popup.element };
            this.trigger('open', openArgs);
        });
    }

    private closePopup(e: Event = null, focusElement?: HTMLElement): void {
        const eventArgs: EmojiPickerBeforeOpenCloseEventArgs = { element: this.popup.element, event: e, cancel: false };
        this.trigger('beforeClose', eventArgs, (observedArgs: EmojiPickerBeforeOpenCloseEventArgs) => {
            if (observedArgs.cancel) {
                return;
            }
            this.cancelScrollFrame();
            this.popup.hide();
            removeClass([this.element], CLS.ACTIVE);
            this.element.setAttribute('aria-expanded', 'false');
            this.element.removeAttribute('aria-owns');
            this.selectedValue = null;
            this.grid.setSelected(null);
            if (this.query) {
                this.clearSearch();
            }
            if (focusElement && this.focusOnClose) {
                focusElement.focus();
            }
            const closeArgs: EmojiPickerOpenCloseEventArgs = { element: this.popup.element };
            this.trigger('close', closeArgs);
        });
    }

    private setRtlPosition(): void {
        const popupElement: HTMLElement = this.popup.element;
        const buttonRect: ClientRect = this.getAnchor().getBoundingClientRect();
        const left: number = buttonRect.right + window.pageXOffset - popupElement.offsetWidth;
        popupElement.style.left = Math.max(left, 0) + 'px';
    }

    private focusFirstElement(): void {
        if (this.searchInput) {
            this.searchInput.focus();
        } else {
            this.grid.setTabStop(this.grid.focusIndex, true);
        }
    }

    /**
     * Records an item in the recently used list without triggering the select event.
     * Does nothing if recent items are disabled.
     *
     * @param {EmojiPickerItemModel} item - The item to record.
     * @returns {void}
     */
    public recordRecent(item: EmojiPickerItemModel): void {
        if (this.showRecent && item && typeof item.value === 'string' && item.value !== '') {
            this.recent.add(item.value);
            this.isRecentChanged = true;
        }
    }

    /**
     * Returns whether the popup is open.
     *
     * @returns {boolean} - True when the popup is open.
     */
    public isOpen(): boolean {
        return !!this.popup && !this.popup.element.classList.contains(CLS.POPUP_CLOSE);
    }

    private wireEvents(): void {
        if (this.windowResizeBound) {
            return;
        }
        this.delegateMousedownHandler = this.mousedownHandler.bind(this);
        EventHandler.add(document, 'mousedown touchstart', this.delegateMousedownHandler, this);
        if (this.showButton) {
            EventHandler.add(this.element, 'click', this.clickHandler, this);
            EventHandler.add(this.element, 'keydown', this.buttonKeyHandler, this);
        }
        this.windowResizeBound = this.windowResize.bind(this);
        window.addEventListener('resize', this.windowResizeBound);
    }

    private unWireEvents(): void {
        EventHandler.remove(document, 'mousedown touchstart', this.delegateMousedownHandler);
        EventHandler.remove(this.element, 'click', this.clickHandler);
        EventHandler.remove(this.element, 'keydown', this.buttonKeyHandler);
        window.removeEventListener('resize', this.windowResizeBound);
        this.windowResizeBound = null;
    }

    private windowResize(): void {
        if (this.isOpen()) {
            this.popup.refreshPosition(this.getAnchor());
            if (this.enableRtl) {
                this.setRtlPosition();
            }
            this.categoryToolbar.refreshOverflow();
        }
    }

    private mousedownHandler(e: MouseEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        if (this.isOpen() && !this.popup.element.contains(target) && !this.element.contains(target) && !this.getAnchor().contains(target)) {
            this.closePopup(e);
        }
    }

    private clickHandler(e: MouseEvent): void {
        if (this.isOpen()) {
            this.closePopup(e);
        } else {
            this.openPopup(e);
        }
    }

    private buttonKeyHandler(e: KeyboardEventArgs): void {
        if (e.keyCode === 13 || e.keyCode === 32 || e.keyCode === 40) {
            e.preventDefault();
            if (!this.isOpen()) {
                this.openPopup(e);
            }
        } else if (e.keyCode === 27 && this.isOpen()) {
            e.preventDefault();
            this.closePopup(e, this.element);
        }
    }

    private popupClickHandler(e: MouseEvent): void {
        const index: number = this.grid ? this.grid.getIndex(e.target as Element) : -1;
        if (index > -1) {
            this.grid.setTabStop(index);
            this.selectItem(index, e);
        }
    }

    private popupKeyHandler(e: KeyboardEventArgs): void {
        const target: HTMLElement = e.target as HTMLElement;
        if (e.keyCode === 27) {
            e.preventDefault();
            if (target === this.searchInput && this.query) {
                this.clearSearch();
            } else {
                this.closePopup(e, this.element);
            }
            return;
        }
        if (e.keyCode === 9) {
            this.trapFocus(e);
            return;
        }
        if (target === this.searchInput) {
            this.searchKeyHandler(e);
            return;
        }
        const index: number = this.grid.getIndex(target);
        if (index > -1) {
            if (e.keyCode === 13 || e.keyCode === 32) {
                e.preventDefault();
                this.selectItem(index, e);
            } else if (this.grid.navigate(e, this.enableRtl)) {
                e.preventDefault();
            }
            return;
        }
        if (e.keyCode === 40 && closest(target, '.' + CLS.TOOLBAR) && this.grid.items.length) {
            e.preventDefault();
            this.grid.setTabStop(this.grid.focusIndex, true, true);
        }
    }

    private searchKeyHandler(e: KeyboardEventArgs): void {
        if (!this.grid.items.length) {
            return;
        }
        if (e.keyCode === 40) {
            e.preventDefault();
            this.grid.setTabStop(0, true, true);
        } else if (e.keyCode === 13) {
            e.preventDefault();
            this.selectItem(0, e);
        }
    }

    private trapFocus(e: KeyboardEventArgs): void {
        const regions: HTMLElement[] = [];
        const targets: HTMLElement[] = [];
        if (this.searchInput) {
            regions.push(this.header);
            targets.push(this.searchInput);
        }
        const toolbarTarget: HTMLElement = this.categoryToolbar.getFocusableElement();
        if (toolbarTarget) {
            regions.push(this.toolbarElement);
            targets.push(toolbarTarget);
        }
        const gridTarget: HTMLElement = this.grid.getFocusableElement();
        if (gridTarget) {
            regions.push(this.contentElement);
            targets.push(gridTarget);
        }
        e.preventDefault();
        if (!targets.length) {
            return;
        }
        let current: number = -1;
        for (let i: number = 0; i < regions.length; i++) {
            if (regions[i as number].contains(e.target as HTMLElement)) {
                current = i;
                break;
            }
        }
        const next: number = (current + (e.shiftKey ? -1 : 1) + targets.length) % targets.length;
        if (targets[next as number] === gridTarget) {
            this.grid.setTabStop(this.grid.focusIndex, true, true);
        } else {
            targets[next as number].focus();
        }
    }

    private updateAriaLabel(): void {
        this.element.setAttribute('aria-label', this.l10n.getConstant('emojiPicker'));
    }

    private getStorageKey(): string {
        return this.enablePersistence ? 'emojipicker-recent-' + this.element.id : null;
    }

    private getCssClasses(cssClass: string): string[] {
        return isNullOrUndefined(cssClass) || !cssClass.trim() ? [] : cssClass.replace(/\s+/g, ' ').trim().split(' ');
    }

    private getButtonModel(props: EmojiPickerModel): Object {
        const model: string[] = ['cssClass', 'iconCss', 'disabled', 'enableRtl'];
        const obj: Object = extend({}, props);
        for (const prop of Object.keys(obj)) {
            if (model.indexOf(prop) < 0) {
                deleteObject(obj, prop);
            }
        }
        return obj;
    }
}
