// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path='../drop-down-base/drop-down-base-model.d.ts'/>
import { Input, InputObject } from '@syncfusion/ej2-inputs';
import { DropDownBase, dropDownBaseClasses, FilteringEventArgs, SelectEventArgs } from '../drop-down-base/drop-down-base';
import { FieldSettingsModel } from '../drop-down-base/drop-down-base-model';
import { EventHandler, closest, removeClass, addClass, Complex, Property, ChildProperty, BaseEventArgs, L10n, setValue } from '@syncfusion/ej2-base';
import { ModuleDeclaration, NotifyPropertyChanges, getComponent, EmitType, Event, extend, detach, attributes } from '@syncfusion/ej2-base';
import { getUniqueID, Browser, formatUnit, isNullOrUndefined, getValue } from '@syncfusion/ej2-base';
import { prepend, append } from '@syncfusion/ej2-base';
import { cssClass, Sortable, moveTo, SortOrder } from '@syncfusion/ej2-lists';
import { SelectionSettingsModel, ListBoxModel, ToolbarSettingsModel } from './list-box-model';
import { Button } from '@syncfusion/ej2-buttons';
import { createSpinner, showSpinner, hideSpinner, getZindexPartial } from '@syncfusion/ej2-popups';
import { DataManager, Query } from '@syncfusion/ej2-data';
/**
 * Defines the selection mode in ListBox component.
 * ```props
 * Multiple :- Specifies that the ListBox should allow multiple item selection.
 * Single :- Specifies that the ListBox should allow single item selection.
 * ```
 */
export type SelectionMode = 'Multiple' | 'Single';
/**
 * Defines the position of the toolbar in ListBox component.
 * ```props
 * Left :- Specifies that the toolbar should be positioned to the left of the ListBox.
 * Right :- Specifies that the toolbar should be positioned to the right of the ListBox.
 * ```
 */
export type ToolBarPosition = 'Left' | 'Right';
/**
 * Defines the position of the checkbox in ListBox component.
 * ```props
 * Left :- Specifies that the checkbox should be positioned to the left of the ListBox.
 * Right :- Specifies that the checkbox should be positioned to the right of the ListBox.
 * ```
 */
export type CheckBoxPosition = 'Left' | 'Right';

type dataType = { [key: string]: object } | string | boolean | number;
type obj = { [key: string]: object };
/**
 * Defines the Selection settings of List Box.
 */
export class SelectionSettings extends ChildProperty<SelectionSettings> {
    /**
     * Specifies the selection modes. The possible values are
     * * `Single`: Allows you to select a single item in the ListBox.
     * * `Multiple`: Allows you to select more than one item in the ListBox.
     *
     * @default 'Multiple'
     */
    @Property('Multiple')
    public mode: SelectionMode;

    /**
     * If 'showCheckbox' is set to true, then 'checkbox' will be visualized in the list item.
     *
     * @default false
     */
    @Property(false)
    public showCheckbox: boolean;

    /**
     * Allows you to either show or hide the selectAll option on the component.
     *
     * @default false
     */
    @Property(false)
    public showSelectAll: boolean;

    /**
     * Set the position of the checkbox.
     *
     * @default 'Left'
     */
    @Property('Left')
    public checkboxPosition: CheckBoxPosition;
}
/**
 * Defines the toolbar settings of List Box.
 */
export class ToolbarSettings extends ChildProperty<ToolbarSettings> {
    /**
     * Specifies the list of tools for dual ListBox.
     * The predefined tools are 'moveUp', 'moveDown', 'moveTo', 'moveFrom', 'moveAllTo', and 'moveAllFrom'.
     *
     * @default []
     */
    @Property([])
    public items: string[];

    /**
     * Positions the toolbar before/after the ListBox.
     * The possible values are:
     * * Left: The toolbar will be positioned to the left of the ListBox.
     * * Right: The toolbar will be positioned to the right of the ListBox.
     *
     * @default 'Right'
     */
    @Property('Right')
    public position: ToolBarPosition;
}

/**
 * The ListBox is a graphical user interface component used to display a list of items.
 * Users can select one or more items in the list using a checkbox or by keyboard selection.
 * It supports sorting, grouping, reordering and drag and drop of items.
 * ```html
 * <select id="listbox">
 *      <option value='1'>Badminton</option>
 *      <option value='2'>Basketball</option>
 *      <option value='3'>Cricket</option>
 *      <option value='4'>Football</option>
 *      <option value='5'>Tennis</option>
 * </select>
 * ```
 * ```typescript
 * <script>
 *   var listObj = new ListBox();
 *   listObj.appendTo("#listbox");
 * </script>
 * ```
 */
@NotifyPropertyChanges
export class ListBox extends DropDownBase {
    private prevSelIdx: number;
    private listCurrentOptions: FieldSettingsModel;
    private allowDragAll: boolean;
    private checkBoxSelectionModule: { onDocumentClick: Function, checkAllParent: HTMLElement, clearIconElement: HTMLElement };
    private tBListBox: ListBox;
    private initLoad: boolean;
    private spinner: HTMLElement;
    private initialSelectedOptions: string[] | number[] | boolean[];
    private showSelectAll: boolean;
    private selectAllText: string;
    private unSelectAllText: string;
    private popupWrapper: Element;
    private virtualMetricsReady: boolean = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private virtualCache: {
        src: any, key: string, data: any[], eligible: any[],
        byValue?: { [key: string]: any }, optPos?: { [key: string]: number }, optCount?: number
    } = null;
    private disabledValues: { [key: string]: boolean } = {};
    private prevSelDataIdx: number;
    private virtualFocusValue: string | number | boolean = null;
    private virtualFocusActive: boolean = false;
    private pendingVirtualFocus: boolean = false;
    private pendingVirtualFocusIndex: number = null;
    private pendingVirtualKeys: { ctrlKey: boolean, shiftKey: boolean } = null;
    private isVirtualDragging: boolean = false;
    private virtualDragAnchor: string = undefined;
    private targetInputElement: HTMLInputElement | string;
    private isValidKey: boolean = false;
    private isBackSpace: boolean = false;
    private isFiltered: boolean;
    private clearFilterIconElem: Element;
    private remoteFilterAction: boolean;
    private mainList: HTMLElement;
    private remoteCustomValue: boolean;
    private filterParent: HTMLElement;
    private filterInputContainer: HTMLElement;
    protected inputString: string;
    protected filterInput: HTMLInputElement;
    protected isCustomFiltering: boolean;
    private jsonData: { [key: string]: Object }[] | string[] | boolean[] | number[];
    private toolbarAction: string;
    private isDataSourceUpdate: boolean = false;
    private dragValue: string;
    private customDraggedItem: Object[];
    private timer: number;
    private inputFormName: string;
    private selectedListItemCount : number;
    private boundResizeHandler: () => void;
    private filterInputObj: InputObject;
    /**
     * Sets the CSS classes to root element of this component, which helps to customize the
     * complete styles.
     *
     * @default ''
     */
    @Property('')
    public cssClass: string;

    /**
     * Defines whether to render only the items visible in the list viewport and update them while scrolling.
     * When `true` and a `height` is set, the list delegates windowing, scrolling and DOM recycling to the virtual scroll engine.
     *
     * @default false
     *
     * @remarks
     * - If `true` but no `height` is set, the list renders all items (no virtualization applied).
     */
    @Property(false)
    public enableVirtualization: boolean;

    /**
     * Sets the specified item to the selected state or gets the selected item in the ListBox.
     *
     * @default []
     * @aspType object
     * @isGenericType true
     */
    @Property([])
    public value: string[] | number[] | boolean[];

    /**
     * Sets the height of the ListBox component.
     *
     * @default ''
     */
    @Property('')
    public height: number | string;

    /**
     * Specifies a value that indicates whether the component is enabled or not.
     *
     * @default true
     * @deprecated
     */
    @Property(true)
    public enabled: boolean;

    /**
     * Enable or disable persisting component's state between page reloads.
     * If enabled, following list of states will be persisted.
     * 1. value
     *
     * @default false
     * @deprecated
     */
    @Property(false)
    public enablePersistence: boolean;

    /**
     * If 'allowDragAndDrop' is set to true, then you can perform drag and drop of the list item.
     * ListBox contains same 'scope' property enables drag and drop between multiple ListBox.
     *
     * @default false
     */
    @Property(false)
    public allowDragAndDrop: boolean;

    /**
     * Sets limitation to the value selection.
     * based on the limitation, list selection will be prevented.
     *
     * @default 1000
     */
    @Property(1000)
    public maximumSelectionLength: number;

    /**
     * To enable the filtering option in this component.
     * Filter action performs when type in search box and collect the matched item through `filtering` event.
     * If searching character does not match, `noRecordsTemplate` property value will be shown.
     *
     * @default false
     */
    @Property(false)
    public allowFiltering: boolean;

    /**
     * Defines the scope value to group sets of draggable and droppable ListBox.
     * A draggable with the same scope value will be accepted by the droppable.
     *
     * @default ''
     */
    @Property('')
    public scope: string;

    /**
     * When set to ‘false’, consider the `case-sensitive` on performing the search to find suggestions.
     * By default consider the casing.
     *
     * @default true
     * @private
     */
    @Property(true)
    public ignoreCase: boolean;

    /**
     * Accepts the value to be displayed as a watermark text on the filter bar.
     *
     * @default null
     */
    @Property(null)
    public filterBarPlaceholder: string;

    /**
     * Specifies the `sortOrder` to sort the data source. The available type of sort orders are
     * * `None` - The data source is not sorting.
     * * `Ascending` - The data source is sorting with ascending order.
     * * `Descending` - The data source is sorting with descending order.
     *
     * @default null
     * @asptype object
     * @aspjsonconverterignore
     */
    @Property<SortOrder>('None')
    public sortOrder: SortOrder;

    /**
     * Triggers while rendering each list item.
     *
     * @event beforeItemRender
     * @blazorProperty 'OnItemRender'
     */
    @Event()
    public beforeItemRender: EmitType<BeforeItemRenderEventArgs>;

    /**
     * Triggers on typing a character in the component.
     *
     * @event filtering
     * @blazorProperty 'ItemSelected'
     */
    @Event()
    public filtering: EmitType<FilteringEventArgs>;

    /**
     * Triggers when an item in the popup is selected by the user either with mouse/tap or with keyboard navigation.
     *
     * @event select
     * @private
     */
    @Event()
    public select: EmitType<SelectEventArgs>;

    /**
     * Adds a new item to the popup list. By default, new item appends to the list as the last item,
     * but you can insert based on the index parameter.
     *
     * @param  { Object[] } items - Specifies an array of JSON data or a JSON data.
     * @param { number } itemIndex - Specifies the index to place the newly added item in the popup list.
     * @returns {void}.
     * @private
     */
    public addItem(
        items: { [key: string]: Object }[] | { [key: string]: Object } | string | boolean | number | string[] | boolean[] | number[],
        itemIndex?: number): void {
        super.addItem(items, itemIndex);
        if (this.allowFiltering && this.filterInput.value !== '') {
            this.filteringAction(this.jsonData, new Query(), this.fields);
        }
    }

    /**
     * Triggers while select / unselect the list item.
     *
     * @event change
     * @blazorProperty 'ValueChange'
     */
    @Event()
    public change: EmitType<ListBoxChangeEventArgs>;

    /**
     * Triggers before dropping the list item on another list item.
     *
     * @event beforeDrop
     * @blazorProperty 'OnDrop'
     */
    @Event()
    public beforeDrop: EmitType<DropEventArgs>;

    /**
     * Triggers after dragging the list item.
     *
     * @event dragStart
     * @blazorProperty 'DragStart'
     */
    @Event()
    public dragStart: EmitType<DragEventArgs>;

    /**
     * Triggers while dragging the list item.
     *
     * @event drag
     * @blazorProperty 'Dragging'
     */
    @Event()
    public drag: EmitType<DragEventArgs>;

    /**
     * Triggers before dropping the list item on another list item.
     *
     * @event drop
     * @blazorProperty 'Dropped'
     */
    @Event()
    public drop: EmitType<DragEventArgs>;

    /**
     * Triggers when data source is populated in the list.
     *
     * @event dataBound
     */
    @Event()
    public dataBound: EmitType<Object>;

    /**
     * Accepts the template design and assigns it to the group headers present in the list.
     *
     * @default null
     * @private
     */
    @Property(null)
    public groupTemplate: string;
    /**
     * Accepts the template and assigns it to the list content of the ListBox component
     * when the data fetch request from the remote server fails.
     *
     * @default 'Request Failed'
     * @private
     */
    @Property('Request failed')
    public actionFailureTemplate: string;

    /**
     * specifies the z-index value of the component popup element.
     *
     * @default 1000
     * @private
     */
    @Property(1000)
    public zIndex: number;
    /**
     * ignoreAccent set to true, then ignores the diacritic characters or accents when filtering.
     *
     * @private
     */
    @Property(false)
    public ignoreAccent: boolean;

    /**
     * Specifies the toolbar items and its position.
     *
     * @default { items: [], position: 'Right' }
     */
    @Complex<ToolbarSettingsModel>({}, ToolbarSettings)
    public toolbarSettings: ToolbarSettingsModel;

    /**
     * Specifies the selection mode and its type.
     *
     * @default { mode: 'Multiple', type: 'Default' }
     */
    @Complex<SelectionSettingsModel>({}, SelectionSettings)
    public selectionSettings: SelectionSettingsModel;

    /**
     * Constructor for creating the ListBox component.
     *
     * @param {ListBoxModel} options - Specifies ListBox model
     * @param {string | HTMLElement} element - Specifies the element.
     */
    constructor(options?: ListBoxModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Build and render the component.
     *
     * @private
     * @returns {void}
     */
    public render(): void {
        if (this.isAngular && this.allowFiltering) {
            const originalElement: HTMLElement = this.element;
            const clonedElement: HTMLElement = originalElement.cloneNode(true) as HTMLElement;
            originalElement.parentNode.replaceChild(clonedElement, originalElement);
            this.element = clonedElement;
            setValue('ej2_instances', [this], this.element);
        }
        this.inputString = '';
        this.initLoad = true;
        this.isCustomFiltering = false;
        this.initialSelectedOptions = this.value;
        this.inputFormName = this.element.getAttribute('name');
        // VIRTUALIZATION: Enable virtualization early so base class uses virtualization path
        // Only enable if both enableVirtualization and height are set
        if (this.enableVirtualization && this.height) {
            this.isVirtualizationEnabled = true;
            if (!this.itemCount) {
                this.itemCount = 30;
            }
            this.virtualizedItemsCount = this.itemCount;
            this.virtualItemStartIndex = 0;
            this.virtualItemEndIndex = this.itemCount;
        }
        super.render();
        this.setEnabled();
        this.renderComplete();
    }

    protected getTakeValue(): number {
        return this.itemCount || 30;
    }
    protected updateSelectionList(): void {
        if (this.isVirtualActive()) {
            this.applyVirtualState();
            return;
        }
        if (this.value && this.value.length > 0) {
            this.setSelection(this.value, true, false, false);
        }
    }

    private setVirtualizationMetrics(): void {
        if (this.virtualMetricsReady || !this.isVirtualizationEnabled || !this.height || !this.ulElement) { return; }
        const firstLi: HTMLElement = this.ulElement.querySelector(
            '.e-list-item:not(.e-virtual-list):not(.e-list-group-item)') as HTMLElement;
        if (!firstLi) { return; }
        this.listItemHeight = firstLi.offsetHeight + (parseInt(getComputedStyle(firstLi).marginBottom, 10) || 0);
        // The ListBox scroll container is the list wrapper (its height is set by setHeight), not the inner ul.
        this.virtualListHeight = this.list.clientHeight;
        this.listContainerHeight = this.virtualListHeight + 'px';
        if (!this.totalItemCount && this.dataSource instanceof Array) {
            this.totalItemCount = this.dataSource.length;
        }
        this.getSkeletonCount();
        this.skeletonCount = this.totalItemCount !== 0 && this.totalItemCount < this.itemCount * 2 ? 0 : this.skeletonCount;
        this.virtualizedItemsCount = this.itemCount;
        // The viewport covers what was actually fetched; getSkeletonCount may have grown itemCount beyond that.
        const fetchedCount: number = this.listData ? this.listData.length : this.itemCount;
        const endIndex: number = Math.min(fetchedCount, this.totalItemCount || fetchedCount);
        this.viewPortInfo = {
            currentPageNumber: null, direction: null, sentinelInfo: {}, offsets: {}, startIndex: 0, endIndex: endIndex
        };
        this.virtualListInfo = this.viewPortInfo;
        this.virtualItemStartIndex = 0;
        this.virtualItemEndIndex = endIndex;
        this.previousStartIndex = 0;
        this.scrollPreStartIndex = 0;
        this.previousEndIndex = endIndex;
        this.popupContentElement = this.list;
        this.popupWrapper = this.list;
        this.updateVirtualizationProperties(this.itemCount, this.allowFiltering, this.selectionSettings.showCheckbox);
        this.updateVirtualSticky();
        this.virtualMetricsReady = true;
        this.notify('bindScrollEvent', { module: 'VirtualScroll', component: 'listbox' });
        // Render the first virtual block (track element, transform and skeletons) now instead of waiting for a scroll.
        this.notify('setCurrentViewDataAsync', { module: 'VirtualScroll', component: 'listbox' });
    }

    /* eslint-disable @typescript-eslint/no-explicit-any */
    private isVirtualActive(): boolean {
        return !!(this.isVirtualizationEnabled && this.height);
    }

    private getVirtualItemValue(item: any): any {
        return item instanceof Object ? getValue((this.fields.value ? this.fields.value : 'value'), item) : item;
    }

    private isVirtualItemDisabled(item: any): boolean {
        if (item instanceof Object) {
            if (item.isHeader === true) { return true; }
            if (this.fields.disabled && getValue(this.fields.disabled, item) === true) { return true; }
        }
        return !!this.disabledValues[String(this.getVirtualItemValue(item))];
    }

    private getVirtualItems(): HTMLElement[] {
        return [].slice.call(this.ulElement.querySelectorAll('.e-list-item:not(.e-virtual-list)'));
    }

    private valueIndex(arr: any[], val: any): number {
        const key: string = String(val);
        for (let i: number = 0; arr && i < arr.length; i++) {
            if (String(arr[i as number]) === key) { return i; }
        }
        return -1;
    }

    /**
     * The complete (filtered) data of a virtualized ListBox. `listData` only holds the rendered block.
     *
     * @returns {any[]} Full data.
     */
    private getAllData(): any[] {
        if (!this.isVirtualActive()) { return (this.listData as any[]) || []; }
        const src: any = this.fields.groupBy && this.virtualGroupDataSource ? this.virtualGroupDataSource : this.dataSource;
        if (src instanceof DataManager) { return this.getLoadedRemoteData(); }
        if (!(src instanceof Array)) { return (this.listData as any[]) || []; }
        const key: string = (this.allowFiltering ? (this.inputString || '') : '') + '|' + src.length;
        if (this.virtualCache && this.virtualCache.src === src && this.virtualCache.key === key) {
            return this.virtualCache.data;
        }
        let data: any[] = src;
        if (this.allowFiltering && this.inputString) {
            const q: Query = this.getQuery(null);
            q.queries = q.queries.filter((x: { fn: string }) => x.fn !== 'onSkip' && x.fn !== 'onTake');
            q.isCountRequired = false;
            data = new DataManager(src).executeLocal(q) as any[];
        }
        this.virtualCache = { src: src, key: key, data: data, eligible: null };
        return data;
    }

    /**
     * Remote data: the items fetched so far, at their data index (a sparse array of length totalItemCount).
     *
     * @returns {any[]} Loaded items.
     */
    private getLoadedRemoteData(): any[] {
        const cache: any = this.generatedDataObject || {};
        const keys: string[] = Object.keys(cache);
        const total: number = this.totalItemCount || 0;
        const key: string = 'remote|' + (this.inputString || '') + '|' + total + '|' + keys.length;
        if (this.virtualCache && this.virtualCache.src === this.dataSource && this.virtualCache.key === key) {
            return this.virtualCache.data;
        }
        const data: any[] = new Array(total);
        keys.forEach((k: string) => {
            const i: number = parseInt(k, 10);
            const entry: any = cache[k as string];
            if (i < total && entry && entry[0] !== undefined) { data[i as number] = entry[0]; }
        });
        this.virtualCache = { src: this.dataSource, key: key, data: data, eligible: null };
        return data;
    }

    private ensureVirtualIndex(): { byValue: { [key: string]: any }, optPos: { [key: string]: number }, optCount: number } {
        const data: any[] = this.getAllData();
        const cache: any = this.virtualCache;
        if (!cache || cache.data !== data) { return null; }
        if (!cache.byValue) {
            const byValue: { [key: string]: any } = Object.create(null);
            const optPos: { [key: string]: number } = Object.create(null);
            let pos: number = 0;
            for (let i: number = 0; i < data.length; i++) {
                const item: any = data[i as number];
                if (item === undefined || item === null || (item instanceof Object && item.isHeader === true)) { continue; }
                pos++;
                const k: string = String(this.getVirtualItemValue(item));
                byValue[k as string] = item;
                optPos[k as string] = pos;
            }
            cache.byValue = byValue; cache.optPos = optPos; cache.optCount = pos;
        }
        return cache;
    }

    public getDataByValue(value: string | number | boolean | object): { [key: string]: Object } | string | number | boolean {
        if (this.isVirtualActive()) {
            const index: { byValue: { [key: string]: any } } = this.ensureVirtualIndex();
            if (index) {
                const hit: any = index.byValue[String(value) as string];
                if (hit !== undefined) { return hit; }
            }
        }
        return super.getDataByValue(value);
    }

    private getDataIndex(val: any): number {
        const data: any[] = this.getAllData();
        const key: string = String(val);
        for (let i: number = 0; i < data.length; i++) {
            if (String(this.getVirtualItemValue(data[i as number])) === key) { return i; }
        }
        return -1;
    }

    private getEligibleValues(): any[] {
        const data: any[] = this.getAllData();
        if (this.virtualCache && this.virtualCache.data === data && this.virtualCache.eligible) { return this.virtualCache.eligible; }
        const result: any[] = [];
        for (let i: number = 0; i < data.length; i++) {
            if (!this.isVirtualItemDisabled(data[i as number])) { result.push(this.getVirtualItemValue(data[i as number])); }
        }
        if (this.virtualCache && this.virtualCache.data === data) { this.virtualCache.eligible = result; }
        return result;
    }

    private getValidDataIndex(from: number, dir: number): number {
        const data: any[] = this.getAllData();
        let i: number = from + dir;
        while (i >= 0 && i < data.length) {
            if (!this.isVirtualItemDisabled(data[i as number])) { return i; }
            i += dir;
        }
        return -1;
    }

    private getVirtualValueByText(text: string): any {
        const data: any[] = this.getAllData();
        const key: string = this.fields.text ? this.fields.text : 'text';
        for (let i: number = 0; i < data.length; i++) {
            const item: any = data[i as number];
            if (item instanceof Object ? (item.isHeader !== true && String(getValue(key, item)) === String(text))
                : String(item) === String(text)) {
                return this.getVirtualItemValue(item);
            }
        }
        return undefined;
    }

    private getVirtualStickyHeight(): number {
        let height: number = 0;
        if (!this.list) { return height; }
        const selectAll: HTMLElement = this.list.querySelector('.e-selectall-parent') as HTMLElement;
        if (this.allowFiltering && this.filterParent) { height += this.filterParent.offsetHeight; }
        if (selectAll) { height += selectAll.offsetHeight; }
        return height;
    }

    private stickyHeader(el: HTMLElement, top: number): void {
        el.style.position = 'sticky';
        el.style.top = top + 'px';
        el.style.zIndex = '3';
        el.style.backgroundColor = this.getVirtualOpaqueBackground(el);
    }

    /**
     * The sticky filter / Select All rows must hide the list rows that scroll underneath them, so they need an opaque
     * background. Use their own colour, or the nearest non-transparent ancestor colour.
     *
     * @param {HTMLElement} el - The sticky element.
     * @returns {string} A non-transparent CSS colour.
     */
    private getVirtualOpaqueBackground(el: HTMLElement): string {
        let node: HTMLElement = el;
        while (node) {
            const color: string = getComputedStyle(node).backgroundColor;
            // Any colour with a zero alpha channel (e.g. rgba(255, 255, 255, 0)) is still see-through.
            const alpha: RegExpMatchArray = color.match(/^rgba\(.*,\s*([\d.]+)\)$/);
            if (color && color !== 'transparent' && !(alpha && parseFloat(alpha[1]) === 0)) { return color; }
            node = node.parentElement;
        }
        return 'Canvas';
    }

    private updateVirtualSticky(): void {
        if (!this.list) { return; }
        if (this.ulElement) {
            // The list wrapper is the only scroller in virtual mode. The theme gives the ul a fixed height (with filter / select all).
            this.ulElement.style.setProperty('height', 'auto', 'important');
            this.ulElement.style.overflow = 'visible';
        }
        const selectAll: HTMLElement = this.list.querySelector('.e-selectall-parent') as HTMLElement;
        let top: number = 0;
        if (this.allowFiltering && this.filterParent) {
            this.stickyHeader(this.filterParent, 0);
            top = this.filterParent.offsetHeight;
        }
        if (selectAll) { this.stickyHeader(selectAll, top); }
        this.list.style.setProperty('scroll-padding-top', this.getVirtualStickyHeight() + 'px');
    }

    /**
     * Skeleton rows sit above the first real row (the content is translated up by their height). At the top of the list
     * that region is the filter input / Select All, so the rows are hidden there and never intercept pointer events.
     *
     * @returns {void}
     */
    private toggleLeadingSkeleton(): void {
        if (!this.list) { return; }
        const atTop: boolean = !this.viewPortInfo || this.viewPortInfo.startIndex === 0;
        [].slice.call(this.list.querySelectorAll('.e-virtual-list')).forEach((el: HTMLElement) => {
            el.style.visibility = atTop ? 'hidden' : '';
            el.style.pointerEvents = 'none';
            el.setAttribute('aria-hidden', 'true');
        });
    }

    protected renderItems(
        listData: { [key: string]: Object }[], fields: FieldSettingsModel,
        isCheckBoxUpdate?: boolean, isClearAll?: boolean): HTMLElement {
        const keep: HTMLElement = this.isVirtualActive() && this.allowDragAndDrop && this.ulElement
            && !(this.dataSource instanceof DataManager) && this.ulElement.classList.contains('e-sortable') ? this.ulElement : null;
        const ul: HTMLElement = super.renderItems(listData, fields, isCheckBoxUpdate, isClearAll);
        if (!keep || !ul || ul === keep) { return ul; }
        [].slice.call(keep.children).forEach((child: Element) => {
            if (!child.classList.contains('e-sortable-placeholder')) { keep.removeChild(child); }
        });
        while (ul.firstChild) { keep.appendChild(ul.firstChild); }
        if (ul.parentElement) { ul.parentElement.replaceChild(keep, ul); }
        this.ulElement = keep;
        return keep;
    }

    protected scrollStop(e?: Event, isDownkey?: boolean): void {
        // The floating group header reads the first rendered row; a list that was just emptied (move all) has none.
        if (this.isVirtualActive() && !this.list.querySelector('.e-list-item:not(.e-virtual-list)')) { return; }
        super.scrollStop(e, isDownkey);
    }

    protected UpdateSkeleton(isSkeletonCountChange?: boolean, skeletonCount?: number): void {
        super.UpdateSkeleton(isSkeletonCountChange, skeletonCount);
        if (this.isVirtualActive()) { this.toggleLeadingSkeleton(); }
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    protected updateDataSource(props?: any, oldProps?: any): void {
        if (this.isVirtualActive()) {
            this.virtualGroupDataSource = null;
            this.resetVirtualForFilter();
        }
        super.updateDataSource(props, oldProps);
    }

    private resetVirtualForFilter(): void {
        this.virtualCache = null;
        this.prevSelDataIdx = undefined;
        this.checkAndResetCache();
        if (this.list) { this.list.scrollTop = 0; }
    }

    /**
     * Re-applies selection / checked / disabled / focus state from `value` to the rendered block.
     *
     * @returns {void}
     */
    private applyVirtualState(): void {
        if (!this.isVirtualActive() || !this.ulElement) { return; }
        this.updateVirtualSticky();
        if (this.pendingVirtualFocusIndex !== null) {
            // Keyboard target that was not loaded yet (remote data): resolve it now that its block is rendered.
            const rendered: HTMLElement[] = this.getVirtualItems();
            const startIndex: number = (this.viewPortInfo && this.viewPortInfo.startIndex) || 0;
            const wanted: HTMLElement = rendered[this.pendingVirtualFocusIndex - startIndex];
            if (wanted) {
                const keys: { ctrlKey: boolean, shiftKey: boolean } = this.pendingVirtualKeys || { ctrlKey: false, shiftKey: false };
                this.virtualFocusValue = this.getFormattedValue(wanted.getAttribute('data-value'));
                this.virtualFocusActive = true;
                this.pendingVirtualFocusIndex = null;
                this.pendingVirtualKeys = null;
                if (!keys.ctrlKey) { this.virtualSelect(this.virtualFocusValue, keys, true); }
            }
        }
        const selected: { [key: string]: boolean } = {};
        (this.value || []).forEach((v: any) => { selected[String(v)] = true; });
        const showCheckbox: boolean = this.selectionSettings.showCheckbox;
        let focusLi: HTMLElement = null;
        this.getVirtualItems().forEach((li: HTMLElement) => {
            const v: string = String(this.getFormattedValue(li.getAttribute('data-value')));
            // eslint-disable-next-line security/detect-object-injection
            const isSel: boolean = !!selected[v];
            if (showCheckbox) {
                const frame: Element = li.getElementsByClassName('e-frame')[0];
                if (frame) { frame.classList.toggle('e-check', isSel); }
                li.setAttribute('aria-selected', isSel ? 'true' : 'false');
            } else {
                li.classList.toggle(cssClass.selected, isSel);
                if (isSel) { li.setAttribute('aria-selected', 'true'); } else { li.removeAttribute('aria-selected'); }
            }
            if (Object.prototype.hasOwnProperty.call(this.disabledValues, v)) {
                // eslint-disable-next-line security/detect-object-injection
                li.classList.toggle(cssClass.disabled, this.disabledValues[v]);
                // eslint-disable-next-line security/detect-object-injection
                if (this.disabledValues[v]) {
                    li.setAttribute('aria-disabled', 'true');
                } else {
                    li.removeAttribute('aria-disabled');
                }
            }
            const isFocus: boolean = this.virtualFocusActive && this.virtualFocusValue !== null && String(this.virtualFocusValue) === v;
            li.classList.toggle('e-focused', isFocus);
            if (isFocus) { focusLi = li; }
        });
        // The engine replaces the rendered rows, which drops the browser focus when the focused row was removed. Give it back
        // to the same data item, otherwise the next key press never reaches the list (design: focus retention).
        const active: Element = document.activeElement;
        const focusLost: boolean = !active || active === document.body;
        if (focusLi && (this.pendingVirtualFocus || (this.virtualFocusActive && focusLost))) {
            this.pendingVirtualFocus = false;
            focusLi.focus({ preventScroll: true });
        }
        this.applyVirtualAria();
        this.restoreVirtualPlaceholder();
    }

    /**
     * Accessibility for the rendered block: position / size of every option, deterministic ids and a valid
     * `aria-activedescendant` (removed when the focused option is not rendered).
     *
     * @returns {void}
     */
    private applyVirtualAria(): void {
        const ul: HTMLElement = this.ulElement;
        if (!ul) { return; }
        const remote: boolean = this.dataSource instanceof DataManager;
        const index: { optPos: { [key: string]: number }, optCount: number } = remote ? null : this.ensureVirtualIndex();
        if (!remote && !index) { return; }
        const total: number = remote ? (this.totalItemCount || 0) : index.optCount;
        const start: number = (this.viewPortInfo && this.viewPortInfo.startIndex) || 0;
        const prefix: string = (this.element.id || 'e-listbox') + '_opt_';
        let slot: number = 0;
        let active: HTMLElement = null;
        [].slice.call(ul.children).forEach((li: HTMLElement) => {
            if (li.classList.contains('e-virtual-list')) { li.setAttribute('aria-hidden', 'true'); return; }
            if (li.classList.contains('e-list-item')) {
                const value: string = String(this.getFormattedValue(li.getAttribute('data-value')));
                const pos: number = remote ? start + slot + 1 : index.optPos[value as string];
                if (pos) {
                    li.setAttribute('aria-posinset', String(pos));
                    li.setAttribute('aria-setsize', String(total));
                    li.id = prefix + pos;
                }
                if (this.virtualFocusValue !== null && String(this.virtualFocusValue) === value) { active = li; }
            }
            slot++;
        });
        if (this.virtualFocusValue !== null) {
            if (active) { this.list.setAttribute('aria-activedescendant', active.id); } else { this.list.removeAttribute('aria-activedescendant'); }
        }
    }

    /**
     * Sortable reports DOM indexes. The skeleton rows are not data, and the first rendered row sits at `startIndex`.
     *
     * @param {HTMLElement} ul - The list element.
     * @param {number} domIndex - Index among the children of `ul`.
     * @returns {number} The data index.
     */
    private getVirtualDataIndexOfDom(ul: HTMLElement, domIndex: number): number {
        if (isNullOrUndefined(domIndex) || !ul) { return domIndex; }
        let skeletons: number = 0;
        for (let i: number = 0; i < domIndex && i < ul.children.length; i++) {
            if (ul.children[i as number].classList.contains('e-virtual-list')) { skeletons++; }
        }
        return ((this.viewPortInfo && this.viewPortInfo.startIndex) || 0) + (domIndex - skeletons);
    }

    private recordVirtualPlaceholder(): void {
        const holder: Element = this.ulElement ? this.ulElement.querySelector('.e-sortable-placeholder') : null;
        if (!holder) { return; }
        let next: Element = holder.nextElementSibling;
        while (next && !(next.classList.contains('e-list-item') && !next.classList.contains('e-virtual-list'))) {
            next = next.nextElementSibling;
        }
        this.virtualDragAnchor = next ? next.getAttribute('data-value') : null;
    }

    private restoreVirtualPlaceholder(): void {
        if (!this.isVirtualDragging || this.virtualDragAnchor === undefined || !this.ulElement) { return; }
        const holder: Element = this.ulElement.querySelector('.e-sortable-placeholder');
        if (!holder) { return; }
        if (this.virtualDragAnchor === null) {
            this.ulElement.appendChild(holder);
        } else {
            const anchor: HTMLElement = this.findListElement(this.ulElement, 'li', 'data-value', this.virtualDragAnchor);
            if (anchor) { this.ulElement.insertBefore(holder, anchor); }
        }
    }

    private endVirtualDrag(): void {
        if (!this.isVirtualDragging) { return; }
        this.isVirtualDragging = false;
        this.virtualDragAnchor = undefined;
        EventHandler.remove(document, 'mouseup touchend', this.endVirtualDrag);
    }

    /**
     * Keeps the row of a data index inside the viewport, below the sticky filter / Select All rows, with the minimum scroll.
     *
     * @param {number} target - Data index of the row.
     * @returns {void}
     */
    private ensureVirtualIndexVisible(target: number): void {
        const h: number = this.listItemHeight || 0;
        if (!h || !this.list) { return; }
        const sticky: number = this.getVirtualStickyHeight();
        const rowTop: number = sticky + target * h;
        const top: number = this.list.scrollTop;
        if (rowTop < top + sticky) {
            this.list.scrollTop = target * h;
        } else if (rowTop + h > top + this.list.clientHeight) {
            this.list.scrollTop = rowTop + h - this.list.clientHeight;
        }
    }

    private scrollToVirtualIndex(target: number, forward: boolean): void {
        const h: number = this.listItemHeight || 0;
        this.list.scrollTop = forward ?
            Math.max(0, this.getVirtualStickyHeight() + (target + 1) * h - this.list.clientHeight) : target * h;
    }

    /**
     * Re-measures the row height and viewport after a size / theme / direction change and refreshes the track.
     *
     * @returns {void}
     */
    private refreshVirtualLayout(): void {
        if (!this.isVirtualActive() || !this.virtualMetricsReady || !this.ulElement) { return; }
        const first: HTMLElement = this.getVirtualItems()[0];
        if (first && first.offsetHeight) {
            this.listItemHeight = first.offsetHeight + (parseInt(getComputedStyle(first).marginBottom, 10) || 0);
        }
        this.virtualListHeight = this.list.clientHeight;
        this.listContainerHeight = this.virtualListHeight + 'px';
        const track: Element = this.list.querySelector('.e-virtual-ddl');
        if (track) { track.setAttribute('style', this.GetVirtualTrackHeight()); }
        const content: Element = this.list.querySelector('.e-virtual-ddl-content');
        if (content) { content.setAttribute('style', this.getTransformValues()); }
        this.updateVirtualSticky();
    }

    private setVirtualValue(next: any[]): void {
        this.setProperties({ value: next }, true);
        this.applyVirtualState();
    }

    private selectItemsVirtual(items: string[], state: boolean, isValue?: boolean): void {
        const vals: any[] = [];
        items.forEach((item: string) => {
            const v: any = isValue ? item : this.getVirtualValueByText(item);
            if (v !== undefined) { vals.push(v); }
        });
        let next: any[] = (this.value || []).slice();
        if (state && this.selectionSettings.mode === 'Single' && !this.selectionSettings.showCheckbox) {
            next = vals;
        } else {
            vals.forEach((v: any) => {
                const idx: number = this.valueIndex(next, v);
                if (state && idx < 0) { next.push(v); } else if (!state && idx > -1) { next.splice(idx, 1); }
            });
        }
        this.setVirtualValue(next);
        this.updateSelectedOptions();
        this.triggerChange(this.getSelectedItems(), null);
    }

    private selectAllVirtualItems(state: boolean, event?: MouseEvent): void {
        if (this.dataSource instanceof DataManager) {
            this.selectAllRemote(state, event);
            return;
        }
        this.applySelectAll(this.getEligibleValues(), state, event);
    }

    private applySelectAll(eligible: any[], state: boolean, event?: MouseEvent): void {
        let next: any[] = (this.value || []).slice();
        const have: { [key: string]: boolean } = Object.create(null);
        next.forEach((v: any) => { have[String(v) as string] = true; });
        if (state) {
            for (let i: number = 0; i < eligible.length; i++) {
                if (this.maximumSelectionLength <= next.length) { break; }
                const k: string = String(eligible[i as number]);
                if (!have[k as string]) { have[k as string] = true; next.push(eligible[i as number]); }
            }
        } else {
            const drop: { [key: string]: boolean } = Object.create(null);
            eligible.forEach((v: any) => { drop[String(v) as string] = true; });
            next = next.filter((v: any) => !drop[String(v) as string]);
        }
        this.setVirtualValue(next);
        this.updateSelectedOptions();
        this.checkMaxSelection();
        this.triggerChange(this.getSelectedItems(), event);
    }

    /**
     * Remote data cannot be enumerated on the client, so Select All asks the server for the whole (filtered) result once.
     *
     * @param {boolean} state - Select or unselect.
     * @param {MouseEvent} event - The originating event.
     * @returns {void}
     */
    private selectAllRemote(state: boolean, event?: MouseEvent): void {
        const query: Query = this.getQuery(null).clone();
        query.queries = query.queries.filter((x: { fn: string }) => x.fn !== 'onSkip' && x.fn !== 'onTake');
        (this.dataSource as DataManager).executeQuery(query).then((result: any) => {
            if (this.isDestroyed) { return; }
            const eligible: any[] = [];
            let rows: any = result && result.result;
            if (rows && !(rows instanceof Array) && rows.result) { rows = rows.result; }
            ((rows instanceof Array ? rows : []) as any[]).forEach((row: any) => {
                if (!this.isVirtualItemDisabled(row)) { eligible.push(this.getVirtualItemValue(row)); }
            });
            this.applySelectAll(eligible, state, event);
        });
    }

    private virtualSelect(
        val: any, e: { ctrlKey?: boolean, shiftKey?: boolean, metaKey?: boolean }, isKey: boolean,
        li?: Element, evt?: MouseEvent): void {
        const showCheckbox: boolean = this.selectionSettings.showCheckbox;
        const mode: string = this.selectionSettings.mode;
        this.virtualFocusValue = val;
        this.virtualFocusActive = isKey;
        if (isKey && showCheckbox) { return; }
        const idx: number = this.getDataIndex(val);
        const additive: boolean = !!(e.ctrlKey || e.metaKey || Browser.isDevice);
        const current: any[] = (this.value || []).slice();
        const has: boolean = this.valueIndex(current, val) > -1;
        let next: any[];
        let isSelect: boolean = true;
        let isRange: boolean = false;
        if (showCheckbox) {
            isSelect = !has;
            if (isSelect && !(this.maximumSelectionLength > current.length)) { return; }
            next = isSelect ? current.concat([val]) : current.filter((v: any) => String(v) !== String(val));
        } else if (additive && has) {
            isSelect = false;
            next = current.filter((v: any) => String(v) !== String(val));
        } else if (e.shiftKey && mode !== 'Single' && this.prevSelDataIdx !== undefined && idx > -1) {
            const data: any[] = this.getAllData();
            const range: any[] = [];
            for (let i: number = Math.min(idx, this.prevSelDataIdx); i <= Math.max(idx, this.prevSelDataIdx); i++) {
                if (!this.isVirtualItemDisabled(data[i as number])) { range.push(this.getVirtualItemValue(data[i as number])); }
            }
            next = additive && mode === 'Multiple' ? current : [];
            range.forEach((v: any) => { if (this.valueIndex(next, v) < 0) { next.push(v); } });
            isRange = true;
        } else if (additive && mode === 'Multiple') {
            next = current.concat([val]);
        } else {
            next = [val];
        }
        if (!isRange) { this.prevSelDataIdx = idx; }
        this.setVirtualValue(next);
        if (isSelect && li && li.id) { this.list.setAttribute('aria-activedescendant', li.id); }
        this.updateSelectedOptions();
        this.triggerChange(this.getSelectedItems(), evt);
        this.checkMaxSelection();
    }

    private focusVirtualValue(val: any, target: number, forward: boolean): void {
        const li: HTMLElement = this.findListElement(this.ulElement, 'li', 'data-value', val);
        if (li && !li.classList.contains('e-virtual-list')) {
            this.applyVirtualState();
            // The block is positioned with a transform, so the browser's own scroll-into-view would move the list by
            // the block offset on every key press. Scroll by data index instead.
            li.focus({ preventScroll: true });
            // Moving DOM focus fires the wrapper's focusout, which clears e-focused from every row. Put it back on the new one.
            li.classList.add('e-focused');
            this.ensureVirtualIndexVisible(target);
        } else {
            // The row is not rendered yet: scroll to it; updateSelectionList() focuses it once the block is rendered.
            this.pendingVirtualFocus = true;
            this.scrollToVirtualIndex(target, forward);
        }
    }

    private virtualUpDownKeyHandler(e: KeyboardEvent): void {
        const data: any[] = this.getAllData();
        if (!data.length) { return; }
        const key: number = e.keyCode;
        const forward: boolean = key === 40 || key === 36 || key === 34;
        const dir: number = forward ? 1 : -1;
        let cur: number = this.virtualFocusValue !== null ? this.getDataIndex(this.virtualFocusValue) : -1;
        if (cur === -1) {
            const f: Element = this.ulElement.querySelector('.e-focused') || this.ulElement.querySelector('.' + cssClass.selected);
            if (f) { cur = this.getDataIndex(this.getFormattedValue(f.getAttribute('data-value'))); }
        }
        let target: number;
        if (key === 36 || key === 35) {
            target = this.getValidDataIndex(key === 36 ? -1 : data.length, dir);
        } else if (cur === -1) {
            target = this.getValidDataIndex(forward ? -1 : data.length, dir);
        } else if (key === 33 || key === 34) {
            const step: number = Math.max(1, Math.floor(this.list.clientHeight / (this.listItemHeight || 1)) - 1);
            const raw: number = Math.min(data.length - 1, Math.max(0, cur + dir * step));
            target = this.getValidDataIndex(raw - dir, dir);
            if (target === -1) { target = this.getValidDataIndex(raw + dir, -dir); }
        } else {
            target = this.getValidDataIndex(cur, dir);
        }
        if (target === -1) { return; }
        if (data[target as number] === undefined) {
            this.virtualFocusActive = true;
            this.pendingVirtualFocus = true;
            this.pendingVirtualFocusIndex = target;
            this.pendingVirtualKeys = { ctrlKey: e.ctrlKey, shiftKey: e.shiftKey };
            this.scrollToVirtualIndex(target, forward);
            return;
        }
        const value: any = this.getVirtualItemValue(data[target as number]);
        const showCheckbox: boolean = this.selectionSettings.showCheckbox;
        this.virtualFocusValue = value;
        this.virtualFocusActive = true;
        this.focusVirtualValue(value, target, forward);
        if (showCheckbox && e.ctrlKey && e.shiftKey && (key === 36 || key === 35)) {
            const from: number = key === 36 ? 0 : Math.max(cur, 0);
            const to: number = key === 36 ? Math.max(cur, 0) : data.length - 1;
            const next: any[] = (this.value || []).slice();
            for (let i: number = from; i <= to; i++) {
                if (this.isVirtualItemDisabled(data[i as number])) { continue; }
                const v: any = this.getVirtualItemValue(data[i as number]);
                const at: number = this.valueIndex(next, v);
                if (at > -1) { next.splice(at, 1); } else { next.push(v); }
            }
            this.setVirtualValue(next);
            this.updateSelectedOptions();
            this.triggerChange(this.getSelectedItems(), null);
        } else if (!e.ctrlKey || (!showCheckbox && e.shiftKey && (key === 36 || key === 35))) {
            this.virtualSelect(value, { ctrlKey: e.ctrlKey, shiftKey: e.shiftKey }, true);
        }
    }
    /* eslint-enable @typescript-eslint/no-explicit-any */

    private initWrapper(): void {
        const hiddenSelect: HTMLElement = this.createElement('select', { className: 'e-hidden-select', attrs: { 'multiple': '' } });
        hiddenSelect.style.visibility = 'hidden';
        this.list.classList.add('e-listbox-wrapper');
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (this.list.querySelector('.e-list-parent') as any).setAttribute('role', 'presentation');
        const groupHdrs: HTMLElement[] = <HTMLElement[] & NodeListOf<Element>>this.list.querySelectorAll('.e-list-group-item');
        for (let i: number = 0; i < groupHdrs.length; i++) {
            groupHdrs[i as number].removeAttribute('tabindex');
            groupHdrs[i as number].setAttribute('role', 'option');
        }
        if (this.itemTemplate) {
            this.list.classList.add('e-list-template');
        }
        this.list.classList.add('e-wrapper');
        this.list.classList.add('e-lib');
        if (this.element.tagName === 'EJS-LISTBOX') {
            if (this.initLoad) {
                this.element.appendChild(this.list);
            }
        } else {
            if (this.initLoad && this.element.parentElement) {
                this.element.parentElement.insertBefore(this.list, this.element);
            }
            this.list.insertBefore(this.element, this.list.firstChild);
            this.element.style.display = 'none';
        }
        this.list.insertBefore(hiddenSelect, this.list.firstChild);
        if (this.list.getElementsByClassName('e-list-item')[0]) {
            this.list.getElementsByClassName('e-list-item')[0].classList.remove(dropDownBaseClasses.focus);
        }
        if (this.itemTemplate) { this.renderReactTemplates(); }
        removeClass([this.list], [dropDownBaseClasses.content, dropDownBaseClasses.root]);
        this.validationAttribute(this.element as HTMLInputElement, hiddenSelect as HTMLSelectElement);
        this.list.setAttribute('role', 'listbox');
        attributes(this.list, { 'role': 'listbox', 'aria-label': 'listbox', 'aria-multiselectable': this.selectionSettings.mode === 'Multiple' ? 'true' : 'false' });
        this.updateSelectionSettings();
    }

    private updateSelectionSettings(): void {
        if (this.selectionSettings.showCheckbox && this.selectionSettings.showSelectAll && this.liCollections.length) {
            const l10nSelect: L10n = new L10n(
                this.getModuleName(), { selectAllText: 'Select All', unSelectAllText: 'Unselect All' }, this.locale);
            this.showSelectAll = true;
            this.selectAllText = l10nSelect.getConstant('selectAllText');
            this.unSelectAllText = l10nSelect.getConstant('unSelectAllText');
            this.popupWrapper = this.list;
            if (this.checkBoxSelectionModule) {
                this.checkBoxSelectionModule.checkAllParent = null;
            }
            if (this.filterParent) {
                const parentNode: HTMLElement = this.filterParent.parentNode as HTMLElement;
                if (parentNode) {
                    const firstChild: Element = this.filterParent.querySelector('input.e-input-filter') as Element;
                    if (!firstChild.classList.contains('e-input-focus') && !firstChild.classList.contains('e-valid-input')
                    && this.selectedListItemCount === 0) {
                        this.filterParent = null;
                    }
                    if (this.selectedListItemCount > 0 && this.showSelectAll) {
                        this.filterParent = null;
                    }
                } else {
                    this.filterParent = null;
                }
            }
            this.notify('selectAll', {});
        }
    }

    private initDraggable(): void {
        if (this.ulElement) {
            this.ulElement.id = this.element.id + '_parent';
        }
        if (this.allowDragAndDrop) {
            if (this.isVirtualActive()) {
                // Remote data cannot be reordered on the client; the persistent ul already carries its Sortable.
                if (this.dataSource instanceof DataManager || this.ulElement.classList.contains('e-sortable')) { return; }
            }
            new Sortable(this.ulElement, {
                scope: this.scope,
                itemClass: 'e-list-item',
                beforeDragStart: this.triggerDragStart.bind(this),
                drag: this.triggerDrag.bind(this),
                beforeDrop: this.beforeDragEnd.bind(this),
                drop: this.dragEnd.bind(this),
                placeHolder: () => { return this.createElement('span', { className: 'e-placeholder' }); },
                helper: (e: { sender: Element }) => {
                    const wrapper: HTMLElement = this.list.cloneNode() as HTMLElement;
                    const ele: HTMLElement = e.sender.cloneNode(true) as HTMLElement;
                    wrapper.appendChild(ele);
                    const refEle: HTMLElement = (this.isVirtualActive() ? this.getVirtualItems()[0] : this.getItems()[0]) as HTMLElement;
                    wrapper.style.width = refEle.offsetWidth + 'px';
                    wrapper.style.height = refEle.offsetHeight + 'px';
                    if ((this.value && this.value.length) > 1 && this.isSelected(ele)) {
                        ele.appendChild(this.createElement('span', {
                            className: 'e-list-badge', innerHTML: this.value.length + ''
                        }));
                    }
                    wrapper.style.zIndex = getZindexPartial(this.element) + '';
                    return wrapper;
                }
            }
            );
        }
    }

    protected updateActionCompleteData(li: HTMLElement, item: { [key: string]: Object }, index: number): void {
        (this.jsonData as { [key: string]: Object }[]).splice(index === null ? this.jsonData.length : index, 0, item);
    }

    private initToolbar(): void {
        const pos: string = this.toolbarSettings.position;
        const prevScope: string = this.element.getAttribute('data-value');
        this.toolbarSettings.items = isNullOrUndefined(this.toolbarSettings.items) ? [] : this.toolbarSettings.items;
        if (this.toolbarSettings.items.length) {
            const toolElem: Element = this.createElement('div', { className: 'e-listbox-tool', attrs: { 'role': 'toolbar' } });
            const wrapper: Element = this.createElement('div', {
                className: 'e-listboxtool-wrapper e-lib e-' + pos.toLowerCase()
            });
            this.list.parentElement.insertBefore(wrapper, this.list);
            wrapper.appendChild(pos === 'Right' ? this.list : toolElem);
            wrapper.appendChild(pos === 'Right' ? toolElem : this.list);
            this.createButtons(toolElem);
            if (!this.element.id) {
                this.element.id = getUniqueID('e-' + this.getModuleName());
            }
            if (this.scope) {
                document.querySelector(this.scope).setAttribute('data-value', this.element.id);
            } else {
                this.updateToolBarState();
            }
        }
        const scope: string = this.element.getAttribute('data-value');
        if (prevScope && scope && (prevScope !== scope)) {
            this.tBListBox = getComponent(document.getElementById(prevScope), this.getModuleName());
            this.tBListBox.updateToolBarState();
        } else if (scope) {
            this.tBListBox = getComponent(document.getElementById(scope), this.getModuleName());
            this.tBListBox.updateToolBarState();
        } else if (this.refreshing) {
            this.updateToolBarState();
        }
    }

    private createButtons(toolElem: Element): void {
        let btn: Button;
        let ele: HTMLButtonElement;
        let title: string;
        const l10n: L10n = new L10n(
            this.getModuleName(),
            {
                moveUp: 'Move Up', moveDown: 'Move Down', moveTo: 'Move To',
                moveFrom: 'Move From', moveAllTo: 'Move All To', moveAllFrom: 'Move All From'
            },
            this.locale
        );
        this.toolbarSettings.items.forEach((value: string) => {
            title = l10n.getConstant(value);
            ele = this.createElement('button', {
                attrs: {
                    'type': 'button',
                    'data-value': value,
                    'title': title,
                    'aria-label': title
                }
            }) as HTMLButtonElement;
            toolElem.appendChild(ele);
            btn = new Button({ iconCss: 'e-icons e-' + value.toLowerCase() }, ele);
            btn.createElement = this.createElement;
        });
    }

    protected validationAttribute(input: HTMLInputElement, hiddenSelect: HTMLSelectElement): void {
        if (this.inputFormName) { input.setAttribute('name', this.inputFormName); }
        super.validationAttribute(input, hiddenSelect);
        hiddenSelect.required = input.required;
        input.required = false;
    }

    private setHeight(): void {
        const ele: HTMLElement = this.toolbarSettings.items.length ? this.list.parentElement : this.list;
        ele.style.height = formatUnit(this.height);
        if (this.allowFiltering && this.height.toString().indexOf('%') > 0) {
            addClass([this.list], 'e-filter-list');
        } else {
            removeClass([this.list], 'e-filter-list');
        }
    }

    private setCssClass(): void {
        const wrap: Element = this.toolbarSettings.items.length ? this.list.parentElement : this.list;
        if (this.cssClass) {
            addClass([wrap], this.cssClass.replace(/\s+/g, ' ').trim().split(' '));
        }
        if (this.enableRtl) {
            addClass([this.list], 'e-rtl');
        }
    }

    private setEnable(): void {
        const ele: Element = this.toolbarSettings.items.length ? this.list.parentElement : this.list;
        if (this.enabled) {
            removeClass([ele], cssClass.disabled);
        } else {
            addClass([ele], cssClass.disabled);
        }
    }

    public showSpinner(): void {
        if (!this.spinner) {
            this.spinner = this.createElement('div', { className: 'e-listbox-wrapper' });
        }
        this.spinner.style.height = formatUnit(this.height);
        if (this.element.parentElement) {
            this.element.parentElement.insertBefore(this.spinner, this.element.nextSibling);
        }
        createSpinner({ target: this.spinner }, this.createElement);
        showSpinner(this.spinner);
    }

    public hideSpinner(): void {
        if (this.spinner.querySelector('.e-spinner-pane')) {
            hideSpinner(this.spinner);
        }
        if (this.spinner.parentElement) {
            detach(this.spinner);
        }
    }

    private onInput(): void {
        this.isDataSourceUpdate = false;
        if (this.keyDownStatus) {
            this.isValidKey = true;
        } else {
            this.isValidKey = false;
        }
        this.keyDownStatus = false;
        this.refreshClearIcon();
    }

    private clearText(): void {
        this.filterInput.value = '';
        this.refreshClearIcon();
        const event: KeyboardEvent = document.createEvent('KeyboardEvent');
        this.isValidKey = true;
        this.KeyUp(event);
    }

    private refreshClearIcon(): void {
        if (this.filterInput.parentElement.querySelector('.' + listBoxClasses.clearIcon)) {
            const clearElement: HTMLElement = <HTMLElement>this.filterInput.parentElement.querySelector('.' + listBoxClasses.clearIcon);
            clearElement.style.visibility = this.filterInput.value === '' ? 'hidden' : 'visible';
        }
    }

    protected onActionComplete(
        ulElement: HTMLElement,
        list: obj[] | boolean[] | string[] | number[],
        e?: Object): void {
        let searchEle: Element; let filterElem: HTMLInputElement; let txtLength: number;
        if (this.allowFiltering && this.list.getElementsByClassName('e-filter-parent')[0]) {
            searchEle = this.list.getElementsByClassName('e-filter-parent')[0].cloneNode(true) as Element;
        }
        if (list.length === 0) {
            const noRecElem: Element = ulElement.childNodes[0] as Element;
            if (noRecElem) {
                ulElement.removeChild(noRecElem);
            }
        }
        if (this.allowFiltering) {
            filterElem = (this.list.getElementsByClassName('e-input-filter')[0] as HTMLInputElement);
            if (filterElem) {
                txtLength = filterElem.selectionStart;
            }
        }
        super.onActionComplete(ulElement, list, e);
        this.initWrapper();


        if (this.allowFiltering && !isNullOrUndefined(searchEle) &&
            !(this.isVirtualActive() && this.list.getElementsByClassName('e-filter-parent').length > 0)) {
            this.list.insertBefore(searchEle, this.list.firstElementChild);
            this.filterParent = this.list.getElementsByClassName('e-filter-parent')[0] as HTMLElement;
            this.filterWireEvents(searchEle);
            const inputSearch: HTMLElement = searchEle.querySelector('.e-input-filter');
            if (inputSearch) {
                inputSearch.addEventListener('focus', function(): void {
                    if (!(searchEle.childNodes[0] as HTMLElement).classList.contains('e-input-focus')) {
                        (searchEle.childNodes[0] as HTMLElement).classList.add('e-input-focus');
                    }
                });
                inputSearch.addEventListener('blur', function(): void {
                    if ((searchEle.childNodes[0] as HTMLElement).classList.contains('e-input-focus')) {
                        (searchEle.childNodes[0] as HTMLElement).classList.remove('e-input-focus');
                    }
                });
            }
        }
        this.setSelection(this.value, true, false, !this.isRendered);
        this.initDraggable();
        this.mainList = this.ulElement;
        if (this.initLoad) {
            this.jsonData = []; extend(this.jsonData, list, []);
            this.initToolbarAndStyles();
            this.wireEvents();
            if (this.showCheckbox) {
                this.setCheckboxPosition();
            }
            if (this.allowFiltering) {
                this.setFiltering();
            }
        } else {
            if (this.isDataSourceUpdate) {
                this.jsonData = []; extend(this.jsonData, list, []);
                this.isDataSourceUpdate = false;
            }
            if (this.allowFiltering) {
                filterElem = (this.list.getElementsByClassName('e-input-filter')[0] as HTMLInputElement);
                if (isNullOrUndefined(filterElem)) { return; }
                filterElem.selectionStart = txtLength;
                filterElem.selectionEnd = txtLength;
                if (filterElem.value !== '' || (filterElem.value === '' && this.isBackSpace)) {
                    filterElem.focus();
                    setTimeout(() => { this.isBackSpace = false; });
                }
            }
        }
        if (this.toolbarSettings.items.length && this.scope && this.scope.indexOf('#') > -1 && !isNullOrUndefined(e)) {
            const scope: string = this.scope.replace('#', '');
            const scopedLB: ListBox = getComponent(document.getElementById(scope), this.getModuleName());
            scopedLB.initToolbar();
        }
        this.initLoad = false;
        this.setVirtualizationMetrics();
    }

    private initToolbarAndStyles(): void {
        this.initToolbar();
        this.setCssClass();
        this.setEnable();
        this.setHeight();
    }

    private triggerDragStart(args: DragEventArgs ): void {
        let badge: Element;
        if (this.isVirtualActive()) {
            const grabbed: Element = args.target as Element;
            if (grabbed && grabbed.closest && grabbed.closest('.e-virtual-list')) {
                args.cancel = true;
                return;
            }
            this.endVirtualDrag();
            this.isVirtualDragging = true;
            this.virtualDragAnchor = undefined;
            EventHandler.add(document, 'mouseup touchend', this.endVirtualDrag, this);
        }
        const extendedArgs: any = extend(this.getDragArgs(args), { dragSelected: true }, {cancel: false}) as DragEventArgs;
        if (Browser.isIos) {
            this.list.style.overflow = 'hidden';
        }
        this.trigger('dragStart', extendedArgs, (dragEventArgs: DragEventArgs) => {
            this.allowDragAll = dragEventArgs.dragSelected;
            if (!this.allowDragAll) {
                badge = this.ulElement.getElementsByClassName('e-list-badge')[0];
                if (badge) { detach(badge); }
            }
            if (dragEventArgs.cancel) {
                args.cancel = true;
            }
        });
    }

    private triggerDrag(args: DragEventArgs): void {
        if (this.isVirtualDragging) { this.recordVirtualPlaceholder(); }
        let scrollParent: HTMLElement; let boundRect: DOMRect; const scrollMoved: number = 36;
        let scrollHeight: number = 10;
        if (this.itemTemplate && args.target) {
            if (args.target && args.target.closest('.e-list-item')) {
                scrollHeight = args.target.closest('.e-list-item').scrollHeight;
            } else {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const listItem: HTMLElement = (args as any).element.querySelector('.e-list-item');
                if (listItem) {
                    scrollHeight = listItem.scrollHeight;
                }
            }
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const event: any = (args as any).event; let wrapper: HTMLElement; this.stopTimer();
        if (args.target && (args.target.classList.contains('e-listbox-wrapper') || args.target.classList.contains('e-list-item')
        || args.target.classList.contains('e-filter-parent') || args.target.classList.contains('e-input-group')
        || args.target.closest('.e-list-item'))) {
            if (args.target.classList.contains('e-list-item') || args.target.classList.contains('e-filter-parent')
            || args.target.classList.contains('e-input-group')
            || args.target.closest('.e-list-item')) {
                wrapper = args.target.closest('.e-listbox-wrapper') as HTMLElement;
            } else {
                wrapper = args.target as HTMLElement;
            }
            if (this.allowFiltering && !wrapper.querySelector('.e-virtual-ddl-content')) {
                scrollParent = wrapper.querySelector('.e-list-parent');
            } else {
                scrollParent = wrapper;
            }
            if (scrollParent) {
                boundRect = scrollParent.getBoundingClientRect() as DOMRect;
                if ((boundRect.y + scrollParent.offsetHeight) - (event.clientY + scrollMoved) < 1) {
                    this.timer = window.setInterval(() => { this.setScrollDown(scrollParent, scrollHeight, true); }, 70);
                }
                else if ((event.clientY - scrollMoved) - boundRect.y < 1) {
                    this.timer = window.setInterval(() => { this.setScrollDown(scrollParent, scrollHeight, false); }, 70);
                }
            }
        }
        if (args.target === null) {
            return;
        }
        this.trigger('drag', this.getDragArgs(args as DragEventArgs));
    }

    private setScrollDown(scrollElem: Element, scrollPixel: number, isScrollDown: boolean): void {
        if (isScrollDown) {
            scrollElem.scrollTop = scrollElem.scrollTop + scrollPixel;
        } else {
            scrollElem.scrollTop = scrollElem.scrollTop - scrollPixel;
        }
    }

    private stopTimer(): void {
        window.clearInterval(this.timer);
    }

    private beforeDragEnd(args: DropEventArgs): void {
        this.stopTimer();
        const items: object[] = [];
        this.dragValue = this.getFormattedValue(args.droppedElement.getAttribute('data-value')) as string;
        if (this.isVirtualActive()) {
            // Selection lives in `value`, so off-screen selected items are dragged too.
            const picked: (string | number | boolean)[] = this.allowDragAll && this.value
                && this.valueIndex(this.value as (string | number | boolean)[], this.dragValue) > -1 ?
                (this.value as (string | number | boolean)[]).slice() : [this.dragValue];
            args.items = this.getDataByValues(picked as string[] | number[] | boolean[]);
        } else if (this.allowDragAll) {
            let selectedValues: (string | number | boolean)[] = [];
            if (this.selectionSettings.showCheckbox && this.allowFiltering) {
                const visibleSelected: (string | number | boolean)[] = [];
                const selectedList: Element[] = this.getSelectedItems();
                for (let index: number = 0; index < selectedList.length; index++) {
                    const formattedValue: string | number | boolean = this.getFormattedValue(selectedList[index as number].getAttribute('data-value'));
                    visibleSelected.push(formattedValue);
                }
                selectedValues = visibleSelected.length ? visibleSelected
                    : ((this.value ? (this.value as (string | number | boolean)[]).slice() : []));
            }
            else {
                const selectedList: Element[] = this.getSelectedItems();
                for (let index: number = 0; index < selectedList.length; index++) {
                    const formattedValue: string | number | boolean = this.getFormattedValue(selectedList[index as number].getAttribute('data-value'));
                    selectedValues.push(formattedValue);
                }
            }
            if (selectedValues.indexOf(this.dragValue) > -1) {
                args.items = this.getDataByValues(selectedValues as string[] | number[] | boolean[]);
            }
            else {
                args.items = this.getDataByValues([this.dragValue] as string[] | number[] | boolean[]);
            }
        }
        else {
            args.items = this.getDataByValues([this.dragValue] as string[] | number[] | boolean[]);
        }
        if (this.allowDragAll) {
            this.customDraggedItem = args.items;
        }
        extend(items, args.items);
        if (this.isVirtualActive()) {
            // previousIndex is an index in this list, currentIndex one in the list the item is dropped on.
            const destObj: ListBox = this.getComponent(args.target) || this;
            // After an auto-scroll re-render the dragged element is no longer in the list, so Sortable cannot measure it.
            args.previousIndex = isNullOrUndefined(args.previousIndex) ? this.getDataIndex(this.dragValue) :
                this.getVirtualDataIndexOfDom(this.ulElement, args.previousIndex);
            if (destObj.isVirtualActive()) { args.currentIndex = destObj.getVirtualDataIndexOfDom(destObj.ulElement, args.currentIndex); }
        }
        this.trigger('beforeDrop', args);
        if (JSON.stringify(args.items) !== JSON.stringify(items)) {
            this.customDraggedItem = args.items;
        }
    }

    private dragEnd(args: DropEventArgs): void {
        let listData: dataType[]; let liColl: HTMLElement[]; let jsonData: dataType[]; let droppedData: dataType;
        let selectedOptions: (string | boolean | number)[]; let sortedData: dataType[];
        const dropValue: string | number | boolean = this.getFormattedValue(args.droppedElement.getAttribute('data-value'));
        const listObj: ListBox = this.getComponent(args.droppedElement);
        const getArgs: Object = this.getDragArgs({ target: args.droppedElement } as DragEventArgs , true);
        const sourceArgs: Object = { previousData: this.dataSource }; const destArgs: Object = { previousData: listObj.dataSource };
        let dragArgs: Object = extend({}, getArgs, { target: args.target, source: { previousData: this.dataSource },
            previousIndex: args.previousIndex, currentIndex: args.currentIndex });
        if (listObj !== this) {
            const sourceArgs1: Object = extend( sourceArgs, {currentData: this.listData});
            dragArgs = extend(dragArgs, { source: sourceArgs1, destination: destArgs} );
        }
        if (Browser.isIos) {
            this.list.style.overflow = '';
        }
        if (listObj && listObj !== this && !listObj.allowDragAndDrop) {
            return;
        }
        if (this.isVirtualActive() || (listObj && listObj.isVirtualActive())) {
            this.virtualDragEnd(args, listObj, dragArgs, sourceArgs, destArgs);
            return;
        }
        const targetListObj: ListBox = this.getComponent(args.target);
        if (targetListObj && targetListObj.listData.length === 0) {
            const noRecElem: Element = targetListObj.ulElement.childNodes[0] as Element;
            if (noRecElem && targetListObj.allowDragAndDrop) {
                targetListObj.ulElement.removeChild(noRecElem);
            }
        }
        if (listObj === this) {
            const ul: Element = this.ulElement;
            listData = [].slice.call(this.listData); liColl = [].slice.call(this.liCollections);
            jsonData = [].slice.call(this.jsonData); sortedData = [].slice.call(this.sortedData);
            const toSortIdx: number = args.currentIndex;
            let toIdx: number = args.currentIndex = this.getCurIdx(this, args.currentIndex);
            const rIdx: number = listData.indexOf(this.getDataByValue(dropValue));
            const jsonIdx: number = jsonData.indexOf(this.getDataByValue(dropValue));
            const sIdx: number = sortedData.indexOf(this.getDataByValue(dropValue));
            listData.splice(toIdx, 0, listData.splice(rIdx, 1)[0] as obj);
            sortedData.splice(toSortIdx, 0, sortedData.splice(sIdx, 1)[0] as obj);
            jsonData.splice(toIdx, 0, jsonData.splice(jsonIdx, 1)[0] as obj);
            liColl.splice(toIdx, 0, liColl.splice(rIdx, 1)[0] as HTMLElement);
            if (this.allowDragAll) {
                selectedOptions = this.value && Array.prototype.indexOf.call(this.value, dropValue) > -1 ? this.value : [dropValue];
                if (!isNullOrUndefined(this.customDraggedItem)) {
                    selectedOptions = [];
                    this.customDraggedItem.forEach((item: object) => {
                        selectedOptions.push(getValue(this.fields.value, item));
                    });
                }
                selectedOptions.forEach((value: string) => {
                    if (value !== dropValue) {
                        const idx: number = listData.indexOf(this.getDataByValue(value));
                        const jsonIdx: number = jsonData.indexOf(this.getDataByValue(value));
                        const sIdx: number = sortedData.indexOf(this.getDataByValue(value));
                        if (idx > toIdx) {
                            toIdx++;
                        }
                        jsonData.splice(toIdx, 0, jsonData.splice(jsonIdx, 1)[0] as obj);
                        listData.splice(toIdx, 0, listData.splice(idx, 1)[0] as obj);
                        sortedData.splice(toSortIdx, 0, sortedData.splice(sIdx, 1)[0] as obj);
                        liColl.splice(toIdx, 0, liColl.splice(idx, 1)[0] as HTMLElement);
                        ul.insertBefore(this.getItems()[this.getIndexByValue(value)], ul.getElementsByClassName('e-placeholder')[0]);
                    }
                });
            }
            (this.listData as dataType[]) = listData; (this.jsonData as dataType[]) = jsonData;
            (this.sortedData as dataType[]) = sortedData; this.liCollections = liColl;
        } else {
            let li: Element; const fLiColl: HTMLElement[] = [].slice.call(this.liCollections);
            let currIdx: number = args.currentIndex = this.getCurIdx(listObj, args.currentIndex); const ul: Element = listObj.ulElement;
            listData = [].slice.call(listObj.listData); liColl = [].slice.call(listObj.liCollections);
            jsonData = [].slice.call(listObj.jsonData); sortedData = [].slice.call(listObj.sortedData);
            selectedOptions = (this.value && Array.prototype.indexOf.call(this.value, dropValue) > -1 && this.allowDragAll)
                ? this.value : [dropValue];
            if (!isNullOrUndefined(this.customDraggedItem)) {
                selectedOptions = [];
                this.customDraggedItem.forEach((item: object) => {
                    selectedOptions.push(getValue(this.fields.value, item));
                });
            }
            const fListData: dataType[] = [].slice.call(this.listData); const fSortData: dataType[] = [].slice.call(this.sortedData);
            selectedOptions.forEach((value: string) => {
                droppedData = this.getDataByValue(value);
                const srcIdx: number = (this.listData as dataType[]).indexOf(droppedData);
                const jsonSrcIdx: number = (this.jsonData as dataType[]).indexOf(droppedData);
                const sortIdx: number = (this.sortedData as dataType[]).indexOf(droppedData);
                fListData.splice(srcIdx, 1); this.jsonData.splice(jsonSrcIdx, 1);
                fSortData.splice(sortIdx, 1); (this.listData as dataType[]) = fListData; (this.sortedData as dataType[]) = fSortData;
                const destIdx: number = value === dropValue ? args.currentIndex : currIdx;
                listData.splice(destIdx, 0, droppedData); jsonData.splice(destIdx, 0, droppedData);
                sortedData.splice(destIdx, 0, droppedData);
                liColl.splice(destIdx, 0, fLiColl.splice(srcIdx, 1)[0]);
                if (!value) {
                    const liCollElem: Element[] = this.getItems();
                    for (let i: number = 0; i < liCollElem.length; i++ ) {
                        if (liCollElem[i as number].getAttribute('data-value') === null && liCollElem[i as number].classList.contains('e-list-item')) {
                            li = liCollElem[i as number];
                            break;
                        }
                    }
                } else {
                    li = this.getItems()[this.getIndexByValue(value)];
                }
                if (!li) { li = args.helper; }
                this.removeSelected(this, value === dropValue ? [args.droppedElement] : [li]);
                ul.insertBefore(li, ul.getElementsByClassName('e-placeholder')[0]);
                currIdx++;
            });
            if (this.fields.groupBy) {
                const sourceElem: HTMLElement = this.renderItems(this.listData as obj[], this.fields);
                this.updateListItems(sourceElem, this.ulElement); this.setSelection();
            }
            if (listObj.sortOrder !== 'None' || this.selectionSettings.showCheckbox
                !== listObj.selectionSettings.showCheckbox || listObj.fields.groupBy || listObj.itemTemplate || this.itemTemplate) {
                const sortable: { placeHolderElement: Element } = getComponent(ul as HTMLElement, 'sortable');
                const sourceElem: HTMLElement = listObj.renderItems(listData as obj[], listObj.fields);
                listObj.updateListItems(sourceElem, ul as HTMLElement); this.setSelection();
                if (sortable.placeHolderElement) {
                    ul.appendChild(sortable.placeHolderElement);
                }
                ul.appendChild(args.helper); listObj.setSelection();
            }
            this.liCollections = fLiColl; listObj.liCollections = liColl;
            (listObj.jsonData as dataType[]) = extend([], [], jsonData, false) as dataType[];
            (listObj.listData as dataType[]) = extend([], [], listData, false) as dataType[];
            if (listObj.sortOrder === 'None') {
                (listObj.sortedData as dataType[]) = extend([], [], sortedData, false) as dataType[];
            }
            if (this.listData.length === 0) {
                this.l10nUpdate();
            }
        }
        if (this === listObj) {
            const sourceArgs1: Object = extend( sourceArgs, {currentData: listData});
            dragArgs = extend(dragArgs, {source: sourceArgs1});
        } else {
            const dragArgs1: Object = extend(destArgs, {currentData: listData});
            dragArgs = extend(dragArgs, { destination: dragArgs1 });
        }
        if (!isNullOrUndefined(this.customDraggedItem)) {
            (dragArgs as DragEventArgs).items = this.customDraggedItem;
        }
        this.trigger('drop', dragArgs);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const liCollElem: NodeListOf<Element> = (dragArgs as any).elements;
        if (liCollElem.length) {
            for (let i: number = 0; i < liCollElem.length; i++) {
                liCollElem[i as number].classList.remove('e-grabbed');
            }
        }
        if (this.toolbarSettings.items.length > 0 ) {
            this.updateToolBarState();
        }
        else if (this.tBListBox && this.tBListBox.toolbarSettings.items.length > 0 ) {
            this.tBListBox.updateToolBarState();
        }
    }

    /* eslint-disable @typescript-eslint/no-explicit-any */
    private getFullItems(): any[] {
        if (this.isVirtualActive() && this.dataSource instanceof Array) { return this.dataSource as any[]; }
        return (this.jsonData as any[]) || [];
    }

    /**
     * Drag and drop when either list is virtualized. The rendered block is not the whole list, so the move is done on the
     * data (positioned by the neighbouring item the drop landed next to) and the affected lists are re-rendered.
     *
     * @param {DropEventArgs} args - The drop arguments.
     * @param {ListBox} listObj - The list that now holds the dropped element.
     * @param {Object} dragArgs - The drop event arguments being built.
     * @param {Object} sourceArgs - Source list arguments.
     * @param {Object} destArgs - Destination list arguments.
     * @returns {void}
     */
    private virtualDragEnd(args: DropEventArgs, listObj: ListBox, dragArgs: Object, sourceArgs: Object, destArgs: Object): void {
        this.endVirtualDrag();
        const same: boolean = listObj === this;
        const valueOf: (item: any) => string = (item: any) => String(this.getVirtualItemValue(item));
        const dropValue: string = String(this.getFormattedValue(args.droppedElement.getAttribute('data-value')));
        const srcData: any[] = this.getFullItems();
        const dstData: any[] = same ? srcData : listObj.getFullItems();
        let values: any[] = [dropValue];
        if (this.allowDragAll && this.value && this.valueIndex(this.value as any[], dropValue) > -1) {
            values = (this.value as any[]).slice();
        }
        if (!isNullOrUndefined(this.customDraggedItem)) {
            values = [];
            this.customDraggedItem.forEach((item: object) => { values.push(this.getVirtualItemValue(item)); });
        }
        const moveSet: { [key: string]: boolean } = Object.create(null);
        values.forEach((v: any) => { moveSet[String(v) as string] = true; });
        const moved: any[] = [];
        srcData.forEach((item: any) => {
            if (moveSet[valueOf(item) as string]) { if (valueOf(item) === dropValue) { moved.unshift(item); } else { moved.push(item); } }
        });
        if (!moved.length) { return; }
        const indexOfValue: (arr: any[], key: string) => number = (arr: any[], key: string) => {
            for (let i: number = 0; i < arr.length; i++) { if (valueOf(arr[i as number]) === key) { return i; } }
            return -1;
        };
        const isItem: (el: Element) => boolean = (el: Element) => el.classList.contains('e-list-item') && !el.classList.contains('e-virtual-list');
        const isMoved: (el: Element) => boolean = (el: Element) => !!moveSet[String(this.getFormattedValue(el.getAttribute('data-value'))) as string];
        let nextValue: string = null; let prevValue: string = null;
        let sibling: Element = args.droppedElement.nextElementSibling;
        while (sibling && !(isItem(sibling) && !isMoved(sibling))) { sibling = sibling.nextElementSibling; }
        if (sibling) {
            nextValue = sibling.getAttribute('data-value');
        } else {
            sibling = args.droppedElement.previousElementSibling;
            while (sibling && !(isItem(sibling) && !isMoved(sibling))) { sibling = sibling.previousElementSibling; }
            if (sibling) { prevValue = sibling.getAttribute('data-value'); }
        }
        const rest: (arr: any[]) => any[] = (arr: any[]) => arr.filter((item: any) => !moveSet[valueOf(item) as string]);
        const base: any[] = rest(dstData);
        let at: number = base.length;
        if (nextValue !== null) {
            const n: number = indexOfValue(base, nextValue); at = n < 0 ? base.length : n;
        } else if (prevValue !== null) {
            const p: number = indexOfValue(base, prevValue); at = p < 0 ? base.length : p + 1;
        }
        const previousIndex: number = indexOfValue(srcData, dropValue);
        const newDst: any[] = base.slice(0, at).concat(moved, base.slice(at));
        const newSrc: any[] = same ? newDst : rest(srcData);
        // Events report data indexes in virtual mode.
        args.previousIndex = previousIndex; args.currentIndex = at;
        dragArgs = extend(dragArgs, { previousIndex: previousIndex, currentIndex: at });
        this.applyFullItems(this, newSrc);
        if (!same) {
            this.setProperties({ value: ((this.value as any[]) || []).filter((v: any) => !moveSet[String(v) as string]) }, true);
            listObj.applyFullItems(listObj, newDst);
            this.updateSelectTag();
        }
        if (same) {
            dragArgs = extend(dragArgs, { source: extend(sourceArgs, { currentData: newDst }) });
        } else {
            dragArgs = extend(dragArgs, {
                source: extend(sourceArgs, { currentData: newSrc }), destination: extend(destArgs, { currentData: newDst })
            });
        }
        if (!isNullOrUndefined(this.customDraggedItem)) { (dragArgs as DragEventArgs).items = this.customDraggedItem; }
        this.trigger('drop', dragArgs);
        const grabbedElems: any = (dragArgs as any).elements;
        if (grabbedElems && grabbedElems.length) {
            for (let i: number = 0; i < grabbedElems.length; i++) { grabbedElems[i as number].classList.remove('e-grabbed'); }
        }
        if (this.toolbarSettings.items.length > 0) {
            this.updateToolBarState();
        } else if (this.tBListBox && this.tBListBox.toolbarSettings.items.length > 0) {
            this.tBListBox.updateToolBarState();
        }
    }

    private applyFullItems(lb: ListBox, items: any[]): void {
        if (!lb.isVirtualActive()) {
            lb.dataSource = items as any;
            lb.dataBind();
            return;
        }
        lb.setProperties({ dataSource: items }, true);
        lb.jsonData = items.slice();
        lb.virtualGroupDataSource = null;
        lb.virtualCache = null;
        lb.totalItemCount = lb.dataCount = items.length;
        const size: number = Math.max(1, ((lb.viewPortInfo.endIndex || 0) - (lb.viewPortInfo.startIndex || 0)) || lb.itemCount);
        const start: number = Math.min(lb.viewPortInfo.startIndex || 0, Math.max(0, items.length - size));
        const end: number = Math.min(items.length, start + size);
        lb.checkAndResetCache();
        lb.viewPortInfo.startIndex = lb.virtualItemStartIndex = start;
        lb.viewPortInfo.endIndex = lb.virtualItemEndIndex = end;
        lb.previousStartIndex = lb.scrollPreStartIndex = start;
        lb.previousEndIndex = end;
        lb.virtualListInfo = lb.viewPortInfo;
        // The wrapper is rebuilt by this render, which clamps scrollTop while it is empty. Keep the position, and keep the
        // engine from treating the resulting scroll events as user scrolling.
        const top: number = lb.list ? lb.list.scrollTop : 0;
        lb.isVirtualScrolling = true;
        try {
            lb.notify('dataProcessAsync', null);
        } finally {
            if (lb.list && top) { lb.list.scrollTop = top; }
            window.setTimeout(() => { lb.isVirtualScrolling = false; }, 120);
        }
    }

    private canVirtualMove(): boolean {
        return !this.isVirtualActive() || this.dataSource instanceof Array;
    }

    private syncToolbars(lists: ListBox[]): void {
        lists.forEach((l: ListBox) => {
            if (l.toolbarSettings.items.length) {
                l.updateToolBarState();
            } else if (l.tBListBox && l.tBListBox.toolbarSettings.items.length) {
                l.tBListBox.updateToolBarState();
            }
        });
    }

    private virtualSelectionValues(lb: ListBox, elems?: Element[]): any[] {
        if (elems) { return elems.map((e: Element) => lb.getFormattedValue(e.getAttribute('data-value'))); }
        return ((lb.value as any[]) || []).slice();
    }

    private isVirtualEdgeSelected(first: boolean): boolean {
        const data: any[] = this.getFullItems();
        const item: any = first ? data[0] : data[data.length - 1];
        return !isNullOrUndefined(item) && this.valueIndex(this.value as any[], this.getVirtualItemValue(item)) > -1;
    }

    /**
     * moveTo / moveFrom while either list is virtualized: the rendered rows are only a slice, so the move runs on the data
     * of the selected values (including the ones that are not rendered) and both lists are re-rendered.
     *
     * @param {ListBox} fListBox - Source list.
     * @param {ListBox} tListBox - Destination list.
     * @param {boolean} isKey - Triggered from the keyboard.
     * @param {Element[]} value - Elements given to the public API.
     * @param {number} index - Destination index.
     * @returns {void}
     */
    private virtualMoveData(fListBox: ListBox, tListBox: ListBox, isKey?: boolean, value?: Element[], index?: number): void {
        const keyOf: (item: any) => string = (item: any) => String(fListBox.getVirtualItemValue(item));
        const picked: any[] = this.virtualSelectionValues(fListBox, value);
        const pickedKeys: { [key: string]: boolean } = Object.create(null);
        picked.forEach((v: any) => { pickedKeys[String(v) as string] = true; });
        const src: any[] = fListBox.getFullItems();
        const moved: any[] = src.filter((item: any) => pickedKeys[keyOf(item) as string] === true && !fListBox.isVirtualItemDisabled(item));
        if (!moved.length) {
            fListBox.setProperties({ value: [] }, true);
            fListBox.applyVirtualState();
            fListBox.updateSelectTag();
            this.syncToolbars([fListBox, tListBox, this]);
            return;
        }
        const args: { [key: string]: Object } = { cancel: false, items: moved, eventName: this.toolbarAction };
        fListBox.trigger('actionBegin', args);
        if (args.cancel) { return; }
        const firstAt: number = src.indexOf(moved[0]);
        const movedKeys: { [key: string]: boolean } = Object.create(null);
        moved.forEach((m: any) => { movedKeys[keyOf(m) as string] = true; });
        const newSrc: any[] = src.filter((item: any) => movedKeys[keyOf(item) as string] !== true);
        const dst: any[] = tListBox.getFullItems();
        const at: number = index ? Math.min(index, dst.length) : dst.length;
        const newDst: any[] = dst.slice(0, at).concat(moved, dst.slice(at));
        // Same as selectNextList(): a single moved item hands the selection to the item that takes its place.
        let nextValues: any[] = [];
        if (moved.length === 1 && newSrc.length && !fListBox.selectionSettings.showCheckbox) {
            const start: number = Math.min(firstAt, newSrc.length - 1);
            let n: number = -1;
            for (let i: number = start; n < 0 && i < newSrc.length; i++) {
                if (!fListBox.isVirtualItemDisabled(newSrc[i as number])) {
                    n = i;
                }
            }
            for (let i: number = start - 1; n < 0 && i >= 0; i--) { if (!fListBox.isVirtualItemDisabled(newSrc[i as number])) { n = i; } }
            if (n > -1) { nextValues = [fListBox.getVirtualItemValue(newSrc[n as number])]; }
        }
        fListBox.setProperties({ value: nextValues }, true);
        fListBox.applyFullItems(fListBox, newSrc);
        tListBox.applyFullItems(tListBox, newDst);
        if (!fListBox.isVirtualActive()) { fListBox.setSelection(); }
        fListBox.updateSelectTag();
        fListBox.trigger('actionComplete', { items: moved, eventName: this.toolbarAction });
        if (isKey) { this.list.focus(); }
        this.syncToolbars([fListBox, tListBox, this]);
    }

    private virtualMoveAllData(fListBox: ListBox, tListBox: ListBox, isKey?: boolean, index?: number): void {
        const src: any[] = fListBox.getFullItems();
        const args: { [key: string]: Object } = { cancel: false, items: src.slice(), eventName: this.toolbarAction };
        fListBox.trigger('actionBegin', args);
        if (args.cancel) { return; }
        const moved: any[] = src.filter((item: any) => !fListBox.isVirtualItemDisabled(item));
        const kept: any[] = src.filter((item: any) => fListBox.isVirtualItemDisabled(item));
        const dst: any[] = tListBox.getFullItems();
        const at: number = index ? Math.min(index, dst.length) : dst.length;
        const newDst: any[] = dst.slice(0, at).concat(moved, dst.slice(at));
        fListBox.setProperties({ value: [] }, true);
        fListBox.applyFullItems(fListBox, kept);
        tListBox.applyFullItems(tListBox, newDst);
        fListBox.updateSelectTag();
        fListBox.trigger('actionComplete', { items: args.items, eventName: this.toolbarAction });
        if (isKey) { this.list.focus(); }
        this.syncToolbars([fListBox, tListBox, this]);
    }

    private virtualMoveUpDown(isUp?: boolean, isKey?: boolean, value?: Element[], isTop?: boolean, isBottom?: boolean): void {
        const keyOf: (item: any) => string = (item: any) => String(this.getVirtualItemValue(item));
        const picked: any[] = this.virtualSelectionValues(this, value);
        if (!picked.length) { return; }
        const pickedKeys: { [key: string]: boolean } = Object.create(null);
        picked.forEach((v: any) => { pickedKeys[String(v) as string] = true; });
        const src: any[] = this.getFullItems().slice();
        if (!src.length) { return; }
        const firstItemPicked: boolean = pickedKeys[keyOf(src[0]) as string];
        const lastItemPicked: boolean = pickedKeys[keyOf(src[src.length - 1]) as string];
        if (!value && ((isUp && firstItemPicked) || (!isUp && lastItemPicked))) {
            return;
        }
        const items: any[] = src.filter((item: any) => pickedKeys[keyOf(item) as string] === true);
        const args: { [key: string]: Object } = { cancel: false, items: items, eventName: this.toolbarAction };
        this.trigger('actionBegin', args);
        if (args.cancel) { return; }
        const asc: string[] = items.map((item: any) => keyOf(item));
        const order: string[] = isUp ? asc : asc.slice().reverse();
        const indexOfKey: (k: string) => number = (k: string) => {
            for (let i: number = 0; i < src.length; i++) { if (keyOf(src[i as number]) === k) { return i; } }
            return -1;
        };
        order.forEach((k: string) => {
            const i: number = indexOfKey(k);
            if (i < 0) { return; }
            if (isTop) {
                src.unshift(src.splice(i, 1)[0]);
            } else if (isBottom) {
                src.push(src.splice(i, 1)[0]);
            } else if (isUp) {
                if (i > 0) { src.splice(i - 1, 0, src.splice(i, 1)[0]); }
            } else if (i < src.length - 1) {
                src.splice(i + 1, 0, src.splice(i, 1)[0]);
            }
        });
        this.applyFullItems(this, src);
        this.trigger('actionComplete', { items: items, eventName: this.toolbarAction });
        const focusKey: string = order[0];
        this.ensureVirtualIndexVisible(indexOfKey(focusKey));
        if (isKey) {
            this.virtualFocusValue = focusKey;
            this.virtualFocusActive = true;
            this.pendingVirtualFocus = true;
        } else if (this.toolbarSettings.items.length) {
            (this.getToolElem().querySelector('[data-value=' + (isUp ? 'moveUp' : 'moveDown') + ']') as HTMLElement).focus();
        }
        this.syncToolbars([this]);
    }
    /* eslint-enable @typescript-eslint/no-explicit-any */

    private updateListItems(sourceElem: HTMLElement, destElem: HTMLElement): void {
        destElem.innerHTML = '';
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        destElem.append(...sourceElem.childNodes as any);
    }

    private removeSelected(listObj: ListBox, elems: Element[]): void {
        if (listObj.selectionSettings.showCheckbox) {
            elems.forEach((ele: Element) => { ele.getElementsByClassName('e-frame')[0].classList.remove('e-check'); });
        } else {
            removeClass(elems, cssClass.selected);
        }
    }

    private getCurIdx(listObj: ListBox, idx: number): number {
        if (listObj.fields.groupBy) {
            idx -= [].slice.call(listObj.ulElement.children).slice(0, idx)
                .filter((ele: Element) => ele.classList.contains(cssClass.group)).length;
        }
        return idx;
    }

    private getComponent(li: Element): ListBox {
        let listObj: ListBox;
        const ele: HTMLElement = (this.element.tagName === 'EJS-LISTBOX' ? closest(li, '.e-listbox')
            : closest(li, '.e-listbox-wrapper') && closest(li, '.e-listbox-wrapper').querySelector('.e-listbox')) as HTMLElement;
        if (ele) {
            listObj = getComponent(ele, this.getModuleName());
        }
        return listObj;
    }

    /**
     * Sets the enabled state to DropDownBase.
     *
     * @returns {void}
     */
    protected setEnabled(): void {
        this.element.setAttribute('aria-disabled', (this.enabled) ? 'false' : 'true');
    }

    protected listOption(
        dataSource: obj[] | string[] | number[] | boolean[],
        fields: FieldSettingsModel): FieldSettingsModel {
        this.listCurrentOptions = super.listOption(dataSource, fields);
        this.listCurrentOptions = extend({}, this.listCurrentOptions, { itemCreated: this.triggerBeforeItemRender.bind(this) }, true);
        this.notify('listoption', { module: 'CheckBoxSelection' });
        return this.listCurrentOptions;
    }

    private triggerBeforeItemRender(e: { item: Element, curData: obj }): void {
        e.item.setAttribute('tabindex', '-1');
        this.trigger('beforeItemRender', { element: e.item, item: e.curData });
    }

    public requiredModules(): ModuleDeclaration[] {
        const modules: ModuleDeclaration[] = [];
        if (this.selectionSettings.showCheckbox) {
            modules.push({
                member: 'CheckBoxSelection',
                args: [this]
            });
        }
        // ISSUE #3 FIX: Only load VirtualScroll module when both enableVirtualization AND height are set
        // This prevents the VirtualScroll module from interfering with normal ListBox workflow
        // when height is not specified. Without height, virtualization cannot work properly.
        if (this.enableVirtualization && this.height) {
            modules.push({
                member: 'VirtualScroll',
                args: [this]
            });
        }
        return modules;
    }

    /**
     * This method is used to enable or disable the items in the ListBox based on the items and enable argument.
     *
     * @param {string[]} items - Text items that needs to be enabled/disabled.
     * @param {boolean} enable - Set `true`/`false` to enable/disable the list items.
     * @param {boolean} isValue - Set `true` if `items` parameter is a array of unique values.
     * @returns {void}
     */
    public enableItems(items: string[], enable: boolean = true, isValue?: boolean): void {
        let li: HTMLElement;
        if (this.isVirtualActive()) {
            items.forEach((item: string) => {
                const v: string | number | boolean = isValue ? item : this.getVirtualValueByText(item);
                if (v !== undefined) { this.disabledValues[String(v)] = !enable; }
            });
            this.virtualCache = null;
        }
        items.forEach((item: string) => {
            const text: string = item;
            li = this.findListElement(this.list, 'li', 'data-value', isValue ? text : this.getValueByText(text));
            if (!li) { return; }
            if (enable) {
                removeClass([li], cssClass.disabled);
                li.removeAttribute('aria-disabled');
            } else {
                addClass([li], cssClass.disabled);
                li.setAttribute('aria-disabled', 'true');
            }
        });
        if (this.allowFiltering && this.filterInput && this.filterInput.value !== '' && this.toolbarSettings.items.length > 0) {
            let canDisable: boolean = false;
            this.ulElement.childNodes.forEach((li: HTMLLIElement) => { if (!li.classList.contains('e-disabled')) { canDisable = true; }});
            if (!canDisable) {
                const wrap: Element = this.list.parentElement.getElementsByClassName('e-listbox-tool')[0];
                const btn: HTMLButtonElement = wrap.querySelector('[data-value="moveAllTo"]');
                btn.disabled = true;
            }
        }
    }

    /**
     * Based on the state parameter, specified list item will be selected/deselected.
     *
     * @param {string[]} items - Array of text value of the item.
     * @param {boolean} state - Set `true`/`false` to select/un select the list items.
     * @param {boolean} isValue - Set `true` if `items` parameter is a array of unique values.
     * @returns {void}
     */
    public selectItems(items: string[], state: boolean = true, isValue?: boolean): void {
        if (this.isVirtualActive()) {
            this.selectItemsVirtual(items, state, isValue);
            return;
        }
        if (state && !this.selectionSettings.showCheckbox && this.selectionSettings.mode === 'Single') {
            this.getSelectedItems().forEach((li: Element) => {
                li.classList.remove('e-active');
                li.removeAttribute('aria-selected');
                removeClass([li], cssClass.selected);
            });
        }
        this.setSelection(items, state, !isValue);
        this.updateSelectedOptions();
        const selElems: Element[] = [];
        for (let i: number = 0; i < items.length; i++) {
            const liColl: NodeListOf<Element> = this.list.querySelectorAll('[aria-selected="true"]');
            for (let j: number = 0; j < liColl.length; j++) {
                if (items[i as number] === this.getFormattedValue(liColl[j as number].getAttribute('data-value')) as string) {
                    selElems.push(liColl[j as number]);
                }
            }
        }
        this.triggerChange(selElems, null);
    }

    /**
     * Based on the state parameter, entire list item will be selected/deselected.
     *
     * @param {boolean} state - Set `true`/`false` to select/un select the entire list items.
     * @returns {void}
     */
    public selectAll(state: boolean = true): void {
        this.selectAllItems(state);
    }

    /**
     * Adds a new item to the list. By default, new item appends to the list as the last item,
     * but you can insert based on the index parameter.
     *
     * @param  { Object[] } items - Specifies an array of JSON data or a JSON data.
     * @param { number } itemIndex - Specifies the index to place the newly added item in the list.
     * @returns {void}.
     */
    public addItems(items: obj[] | obj, itemIndex?: number): void {
        super.addItem(items, itemIndex);
        if (this.allowFiltering && this.filterInput.value !== '') {
            this.filteringAction(this.jsonData, new Query(), this.fields);
        }
    }
    /**
     * Removes a item from the list. By default, removed the last item in the list,
     * but you can remove based on the index parameter.
     *
     * @param  { Object[] } items - Specifies an array of JSON data or a JSON data.
     * @param { number } itemIndex - Specifies the index to remove the item from the list.
     * @returns {void}.
     */
    public removeItems(items?: obj[] | obj, itemIndex?: number): void {
        this.removeItem(items, itemIndex);
    }
    /**
     * Removes a item from the list. By default, removed the last item in the list,
     * but you can remove based on the index parameter.
     *
     * @param  { Object[] } items - Specifies an array of JSON data or a JSON data.
     * @param { number } itemIndex - Specifies the index to remove the item from the list.
     * @returns {void}.
     */
    public removeItem(
        items?: { [key: string]: Object }[] | { [key: string]: Object } | string | boolean | number | string[] | boolean[] | number[],
        itemIndex?: number): void {
        const liCollections: HTMLElement[] = [];
        const liElement: HTMLElement[] | NodeListOf<HTMLLIElement> = this.list.querySelectorAll('.' + dropDownBaseClasses.li);
        if (items) {
            items = (items instanceof Array ? items : [items]) as { [key: string]: Object }[] | string[] | boolean[] | number[];
            const fields: FieldSettingsModel = this.fields; let dataValue: string; const objValue: { [key: string]: number } = {};
            const dupData: {[key: string]: Object }[] = [];
            extend(dupData, [], this.jsonData as { [key: string]: Object }[]);
            const removeIdxes: number [] = []; const removeLiIdxes: number [] = [];
            for (let i: number = 0; i < dupData.length; i++) {
                const value: any = (dupData[i as number] instanceof Object) ? dupData[i as number][fields.value] :
                    dupData[i as number].toString();
                objValue[value as any] = i;
            }
            for (let j: number = 0; j < items.length; j++) {
                dataValue = (items[j as number] instanceof Object) ? (items[j as number] as any)[fields.value] :
                    items[j as number].toString();
                if (Object.prototype.hasOwnProperty.call(objValue, dataValue)) {
                    const idx: number = objValue[dataValue as string];
                    liCollections.push(liElement[idx as number]);
                    removeIdxes.push(idx);
                    removeLiIdxes.push(idx);
                }
            }
            const validRemoveIdxes: number[] = removeIdxes.sort((a: number, b: number) => b - a);
            validRemoveIdxes.forEach((idx: number) => {
                this.listData.splice(idx, 1);
                this.jsonData.splice(idx, 1);
            });
            for (let k: number = removeLiIdxes.length - 1; k >= 0; k--) {
                this.updateLiCollection(removeLiIdxes[k as number]);
            }
        } else {
            itemIndex = itemIndex ? itemIndex : 0;
            liCollections.push(liElement[itemIndex as number]);
            (this.listData as { [key: string]: Object }[]).splice(itemIndex, 1);
            (this.jsonData as { [key: string]: Object }[]).splice(itemIndex, 1);
            this.updateLiCollection(itemIndex);
        }
        for (let i: number = 0; i < liCollections.length; i++) {
            this.ulElement.removeChild(liCollections[i as number]);
        }
        if (this.listData.length === 0) {
            this.l10nUpdate();
        }
        if (this.listData.length !== this.sortedData.length) { this.sortedData = this.listData; }
        this.value = [];
        this.updateToolBarState();
    }
    /**
     * Gets the array of data Object that matches the given array of values.
     *
     * @param  { string[] | number[] | boolean[] } value - Specifies the array value of the list item.
     * @returns {object[]}.
     */
    public getDataByValues(value: string[] | number[] | boolean[] ): { [key: string]: Object }[] {
        const data: string | number | boolean | { [key: string]: Object }[] = [];
        for (let i: number = 0; i < value.length; i++) {
            data.push(this.getDataByValue(value[i as number]) as { [key: string]: Object });
        }
        return data;
    }
    /**
     * Moves the given value(s) / selected value(s) upwards.
     *
     * @param  { string[] | number[] | boolean[] } value - Specifies the value(s).
     * @returns {void}
     */
    public moveUp(value?: string[] | number[] | boolean[]): void {
        const elem: Element[] = (value) ? this.getElemByValue(value) : this.getSelectedItems();
        this.moveUpDown(true, false, elem);
    }
    /**
     * Moves the given value(s) / selected value(s) downwards.
     *
     * @param  { string[] | number[] | boolean[] } value - Specifies the value(s).
     * @returns {void}
     */
    public moveDown(value?: string[] | number[] | boolean[]): void {
        const elem: Element[] = (value) ? this.getElemByValue(value) : this.getSelectedItems();
        this.moveUpDown(false, false, elem);
    }
    /**
     * Moves the given value(s) / selected value(s) in Top of the list.
     *
     * @param  { string[] | number[] | boolean[] } value - Specifies the value(s).
     * @returns {void}
     */
    public moveTop(value?: string[] | number[] | boolean[]): void {
        const elem: Element[] = (value) ? this.getElemByValue(value) : this.getSelectedItems();
        this.moveUpDown(null, false, elem, true);
    }
    /**
     * Moves the given value(s) / selected value(s) in bottom of the list.
     *
     * @param  { string[] | number[] | boolean[] } value - Specifies the value(s).
     * @returns {void}
     */
    public moveBottom(value?: string[] | number[] | boolean[]): void {
        const elem: Element[] = (value) ? this.getElemByValue(value) : this.getSelectedItems();
        this.moveUpDown(true, false, elem, false, true);
    }
    /**
     * Moves the given value(s) / selected value(s) to the given / default scoped ListBox.
     *
     * @param  { string[] | number[] | boolean[] } value - Specifies the value or array value of the list item.
     * @param {number} index - Specifies the index.
     * @param {string} targetId - Specifies the target id.
     * @returns {void}
     */
    public moveTo(value?: string[] | number[] | boolean[], index?: number, targetId?: string): void {
        const elem: Element[] = (value) ? this.getElemByValue(value) : this.getSelectedItems();
        const tlistbox: ListBox = (targetId) ? getComponent(targetId, ListBox) : this.getScopedListBox();
        if (tlistbox) {
            this.moveData(this, tlistbox, false, elem, index);
        }
    }
    /**
     * Moves all the values from one ListBox to the scoped ListBox.
     *
     * @param  { string } targetId - Specifies the scoped ListBox ID.
     * @param  { string } index - Specifies the index to where the items moved.
     * @returns {void}
     */
    public moveAllTo(targetId?: string, index?: number): void {
        this.toolbarAction = 'moveAllTo';
        if (this.listData.length > 0) {
            const tlistbox: ListBox = (targetId) ? getComponent(targetId, ListBox) : this.getScopedListBox();
            if (tlistbox) {
                this.moveAllData(this, tlistbox, false, index);
            }
        }
    }
    /* eslint-disable */
    /**
     * Gets the updated dataSource in ListBox.
     *
     * @returns {{ [key: string]: Object }[] | string[] | boolean[] | number[]} - Updated DataSource.
     */
    /* eslint-enable */
    public getDataList(): { [key: string]: Object }[] | string[] | boolean[] | number[] {
        return this.jsonData;
    }
    /* eslint-disable */
    /**
     * Returns the sorted Data in ListBox.
     *
     * @returns {{ [key: string]: Object }[] | string[] | boolean[] | number[]} - Sorted data
     */
    /* eslint-enable */
    public getSortedList(): { [key: string]: Object }[] | string[] | boolean[] | number[] {
        let sortData: dataType[]; let tempData: { [key: string]: Object }[] | string[] | boolean[] | number[];
        sortData = tempData = this.sortedData;
        if (this.fields.groupBy) {
            sortData = [];
            for (let i: number = 0; i < tempData.length; i++) {
                if ((tempData[i as number] as { [key: string]: Object }).isHeader) {
                    continue;
                }
                sortData.push(tempData[i as number]);
            }
        }
        return sortData as { [key: string]: Object }[] | string[] | boolean[] | number[];
    }
    private getElemByValue(value: string[] | number[] | boolean[]): Element[] {
        const elem: Element[] = [];
        for (let i: number = 0; i < value.length; i++) {
            elem.push(this.ulElement.querySelector('[data-value ="' + value[i as number] + '"]'));
        }
        return elem;
    }
    private updateLiCollection(index: number): void {
        const tempLi: HTMLElement[] = [].slice.call(this.liCollections);
        tempLi.splice(index, 1);
        this.liCollections = tempLi;
    }
    private selectAllItems(state: boolean, event?: MouseEvent): void {
        if (this.isVirtualActive()) {
            this.selectAllVirtualItems(state, event);
            return;
        }
        [].slice.call(this.getItems()).forEach((li: Element) => {
            if (!li.classList.contains(cssClass.disabled)) {
                if (this.selectionSettings.showCheckbox) {
                    const ele: Element = li.getElementsByClassName('e-check')[0];
                    if ((!ele && state) || (ele && !state)) {
                        this.notify('updatelist', { li: li, module: 'listbox' });
                        if (this.maximumSelectionLength >= this.list.querySelectorAll('.e-list-item span.e-check').length) {
                            this.checkMaxSelection();
                        }
                    }
                } else {
                    if (state) {
                        li.classList.add(cssClass.selected);
                    } else {
                        li.classList.remove(cssClass.selected);
                    }
                }
            }
        });
        this.updateSelectedOptions();
        if (this.allowFiltering && this.selectionSettings.showCheckbox) {
            const liEle: HTMLCollectionOf<HTMLLIElement> = this.list.getElementsByTagName('li') as HTMLCollectionOf<HTMLLIElement>;
            let index: number = 0;
            if (state) {
                for (index = 0; index < liEle.length; index++) {
                    const dataValue1: string = this.getFormattedValue(liEle[index as number].getAttribute('data-value')) as string;
                    if (!(this.value as string[]).some((e: string) => e === dataValue1)) {
                        (this.value as string[]).push(this.getFormattedValue(liEle[index as number].getAttribute('data-value')) as string);
                    }
                }
            } else {
                for (index = 0; index < liEle.length; index++) {
                    const dataValue2: string = this.getFormattedValue(liEle[index as number].getAttribute('data-value')) as string;
                    this.value = (this.value as string[]).filter((e: string) => e !== dataValue2);
                }
            }
            if (document.querySelectorAll('ul').length < 2) {
                this.updateMainList();
            }
        }
        this.triggerChange(this.getSelectedItems(), event);
    }

    private updateMainList(): void {
        const mainList: NodeListOf<Element> = this.mainList.querySelectorAll('.e-list-item');
        const ulList: NodeListOf<Element> = this.ulElement.querySelectorAll('.e-list-item');
        const mainCount: number = mainList.length; const ulEleCount: number = ulList.length;
        if (this.selectionSettings.showCheckbox || (document.querySelectorAll('ul').length > 1 || mainCount !== ulEleCount)) {
            let listindex: number = 0;
            let valueindex: number = 0;
            let count: number = 0;
            for (listindex; listindex < mainCount; ) {
                if (this.value) {
                    for (valueindex; valueindex < this.value.length; valueindex++) {
                        if (mainList[listindex as number].getAttribute('data-value') === this.value[valueindex as number]) {
                            count++;
                        }
                    }
                }
                if (!count && this.selectionSettings.showCheckbox) {
                    mainList[listindex as number].getElementsByClassName('e-frame')[0].classList.remove('e-check');
                }
                if (document.querySelectorAll('ul').length > 1 && count && mainCount !== ulEleCount) {
                    this.mainList.removeChild(this.mainList.getElementsByTagName('li')[listindex as number]);
                    listindex = 0;
                } else {
                    listindex++;
                }
                count = 0;
                valueindex = 0;
            }
        }
    }

    private wireEvents(): void {
        const form: Element = closest(this.element, 'form');
        const wrapper: Element = this.element.tagName === 'EJS-LISTBOX' ? this.element : this.list;
        EventHandler.add(this.list, 'click', this.clickHandler, this);
        EventHandler.add(wrapper, 'keydown', this.keyDownHandler, this);
        EventHandler.add(wrapper, 'focusout', this.focusOutHandler, this);
        this.wireToolbarEvent();
        if (this.selectionSettings.showCheckbox) {
            EventHandler.remove(document, 'mousedown', this.checkBoxSelectionModule.onDocumentClick);
        }
        if (this.fields.groupBy || this.element.querySelector('select>optgroup')) {
            EventHandler.remove(this.list, 'scroll', this.setFloatingHeader);
        }
        if (form) {
            EventHandler.add(form, 'reset', this.formResetHandler, this);
        }
        this.boundResizeHandler = this.resizeHandler.bind(this);
        window.addEventListener('resize', this.boundResizeHandler);
    }

    private wireToolbarEvent(): void {
        if (this.toolbarSettings.items.length) {
            EventHandler.add(this.getToolElem(), 'click', this.toolbarClickHandler, this);
        }
    }

    private unwireEvents(): void {
        const form: Element = closest(this.element, 'form');
        const wrapper: Element = this.element.tagName === 'EJS-LISTBOX' ? this.element : this.list;
        EventHandler.remove(this.list, 'click', this.clickHandler);
        EventHandler.remove(wrapper, 'keydown', this.keyDownHandler);
        EventHandler.remove(wrapper, 'focusout', this.focusOutHandler);
        if (this.allowFiltering && this.filterInput) {
            EventHandler.remove(this.filterInput, 'input', this.onInput);
            EventHandler.remove(this.filterInput, 'keyup', this.KeyUp);
            EventHandler.remove(this.filterInput, 'keydown', this.onKeyDown);
        }
        if (this.allowFiltering && this.clearFilterIconElem) {
            EventHandler.remove(this.clearFilterIconElem, 'click', this.clearText);
        }
        if (this.toolbarSettings.items.length) {
            EventHandler.remove(this.getToolElem(), 'click', this.toolbarClickHandler);
        }
        if (form) {
            EventHandler.remove(form, 'reset', this.formResetHandler);
        }
        if (this.boundResizeHandler) {
            window.removeEventListener('resize', this.boundResizeHandler);
            this.boundResizeHandler = null;
        }
    }

    private clickHandler(e: MouseEvent): void {
        const li: Element = closest(e.target as Element, '.' + 'e-list-item');
        if (isNullOrUndefined(li)) {
            return;
        }
        this.selectHandler(e);
    }

    private checkSelectAll(): void {
        if (this.isVirtualActive()) {
            const eligible: (string | number | boolean)[] = this.getEligibleValues();
            let checked: number = 0;
            for (let i: number = 0; i < eligible.length; i++) {
                if (this.valueIndex(this.value as (string | number | boolean)[], eligible[i as number]) > -1) { checked++; }
            }
            this.selectedListItemCount = checked;
            if (this.showSelectAll && eligible.length) {
                this.notify('checkSelectAll', { module: 'CheckBoxSelection',
                    value: (eligible.length === checked) ? 'check' : (checked === 0) ? 'uncheck' : 'indeterminate'});
            }
            return;
        }
        let searchCount: number = 0;
        const liItems: NodeListOf<Element> = this.list.querySelectorAll('li.' + dropDownBaseClasses.li);
        for (let i: number = 0; i < liItems.length; i++) {
            if (!liItems[i as number].classList.contains('e-disabled')) {
                searchCount++;
            }
        }
        const len: number = this.getSelectedItems().length;
        this.selectedListItemCount = len ;
        if (this.showSelectAll && searchCount) {
            this.notify('checkSelectAll', { module: 'CheckBoxSelection',
                value: (searchCount === len) ? 'check' : (len === 0) ? 'uncheck' : 'indeterminate'});
        }
    }

    protected getQuery(query: Query): Query {
        let filterQuery: Query = query ? query.clone() : this.query ? this.query.clone() : new Query();
        if (this.allowFiltering) {
            const filterType: string = this.inputString === '' ? 'contains' : this.filterType;
            let dataType: string = <string>this.typeOfData(this.dataSource as { [key: string]: Object; }[]).typeof;
            if (dataType === null) {
                dataType = <string>this.typeOfData(this.jsonData as { [key: string]: Object; }[]).typeof;
            }
            if (!(this.dataSource instanceof DataManager) && dataType === 'string' || dataType === 'number') {
                filterQuery.where('', filterType, this.inputString, this.ignoreCase, this.ignoreAccent);
            } else {
                const fields: string = (this.fields.text) ? this.fields.text : '';
                filterQuery.where(fields, filterType, this.inputString, this.ignoreCase, this.ignoreAccent);
            }
        } else {
            filterQuery = query ? query : this.query ? this.query : new Query();
        }
        if (this.isVirtualizationEnabled && this.height) {
            // Work on a clone so the user's query is never mutated, and replace any skip/take added by the engine.
            filterQuery = filterQuery.clone();
            filterQuery.queries = filterQuery.queries.filter((q: { fn: string }) => q.fn !== 'onSkip' && q.fn !== 'onTake');
            filterQuery.skip(this.virtualItemStartIndex || 0).take(this.getTakeValue());
            // requiresCount keeps the total record count (not limited by take) for the scroll track height.
            filterQuery.requiresCount();
        }
        return filterQuery;
    }

    private setFiltering(): InputObject | void {
        if (this.initLoad || isNullOrUndefined(this.filterParent)) {
            this.filterParent = this.createElement('span', {
                className: listBoxClasses.filterParent
            });
            this.filterInput = <HTMLInputElement>this.createElement('input', {
                attrs: { type: 'text' },
                className: listBoxClasses.filterInput
            });
            this.element.parentNode.insertBefore(this.filterInput, this.element);
            this.filterInputObj = Input.createInput(
                {
                    element: this.filterInput,
                    buttons: [listBoxClasses.filterBarClearIcon],
                    properties: { placeholder: this.filterBarPlaceholder }
                },
                this.createElement
            );
            this.filterInputContainer = this.filterInputObj.container;
            append([this.filterInputObj.container], this.filterParent);
            // Remove the temporary insertion to prevent duplicate references
            if (this.filterInput.parentElement === this.element.parentNode) {
                detach(this.filterInput);
            }
            prepend([this.filterParent], this.list);
            attributes(this.filterInput, {
                'aria-disabled': 'false',
                'aria-label': 'search list item',
                'autocomplete': 'off',
                'autocorrect': 'off',
                'autocapitalize': 'off',
                'spellcheck': 'false',
                'role': 'textbox'
            });
            if (this.height.toString().indexOf('%') < 0) {
                addClass([this.list], 'e-filter-list');
            } else if (this.height.toString().indexOf('%') > 0) {
                this.ulElement.style.height = (this.ulElement.offsetHeight - this.filterParent.offsetHeight) + 'px';
            }
            this.inputString = this.filterInput.value;
            this.filterWireEvents();
            return this.filterInputObj;
        }
    }

    private filterWireEvents(filterElem?: Element): void {
        if (filterElem) {
            this.filterInput = filterElem.querySelector('.e-input-filter');
        }
        this.clearFilterIconElem = this.filterInput.parentElement.querySelector('.' + listBoxClasses.clearIcon);
        if (this.clearFilterIconElem) {
            EventHandler.add(this.clearFilterIconElem, 'click', this.clearText, this);
            if (!filterElem) {
                (this.clearFilterIconElem as HTMLElement).style.visibility = 'hidden';
            }
        }
        EventHandler.add(this.filterInput, 'input', this.onInput, this);
        EventHandler.add(this.filterInput, 'keyup', this.KeyUp, this);
        EventHandler.add(this.filterInput, 'keydown', this.onKeyDown, this);
    }

    private selectHandler(e: MouseEvent | { target: EventTarget, ctrlKey?: boolean, shiftKey?: boolean,
        metaKey?: boolean}, isKey?: boolean): void {
        let isSelect: boolean = true;
        let currSelIdx: number;
        const li: Element = closest(e.target as Element, '.' + 'e-list-item');
        let selectedLi: Element[] = [li];
        if (this.isVirtualActive() && li) {
            if (!li.classList.contains('e-virtual-list') && !li.classList.contains(cssClass.disabled)) {
                this.virtualSelect(this.getFormattedValue(li.getAttribute('data-value')), e, !!isKey, li, e as MouseEvent);
            }
            return;
        }
        if (li && li.parentElement) {
            currSelIdx = [].slice.call(li.parentElement.children).indexOf(li);
            if (!this.selectionSettings.showCheckbox) {
                if ((e.ctrlKey || e.metaKey || Browser.isDevice) && this.isSelected(li)) {
                    li.classList.remove(cssClass.selected);
                    li.removeAttribute('aria-selected');
                    isSelect = false;
                } else if (!(this.selectionSettings.mode === 'Multiple' && (e.ctrlKey || e.metaKey || Browser.isDevice))) {
                    this.getSelectedItems().forEach((ele: Element) => {
                        ele.removeAttribute('aria-selected');
                    });
                    removeClass(this.getSelectedItems(), cssClass.selected);
                }
            } else {
                isSelect = !li.getElementsByClassName('e-frame')[0].classList.contains('e-check');
            }
            if (e.shiftKey && !this.selectionSettings.showCheckbox && this.selectionSettings.mode !== 'Single') {
                selectedLi = [].slice.call(li.parentElement.children)
                    .slice(Math.min(currSelIdx, this.prevSelIdx), Math.max(currSelIdx, this.prevSelIdx) + 1)
                    .filter((ele: Element) => { return ele.classList.contains('e-list-item'); });
            } else {
                this.prevSelIdx = [].slice.call(li.parentElement.children).indexOf(li);
            }
            if (isSelect) {
                if (!this.selectionSettings.showCheckbox) {
                    addClass(selectedLi, cssClass.selected);
                }
                selectedLi.forEach((ele: Element) => {
                    ele.setAttribute('aria-selected', 'true');
                });
                this.list.setAttribute('aria-activedescendant', li.id);
            } else {
                selectedLi.forEach((ele: Element) => {
                    ele.setAttribute('aria-selected', 'false');
                });
            }
            if (!isKey && (this.maximumSelectionLength > (this.value && this.value.length) || !isSelect) &&
                (this.maximumSelectionLength >= (this.value && this.value.length) || !isSelect) &&
                !(this.maximumSelectionLength < (this.value && this.value.length))) {
                this.notify('updatelist', { li: li, e: e, module: 'listbox' });
            }
            if (this.allowFiltering && !isKey) {
                const liDataValue: string = this.getFormattedValue(li.getAttribute('data-value')) as string;
                if (!isSelect) {
                    this.value = (this.value as string[]).filter((value1: string) =>
                        value1 !== liDataValue);
                } else {
                    const values: string[] = [];
                    extend(values, this.value); values.push(liDataValue);
                    this.value = values;
                }
                if (document.querySelectorAll('ul').length < 2) {
                    this.updateMainList();
                }
            }
            this.updateSelectedOptions();
            this.triggerChange(this.getSelectedItems(), e as MouseEvent);
            if (this.list) {
                this.checkMaxSelection();
            }
        }
    }

    private triggerChange(selectedLis: Element[], event: MouseEvent): void {
        this.trigger('change', { elements: selectedLis, items: this.getDataByElements(selectedLis), value: this.value, event: event });
    }

    private getDataByElems(elems: Element[]): Object[] {
        const data: Object[] = [];
        const len: number = elems.length;
        for (let i: number = 0; i < len; i++) {
            const elem: Element = elems[i as number];
            const value: string = elem.getAttribute('data-value');
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const formattedValue: any = this.getFormattedValue(value as any);
            data.push(this.getDataByValue(formattedValue));
        }
        return data;
    }
    private getDataByElements(elems: Element[]): Object[] {
        const data: Object[] = []; let value: string | number | boolean; let sIdx: number = 0;
        if (!isNullOrUndefined(this.listData)) {
            const type: string = this.typeOfData(this.listData).typeof as string;
            if (type === 'string' || type === 'number' || type === 'boolean') {
                for (const item of this.listData) {
                    for (let i: number = sIdx, len: number = elems.length; i < len; i++) {
                        value = this.getFormattedValue((elems[i as number] as Element).getAttribute('data-value'));
                        if (!isNullOrUndefined(item) && item === value as Object) {
                            sIdx = i; data.push(item); break;
                        }
                    }
                    if (elems.length === data.length) {
                        break;
                    }
                }
            } else {
                for (const item of this.listData) {
                    for (let i: number = sIdx, len: number = elems.length; i < len; i++) {
                        value = this.getFormattedValue((elems[i as number] as Element).getAttribute('data-value'));
                        if (!isNullOrUndefined(item) && getValue((this.fields.value ? this.fields.value : 'value'), item) === value) {
                            sIdx = i; data.push(item); break;
                        }
                    }
                    if (elems.length === data.length) {
                        break;
                    }
                }
            }
            return data;
        }
        return null;
    }
    private checkMaxSelection(): InputObject | void {
        const limit: number = this.isVirtualActive() ? (this.value ? this.value.length : 0) :
            this.list.querySelectorAll('.e-list-item span.e-check').length;
        if (this.selectionSettings.showCheckbox) {
            let index: number = 0;
            const liCollElem: HTMLCollectionOf<HTMLLIElement> = this.list.getElementsByClassName('e-list-item') as HTMLCollectionOf<HTMLLIElement>;
            for (index; index < liCollElem.length; index++) {
                if (!liCollElem[index as number].querySelector('.e-frame.e-check')) {
                    if (limit === this.maximumSelectionLength) {
                        liCollElem[index as number].classList.add('e-disable');
                    } else if (liCollElem[index as number].classList.contains('e-disable')) {
                        liCollElem[index as number].classList.remove('e-disable');
                    }
                }
            }
        }
    }

    private toolbarClickHandler(e: MouseEvent): void {
        const btn: Element = closest(e.target as Element, 'button');
        if (btn) {
            this.toolbarAction = btn.getAttribute('data-value');
            if ((btn as HTMLButtonElement).disabled) {
                return;
            }
            switch (this.toolbarAction) {
            case 'moveUp':
                this.moveUpDown(true);
                break;
            case 'moveDown':
                this.moveUpDown();
                break;
            case 'moveTo':
                this.moveItemTo();
                break;
            case 'moveFrom':
                this.moveItemFrom();
                break;
            case 'moveAllTo':
                this.moveAllItemTo();
                break;
            case 'moveAllFrom':
                this.moveAllItemFrom();
                break;
            default:
                this.trigger('actionBegin', { cancel: false, items: this.getDataByElems(this.getSelectedItems()),
                    eventName: this.toolbarAction });
                break;
            }
        }
    }

    private moveUpDown(isUp?: boolean, isKey?: boolean, value?: Element[], isTop?: boolean, isBottom?: boolean): void {
        if (this.isVirtualActive() && this.canVirtualMove()) {
            this.virtualMoveUpDown(isUp, isKey, value, isTop, isBottom);
            return;
        }
        let elems: Element[] = this.getSelectedItems();
        if (value) {
            elems = value;
        }
        if (((isUp && this.isSelected(this.ulElement.firstElementChild))
            || (!isUp && this.isSelected(this.ulElement.lastElementChild))) && !value ) {
            return;
        }
        const tempItems: Object[] = this.getDataByElems(elems);
        const localDataArgs: { [key: string]: Object } = { cancel: false, items: tempItems, eventName: this.toolbarAction };
        this.trigger('actionBegin', localDataArgs);
        if (localDataArgs.cancel) {
            return;
        }
        (isUp ? elems : elems.reverse()).forEach((ele: Element) => {
            const jsonToIdx: number = Array.prototype.indexOf.call(this.ulElement.querySelectorAll('.e-list-item'), ele);
            const idx: number = Array.prototype.indexOf.call(this.ulElement.children, ele);
            if (isTop) {
                moveTo(this.ulElement, this.ulElement, [idx], 0);
                this.changeData(idx, 0 , jsonToIdx, ele);
            }
            else if (isBottom) {
                moveTo(this.ulElement, this.ulElement, [idx], this.ulElement.querySelectorAll('.e-list-item').length);
                this.changeData(idx, this.ulElement.querySelectorAll('.e-list-item').length, jsonToIdx, ele);
            }
            else {
                moveTo(this.ulElement, this.ulElement, [idx], isUp ? idx - 1 : idx + 2);
                this.changeData(idx, isUp ? idx - 1 : idx + 1, isUp ? jsonToIdx - 1 : jsonToIdx + 1, ele);
            }
        });
        this.trigger('actionComplete', { items: tempItems, eventName: this.toolbarAction });
        (elems[0] as HTMLElement).focus();
        if (!isKey && this.toolbarSettings.items.length) {
            (this.getToolElem().querySelector('[data-value=' + (isUp ? 'moveUp' : 'moveDown') + ']') as HTMLElement).focus();
        }
        this.updateToolBarState();
    }

    private moveItemTo(): void {
        this.moveData(this, this.getScopedListBox());
    }

    private moveItemFrom(): void {
        this.moveData(this.getScopedListBox(), this);
    }

    /**
     * Called internally if any of the property value changed.
     *
     * @param {ListBox} fListBox - Specifies the from listbox.
     * @param {ListBox} tListBox - Specifies the to listbox.
     * @param {boolean} isKey - Specifies the key.
     * @param {Element[]} value - Specifies the value.
     * @param {number} index - Specifies the index.
     * @returns {void}
     * @private
     */
    private moveData(fListBox: ListBox, tListBox: ListBox, isKey?: boolean, value?: Element[], index?: number): void {
        if ((fListBox.isVirtualActive() || tListBox.isVirtualActive()) && fListBox.canVirtualMove() && tListBox.canVirtualMove()) {
            this.virtualMoveData(fListBox, tListBox, isKey, value, index);
            return;
        }
        const idx: number[] = []; const dataIdx: number[] = []; const jsonIdx: number[] = []; const sortIdx: number[] = [];
        const listData: dataType[] = [].slice.call(fListBox.listData); const tListData: dataType[] = [].slice.call(tListBox.listData);
        const sortData: dataType[] = [].slice.call(fListBox.sortedData); let tSortData: dataType[] = [].slice.call(tListBox.sortedData);
        const fliCollections: HTMLElement[] = [].slice.call(fListBox.liCollections); const dataLiIdx: number[] = [];
        const tliCollections: HTMLElement[] = [].slice.call(tListBox.liCollections);
        const tempItems: dataType[] = [];
        const data: dataType[] = []; let elems: Element[] = fListBox.getSelectedItems();
        if (value) {
            elems = value;
        }
        const isRefresh: boolean | string | Function = tListBox.sortOrder !== 'None' || (tListBox.selectionSettings.showCheckbox !==
            fListBox.selectionSettings.showCheckbox) || tListBox.fields.groupBy || tListBox.itemTemplate || fListBox.itemTemplate;
        fListBox.value = [];
        if (elems.length) {
            this.removeSelected(fListBox, elems);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const ulChildren: any = Array.prototype.slice.call(fListBox.ulElement.children);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const listItems: any = Array.prototype.slice.call(fListBox.ulElement.querySelectorAll('.e-list-item'));
            const lData: dataType[] = fListBox.listData;
            const sData: dataType[] = fListBox.sortedData;
            const jData: dataType[] = fListBox.jsonData;
            let eData: object;
            const listDataMap: { [key: string]: object } = {};
            if (elems.length > 199) {
                for (const item of fListBox.listData) {
                    if (!isNullOrUndefined(item)) {
                        const key: string | number | boolean = fListBox.getFormattedValue(getValue((fListBox.fields.value ? fListBox.fields.value : 'value'), item));
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        listDataMap[key as any] = item as object;
                    }
                }
            }
            elems.forEach((ele: Element) => {
                if (elems.length < 200) {
                    eData = fListBox.getDataByElems([ele])[0];
                } else {
                    const value: string = ele.getAttribute('data-value');
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const formattedValue: any = fListBox.getFormattedValue(value as any);
                    eData = listDataMap[formattedValue as any];
                }
                idx.push(ulChildren.indexOf(ele));
                dataLiIdx.push(listItems.indexOf(ele));
                dataIdx.push(lData.indexOf(eData as dataType));
                sortIdx.push(sData.indexOf(eData as dataType));
                jsonIdx.push(jData.indexOf(eData as dataType));
            });
            if (this.sortOrder !== 'None') {
                sortIdx.forEach((i: number) => {
                    tempItems.push(fListBox.sortedData[i as number]);
                });
            } else {
                jsonIdx.forEach((i: number) => {
                    tempItems.push(fListBox.jsonData[i as number]);
                });
            }
            const localDataArgs: { [key: string]: Object } = { cancel: false, items: tempItems, eventName: this.toolbarAction };
            fListBox.trigger('actionBegin', localDataArgs);
            if (localDataArgs.cancel) {
                return;
            }
            const rLiCollection: HTMLElement[] = [];
            dataLiIdx.sort((n1: number, n2: number) => n1 - n2).reverse().forEach((i: number) => {
                rLiCollection.push(fliCollections.splice(i, 1)[0]);
            });
            fListBox.liCollections = fliCollections;
            if (index) {
                const toColl: HTMLElement[] = tliCollections.splice(0, index);
                tListBox.liCollections = toColl.concat(rLiCollection.reverse()).concat(tliCollections);
            } else {
                tListBox.liCollections = tliCollections.concat(rLiCollection.reverse());
            }
            if (tListBox.listData.length === 0) {
                const noRecElem: Element = tListBox.ulElement.childNodes[0] as Element;
                if (noRecElem) {
                    tListBox.ulElement.removeChild(noRecElem);
                }
            }
            dataIdx.sort((n1: number, n2: number) => n2 - n1).forEach((i: number) => {
                // eslint-disable-next-line @typescript-eslint/no-unused-expressions
                listData.splice(i, 1)[0];
            });
            sortIdx.sort((n1: number, n2: number) => n2 - n1).forEach((i: number) => {
                // eslint-disable-next-line @typescript-eslint/no-unused-expressions
                sortData.splice(i, 1)[0];
            });
            jsonIdx.slice().reverse().forEach((i: number) => {
                data.push(fListBox.jsonData.splice(i, 1)[0]);
            });
            if (isRefresh) {
                if (fListBox.fields.groupBy) {
                    const sourceElem: HTMLElement = fListBox.renderItems(listData as obj[], fListBox.fields);
                    fListBox.updateListItems(sourceElem, fListBox.ulElement);
                } else {
                    elems.forEach((ele: Element) => { detach(ele); });
                }
            } else {
                moveTo(fListBox.ulElement, tListBox.ulElement, idx, index);
                fListBox.trigger('actionComplete', { items: tempItems, eventName: this.toolbarAction });
            }
            if (tListBox.mainList.childElementCount !== tListBox.jsonData.length) {
                tListBox.mainList = tListBox.ulElement;
            }
            const tJsonData: dataType[] = [].slice.call(tListBox.jsonData);
            tSortData = [].slice.call(tListBox.sortedData);
            this.selectNextList(elems, dataLiIdx, dataIdx, fListBox);
            if (isKey) { this.list.focus(); }
            (fListBox.listData as dataType[]) = listData;
            (fListBox.sortedData as dataType[]) = sortData;
            index = (index) ? index : tListData.length;
            for (let i: number = tempItems.length - 1; i >= 0; i--) {
                tListData.splice(index, 0, tempItems[i as number]);
                tJsonData.splice(index, 0, tempItems[i as number]);
                tSortData.splice(index, 0, tempItems[i as number]);
            }
            (tListBox.listData as dataType[]) = tListData;
            tListBox.jsonData = tJsonData as {[key: string]: object}[];
            tListBox.sortedData = tSortData as {[key: string]: object}[];
            if (isRefresh) {
                const sourceElem: HTMLElement = tListBox.renderItems(tListData as obj[], tListBox.fields);
                tListBox.updateListItems(sourceElem, tListBox.ulElement);
                tListBox.setSelection();
                fListBox.trigger('actionComplete', { items: tempItems, eventName: this.toolbarAction });
            }
            fListBox.updateSelectedOptions();
            if (fListBox.listData.length === 0) {
                fListBox.l10nUpdate();
            }
        }
        if (fListBox.value.length === 1 && fListBox.getSelectedItems().length) {
            fListBox.value[0] = fListBox.getFormattedValue(fListBox.getSelectedItems()[0].getAttribute('data-value'));
        }
        if (fListBox.liCollections.length === fListBox.ulElement.querySelectorAll('.e-disabled').length && this.toolbarAction) {
            const wrap: Element = this.list.parentElement.getElementsByClassName('e-listbox-tool')[0];
            const toolbarAction: string = this.toolbarAction === 'moveFrom' ? 'moveAllFrom' : 'moveAllTo';
            if (wrap) {
                const btn: HTMLButtonElement = wrap.querySelector('[data-value="' + toolbarAction + '"]');
                btn.disabled = true;
            }
        }
    }

    private selectNextList(elems: Element[], dataLiIdx: number[], dataIdx: number[], inst: ListBox): void {
        const childCnt: number = inst.ulElement.querySelectorAll('.e-list-item').length;
        let ele: Element; let liIdx: number;
        let validIdx: number = -1;
        if (elems.length === 1 && childCnt && !inst.selectionSettings.showCheckbox) {
            liIdx = childCnt <= dataLiIdx[0] ? childCnt - 1 : dataLiIdx[0];
            ele = inst.ulElement.querySelectorAll('.e-list-item')[liIdx as number];
            validIdx = inst.getValidIndex(ele, liIdx, childCnt === dataIdx[0] ? 38 : 40);
            if (validIdx > -1) {
                (inst.ulElement.querySelectorAll('.e-list-item')[validIdx as number].classList.add(cssClass.selected));
            }
        }
    }

    private moveAllItemTo(): void {
        this.moveAllData(this, this.getScopedListBox());
    }

    private moveAllItemFrom(): void {
        this.moveAllData(this.getScopedListBox(), this);
    }

    private moveAllData(fListBox: ListBox, tListBox: ListBox, isKey?: boolean, index?: number): void {
        if ((fListBox.isVirtualActive() || tListBox.isVirtualActive()) && fListBox.canVirtualMove() && tListBox.canVirtualMove()) {
            this.virtualMoveAllData(fListBox, tListBox, isKey, index);
            return;
        }
        type sortedType = dataType | { isHeader: boolean };
        let listData: dataType[] = [].slice.call(tListBox.listData);
        const jsonData: {[key: string]: object}[] = [].slice.call(tListBox.jsonData);
        const isRefresh: boolean | string | Function = tListBox.sortOrder !== 'None' || (tListBox.selectionSettings.showCheckbox !==
            fListBox.selectionSettings.showCheckbox) || tListBox.fields.groupBy || tListBox.itemTemplate || fListBox.itemTemplate;
        const tempLiColl: HTMLElement[] = []; const tempData: { [key: string]: Object }[] = []; let flistboxarray: number[] = [];
        this.removeSelected(fListBox, fListBox.getSelectedItems());
        const tempItems: Object[] = [].slice.call(fListBox.listData);
        const localDataArgs: { [key: string]: Object } = { cancel: false, items: tempItems, eventName: this.toolbarAction };
        fListBox.trigger('actionBegin', localDataArgs);
        if (localDataArgs.cancel) {
            return;
        }
        if (tListBox.listData.length === 0) {
            const noRecElem: Element = tListBox.ulElement.childNodes[0] as Element;
            if (noRecElem) {
                tListBox.ulElement.removeChild(noRecElem);
            }
        }
        if (fListBox.listData.length > 0) {
            // eslint-disable-next-line prefer-spread
            flistboxarray = Array.apply(null, { length: fListBox.ulElement.childElementCount }).map(Number.call, Number);
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const childNodes: any = fListBox.ulElement.childNodes;
        const childElementCount: number = fListBox.ulElement.childElementCount;
        const newFlistboxArray: number[] = [];
        for (let i: number = 0; i < childElementCount; i++) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const childNode: any = childNodes[i as number] as HTMLElement;
            if (childNode.classList.contains('e-disabled')) {
                tempLiColl.push(childNode);
                if (this.sortOrder != null) {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    tempData.push(fListBox.sortedData[i as number] as any);
                } else {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    tempData.push(fListBox.listData[i as number] as any);
                }
            } else {
                newFlistboxArray.push(i);
            }
        }
        flistboxarray = newFlistboxArray;
        moveTo(fListBox.ulElement, tListBox.ulElement, flistboxarray, index);
        fListBox.trigger('actionComplete', { items: tempItems, eventName: this.toolbarAction });
        if (isKey) { this.list.focus(); }
        index = (index) ? index : listData.length;
        for (let i: number = 0; i < flistboxarray.length; i++) {
            if (this.sortOrder != null) {
                listData.splice(index + i, 0, fListBox.sortedData[flistboxarray[i as number]]);
            } else {
                listData.splice(index + i, 0, fListBox.listData[flistboxarray[i as number]]);
            }
        }
        for (let i: number = 0; i < flistboxarray.length; i++) {
            jsonData.splice(index + i, 0, fListBox.jsonData[flistboxarray[i as number]] as {[key: string]: object});
        }
        let fliCollections: HTMLElement[] = [];
        if (tempLiColl.length > 0) {
            fListBox.liCollections = tempLiColl;
            fliCollections = [].slice.call(fListBox.liCollections);
        } else {
            fliCollections = [].slice.call(fListBox.liCollections);
            fListBox.liCollections = [];
        }
        const tliCollections: HTMLElement[] = [].slice.call(tListBox.liCollections);
        if (index) {
            const toColl: HTMLElement[] = tliCollections.splice(0, index);
            tListBox.liCollections = toColl.concat(fliCollections).concat(tliCollections);
        } else {
            tListBox.liCollections = tliCollections.concat(fliCollections);
        }
        fListBox.value = [];
        (listData as sortedType[]) = (listData as sortedType[]).filter((data: sortedType) => (data !== undefined));
        (listData as sortedType[]) = (listData as sortedType[])
            .filter((data: sortedType) => (data as { isHeader: boolean }).isHeader !== true);
        const sortedData: dataType[] = listData.filter(function(val: dataType): dataType {
            return (tListBox.jsonData as dataType[]).indexOf(val) === -1;
        });
        for (let i: number = 0; i < sortedData.length; i++) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            tListBox.jsonData.splice(index + i, 0, sortedData[i as number] as any);
        }
        (tListBox.listData as dataType[]) = listData;
        if (fListBox.listData.length === fListBox.jsonData.length) {
            fListBox.listData = fListBox.sortedData = fListBox.jsonData = tempData;
        } else if (fListBox.allowFiltering) {
            const disabledData: { [key: string]: Object }[] = [];
            if (tempLiColl.length > 0) {
                for (let i: number = 0; i < tempLiColl.length; i++) {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    disabledData.push(fListBox.getDataByValue(tempLiColl[i as number].getAttribute('data-value')) as any);
                }
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                fListBox.listData = (fListBox as any).listData.filter((obj1: any) =>
                    !disabledData.some((obj2: any) => obj1 === obj2)) as any;
            }
            for (let i: number = 0; i < fListBox.listData.length; i++) {
                for (let j: number = 0; j < fListBox.jsonData.length; j++) {
                    if (fListBox.listData[i as number] === fListBox.jsonData[j as number]) {
                        fListBox.jsonData.splice(j, 1);
                    }
                }
            }
            if (tempLiColl.length > 0) {
                fListBox.listData = disabledData;
                fListBox.sortedData = [];
            } else {
                fListBox.listData = fListBox.sortedData = [];
            }
        }
        if (isRefresh) {
            const sourceElem: HTMLElement = tListBox.renderItems(listData as obj[], tListBox.fields);
            tListBox.updateListItems(sourceElem, tListBox.ulElement);
        } else {
            (tListBox.sortedData as dataType[]) = listData;
        }
        fListBox.updateSelectedOptions();
        if (tempLiColl.length > 0) {
            const wrap: Element = this.list.parentElement.getElementsByClassName('e-listbox-tool')[0];
            const btn: HTMLButtonElement = wrap.querySelector('[data-value="' + this.toolbarAction + '"]');
            btn.disabled = true;
        }
        if (fListBox.listData.length === 0 && tempLiColl.length === 0) {
            fListBox.l10nUpdate();
        }
    }

    private changeData(fromIdx: number, toIdx: number, jsonToIdx: number, ele: Element): void {
        const listData: obj[] = [].slice.call(this.listData);
        const jsonData: obj[] = [].slice.call(this.jsonData);
        const sortData: obj[] = [].slice.call(this.sortedData);
        const jsonIdx: number = Array.prototype.indexOf.call(this.jsonData, this.getDataByElems([ele])[0]);
        const sortIdx: number = Array.prototype.indexOf.call(this.sortedData, this.getDataByElems([ele])[0]);
        const liColl: HTMLElement[] = [].slice.call(this.liCollections);
        listData.splice(toIdx, 0, listData.splice(fromIdx, 1)[0] as obj);
        jsonData.splice(jsonToIdx, 0, jsonData.splice(jsonIdx, 1)[0] as obj);
        sortData.splice(toIdx, 0, sortData.splice(sortIdx, 1)[0] as obj);
        liColl.splice(toIdx, 0, liColl.splice(fromIdx, 1)[0] as HTMLElement);
        this.listData = listData;
        this.jsonData = jsonData;
        this.liCollections = liColl;
        this.sortedData = sortData;
    }

    private getSelectedItems(): Element[] {
        let ele: Element[] = [];
        if (this.selectionSettings.showCheckbox) {
            [].slice.call(this.ulElement.getElementsByClassName('e-check')).forEach((cbox: Element) => {
                ele.push(closest(cbox, '.' + 'e-list-item'));
            });
        } else {
            ele = [].slice.call(this.ulElement.getElementsByClassName(cssClass.selected));
        }
        return ele;
    }

    private getScopedListBox(): ListBox {
        let listObj: ListBox;
        if (this.scope) {
            [].slice.call(document.querySelectorAll(this.scope)).forEach((ele: Element) => {
                if (getComponent(ele as HTMLElement, this.getModuleName())) {
                    listObj = getComponent(ele as HTMLElement, this.getModuleName());
                }
            });
        }
        return listObj;
    }

    private getGrabbedItems(args: DragEventArgs): Element[] {
        let grabbItems : boolean = false;
        for (let i: number = 0; i < this.value.length; i++) {
            if (this.value[i as number] === this.getFormattedValue(args.target.getAttribute('data-value')) as string) {
                grabbItems = true;
                break;
            }
        }
        if (grabbItems) {
            for (let i: number = 0; i < this.value.length; i++) {
                const liColl: NodeListOf<Element> = this.list.querySelectorAll('[aria-selected="true"]');
                for (let j: number = 0; j < liColl.length; j++) {
                    if (this.value[i as number] === this.getFormattedValue(liColl[j as number].getAttribute('data-value')) as string) {
                        liColl[j as number].classList.add('e-grabbed');
                    }
                }
            }
        }
        let elems: Element[];
        if (this.isAngular) {
            elems = Array.prototype.slice.call(this.element.getElementsByClassName('e-list-parent')[0].querySelectorAll('.e-grabbed'));
        } else {
            elems = Array.prototype.slice.call(this.element.nextElementSibling.querySelectorAll('.e-grabbed'));
        }
        return elems;
    }

    private getDragArgs(args: DragEventArgs , isDragEnd?: boolean): DragEventArgs {
        let elems: Element[] = this.getGrabbedItems(args);
        if (elems.length) {
            if (isDragEnd) {
                elems.push(args.target);
            }
        } else {
            elems = [args.target];
        }
        return { elements: elems, event: args.event, items: this.getDataByElems(elems) } as DragEventArgs;
    }

    private onKeyDown(e: KeyboardEvent): void {
        this.keyDownHandler(e);
        e.stopPropagation();
    }

    private keyDownStatus: boolean = false;

    private keyDownHandler(e: KeyboardEvent): void {
        if (([32, 35, 36, 37, 38, 39, 40, 65].indexOf(e.keyCode) > -1 ||
            (this.isVirtualActive() && (e.keyCode === 33 || e.keyCode === 34))) && (!this.allowFiltering ||
            (this.allowFiltering && e.target !== this.filterInput))) {
            if (e.target && (e.target as Element).className.indexOf('e-edit-template') > -1) {
                return;
            }
            e.preventDefault();
            if (e.keyCode === 32 && this.ulElement.children.length) {
                this.selectHandler({
                    target: this.ulElement.getElementsByClassName('e-focused')[0],
                    ctrlKey: e.ctrlKey, shiftKey: e.shiftKey
                });
            } else if (e.keyCode === 65 && e.ctrlKey && this.selectionSettings.mode === 'Multiple') {
                this.selectAll();
            } else if ((e.keyCode === 38 || e.keyCode === 40) && e.ctrlKey && e.shiftKey) {
                this.moveUpDown(e.keyCode === 38 ? true : false, true);
            } else if ((this.toolbarSettings.items.length || this.tBListBox) && (e.keyCode === 39 || e.keyCode === 37) && e.ctrlKey) {
                const listObj: ListBox = this.tBListBox || this.getScopedListBox();
                if (e.keyCode === 39) {
                    if (e.shiftKey) {
                        this.moveAllData(this, listObj, true);
                    } else {
                        this.moveData(this, listObj, true);
                    }
                } else {
                    if (e.shiftKey) {
                        this.moveAllData(listObj, this, true);
                    } else {
                        this.moveData(listObj, this, true);
                    }
                }
            } else if (e.keyCode !== 37 && e.keyCode !== 39 && e.code !== 'KeyA') {
                this.upDownKeyHandler(e);
            }
        } else if (this.allowFiltering) {
            if (e.keyCode === 40 || e.keyCode === 38) {
                this.upDownKeyHandler(e);
            }
        }
    }

    private upDownKeyHandler(e: KeyboardEvent): void {
        if (this.isVirtualActive()) {
            this.virtualUpDownKeyHandler(e);
            return;
        }
        const ul: Element = this.ulElement;
        const defaultIdx: number = (e.keyCode === 40 || e.keyCode === 36) ? 0 : ul.childElementCount - 1;
        let fliIdx: number = defaultIdx;
        const fli: Element = ul.getElementsByClassName('e-focused')[0] || ul.getElementsByClassName(cssClass.selected)[0];
        if (fli) {
            if (e.keyCode !== 35 && e.keyCode !== 36) {
                fliIdx = Array.prototype.indexOf.call(ul.children, fli);
                if (e.keyCode === 40) {
                    fliIdx++;
                } else {
                    fliIdx--;
                }
                if (fliIdx < 0 || fliIdx > ul.childElementCount - 1) {
                    return;
                }
            }
            removeClass([fli], 'e-focused');
        }
        const cli: Element = ul.children[fliIdx as number];
        if (cli) {
            fliIdx = this.getValidIndex(cli, fliIdx, e.keyCode);
            if (fliIdx === -1) {
                addClass([fli], 'e-focused');
                return;
            }
            (ul.children[fliIdx as number] as HTMLElement).focus();
            ul.children[fliIdx as number].classList.add('e-focused');
            if (!e.ctrlKey || !this.selectionSettings.showCheckbox && e.shiftKey && (e.keyCode === 36 || e.keyCode === 35)) {
                this.selectHandler({ target: ul.children[fliIdx as number], ctrlKey: e.ctrlKey, shiftKey: e.shiftKey }, true);
            }
            if (this.selectionSettings.showCheckbox && e.ctrlKey && e.shiftKey && (e.keyCode === 36 || e.keyCode === 35)) {
                const selectedidx : number = Array.prototype.indexOf.call(ul.children, fli);
                const sidx : number = e.code === 'Home' ? 0 : selectedidx;
                const eidx : number = e.code === 'Home' ? selectedidx : ul.children.length - 1;
                for (let i: number = sidx; i <= eidx; i++) {
                    const item: Element = ul.children[i as number];
                    this.notify('updatelist', { li: item, e: {
                        target: this.ulElement.getElementsByClassName('e-focused')[0],
                        ctrlKey: e.ctrlKey, shiftKey: e.shiftKey
                    }, module: 'listbox' });
                }
            }
        }
    }

    private KeyUp(e: KeyboardEvent): void {
        if (this.allowFiltering && ((e.ctrlKey && e.keyCode === 65) || e.keyCode === 16)) {
            e.preventDefault(); return;
        }
        const isSpecialKey: boolean = e.keyCode >= 186 && e.keyCode <= 192;
        const isBracketKey: boolean = e.keyCode === 219 || e.keyCode === 220 || e.keyCode === 221 || e.keyCode === 222;
        const isNumericKeyPadSpecialKey: boolean = e.keyCode === 107 || e.keyCode === 109 || e.keyCode === 111;
        const isWordCharacter: Object = e.key && e.key.match(/\w/);
        const isWordAccentCharacter: Object = e.key && e.key.match(
            /[A-Za-z0-9\u00C0-\u024F ,>/:;\-+=[\]\\ '@!#$%^&*()]/
        );
        if (!isNullOrUndefined(isWordCharacter) || !isNullOrUndefined(isWordAccentCharacter)
            || isSpecialKey || isBracketKey || isNumericKeyPadSpecialKey) {
            this.isValidKey = true;
        }
        this.isBackSpace = e.keyCode === 8;
        this.isValidKey = (e.keyCode === 8) || (e.keyCode === 46) || this.isValidKey;
        if (this.isValidKey) {
            this.isValidKey = false;
            switch (e.keyCode) {
            default:
                if (this.allowFiltering) {
                    const eventArgsData: { [key: string]: Object } = {
                        preventDefaultAction: false,
                        text: this.targetElement(),
                        updateData: (
                            dataSource: {
                                [key: string]: Object
                            }[] | DataManager | string[] | number[], query?: Query, fields?: FieldSettingsModel) => {
                            if (eventArgsData.cancel) { return; }
                            this.isFiltered = true;
                            this.remoteFilterAction = true;
                            this.preventDefActionFilter = eventArgsData.preventDefaultAction as boolean;
                            this.dataUpdater(dataSource, query, fields);
                            this.preventDefActionFilter = false;
                        },
                        baseEventArgs: e,
                        cancel: false
                    };
                    this.trigger('filtering', eventArgsData, (args: FilteringEventArgs) => {
                        this.isDataFetched = false;
                        if (args.cancel || (this.filterInput.value !== '' && this.isFiltered)) {
                            return;
                        }
                        this.preventDefActionFilter = false;
                        if (!args.cancel && !this.isCustomFiltering && !args.preventDefaultAction) {
                            this.inputString = this.filterInput.value;
                            if (this.isVirtualActive()) { this.resetVirtualForFilter(); }
                            this.filteringAction(this.jsonData, new Query(), this.fields);
                            if (this.toolbarSettings.items.length > 0) { this.updateToolBarState(); }
                        }
                        if (!this.isFiltered && !this.isCustomFiltering && !args.preventDefaultAction && !this.isVirtualActive()) {
                            this.dataUpdater(this.jsonData, new Query(), this.fields);
                        }
                        eventArgsData.baseEventArgs = null;
                    });
                }
            }
        }
    }
    /**
     * To filter the data from given data source by using query.
     *
     * @param  {Object[] | DataManager } dataSource - Set the data source to filter.
     * @param  {Query} query - Specify the query to filter the data.
     * @param  {FieldSettingsModel} fields - Specify the fields to map the column in the data table.
     * @returns {void}.
     */
    public filter(
        dataSource: { [key: string]: Object }[] | DataManager | string[] | number[] | boolean[],
        query?: Query, fields?: FieldSettingsModel): void {
        this.isCustomFiltering = true;
        this.filteringAction(dataSource, query, fields);
    }

    private filteringAction(
        dataSource: { [key: string]: Object }[] | DataManager | string[] | number[] | boolean[],
        query?: Query, fields?: FieldSettingsModel): void {
        // jsonData only holds the rendered block in virtual mode; the engine pages over the full data source.
        this.resetList(this.isVirtualActive() && dataSource === this.jsonData ? this.dataSource : dataSource, fields, query);
    }


    protected targetElement(): string {
        this.targetInputElement = this.list.getElementsByClassName('e-input-filter')[0] as HTMLInputElement;
        return isNullOrUndefined(this.targetInputElement) ? null : this.targetInputElement.value;
    }

    private dataUpdater(
        dataSource: { [key: string]: Object }[] | DataManager | string[] | number[] | boolean[],
        query?: Query, fields?: FieldSettingsModel): void {
        this.isDataFetched = false;
        const backCommand: boolean = true;
        if (!this.isVirtualActive() && this.targetElement() && this.targetElement().trim() === '') {
            let list: HTMLElement = this.mainList.cloneNode ? <HTMLElement>this.mainList.cloneNode(true) : this.mainList;
            if (backCommand) {
                this.remoteCustomValue = false;
                if (this.isAngular && this.itemTemplate) {
                    list = this.renderItems(this.listData as obj[], fields);
                }
                this.onActionComplete(list, this.jsonData as { [key: string]: Object }[] | string[] | number[] | boolean[]);
                this.notify('reOrder', { module: 'CheckBoxSelection', enable: this.selectionSettings.showCheckbox, e: this });
            }
        } else {
            this.resetList(this.isVirtualActive() && dataSource === this.jsonData ? this.dataSource : dataSource, fields, query);
        }
    }

    private focusOutHandler(e?: FocusEvent): void {
        if (this.isVirtualActive() && !this.pendingVirtualFocus && e && e.relatedTarget &&
            !this.list.contains(e.relatedTarget as Node)) {
            this.virtualFocusActive = false;
        }
        const ele: Element = this.list.getElementsByClassName('e-focused')[0];
        if (ele) {
            ele.classList.remove('e-focused');
        }
        if (this.allowFiltering) {
            this.refreshClearIcon();
        }
    }

    private resizeHandler(): void {
        if (this.list && this.isVirtualActive()) {
            this.refreshVirtualLayout();
            return;
        }
        if (this.list && !this.isVirtualActive() && !(this.cssClass && this.cssClass.indexOf('e-horizontal-listbox') > -1)) {
            if (this.list.getElementsByClassName('e-filter-parent').length > 0 && this.allowFiltering) {
                this.ulElement.style.setProperty('height', 'calc(100% - ' + (this.filterParent.offsetHeight) + 'px)', 'important');
            }
        }
    }

    private getValidIndex(cli: Element, index: number, keyCode: number): number {
        const cul: Element = this.ulElement;
        if (cli.classList.contains('e-disabled') || cli.classList.contains(cssClass.group)) {
            if (keyCode === 40 || keyCode === 36) {
                index++;
            } else {
                index--;
            }
        }
        if (index < 0 || index === cul.childElementCount) {
            return -1;
        }
        cli = (cul.childNodes as NodeListOf<Element>)[index as number];
        if (cli.classList.contains('e-disabled') || cli.classList.contains(cssClass.group)) {
            index = this.getValidIndex(cli, index, keyCode);
        }
        return index;
    }

    private updateSelectedOptions(): void {
        if (this.isVirtualActive()) {
            // value is maintained incrementally; the DOM only holds the rendered block.
            this.updateSelectTag();
            this.updateToolBarState();
            if (this.tBListBox) {
                this.tBListBox.updateToolBarState();
            }
            return;
        }
        const selectedOptions: string[] = [];
        const values: string[] = [];
        extend(values, this.value as string[]);
        this.getSelectedItems().forEach((ele: Element) => {
            if (!ele.classList.contains('e-grabbed')) {
                selectedOptions.push(this.getFormattedValue(ele.getAttribute('data-value')) as string);
            }
        });
        if (this.mainList.childElementCount === this.ulElement.childElementCount) {
            if (this.allowFiltering && this.selectionSettings.showCheckbox) {
                for (let i: number = 0; i < selectedOptions.length; i++) {
                    if (values.indexOf(selectedOptions[i as number]) > -1) {
                        continue;
                    } else {
                        values.push(selectedOptions[i as number]);
                    }
                }
                this.setProperties({ value: values }, true);
            } else {
                this.setProperties({ value: selectedOptions }, true);
            }

        }
        this.updateSelectTag();
        this.updateToolBarState();
        if (this.tBListBox) {
            this.tBListBox.updateToolBarState();
        }
    }

    private clearSelection(values: (string | number | boolean)[] = this.value): void {
        if (this.selectionSettings.showCheckbox) {
            let dvalue: string | number | boolean;
            this.getSelectedItems().forEach((li: Element) => {
                dvalue = this.getFormattedValue(li.getAttribute('data-value'));
                if (values.indexOf(dvalue) < 0) {
                    li.getElementsByClassName('e-check')[0].classList.remove('e-check');
                    li.removeAttribute('aria-selected');
                }
            });
        }
    }

    private setSelection(
        // eslint-disable-next-line max-len
        values: (string | boolean | number | object)[] = this.value, isSelect: boolean = true, isText: boolean = false, canFocus: boolean = true): void {
        if (this.isVirtualActive()) {
            if (values && values !== this.value) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const next: any[] = (this.value || []).slice();
                values.forEach((v: string | number | boolean | object) => {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const val: any = isText ? this.getVirtualValueByText(v as string) : v;
                    if (val === undefined) { return; }
                    const idx: number = this.valueIndex(next, val);
                    if (isSelect && idx < 0) { next.push(val); } else if (!isSelect && idx > -1) { next.splice(idx, 1); }
                });
                this.setProperties({ value: next }, true);
            }
            this.applyVirtualState();
            this.updateSelectTag();
            return;
        }
        let li: Element;
        let liselect: boolean;
        if (values) {
            values.forEach((value: string) => {
                let text: string | number | boolean;
                if (isText) {
                    text = this.getValueByText(value);
                } else {
                    text = value;
                }
                if (typeof(text) === 'string') {
                    if (text.indexOf('\n') !== -1) {
                        const txt: string = CSS.escape(text);
                        li = this.list.querySelector('[data-value="' + txt + '"]');
                    } else {
                        text = text.split('\\').join('\\\\');
                        li = this.list.querySelector('[data-value="' + text.replace(/"/g, '\\"') + '"]');
                    }
                } else {
                    li = this.list.querySelector('[data-value="' + text + '"]');
                }
                if (li) {
                    if (this.selectionSettings.showCheckbox && !li.classList.contains('e-disabled')) {
                        liselect = li.getElementsByClassName('e-frame')[0].classList.contains('e-check');
                    } else {
                        liselect = li.classList.contains('e-selected');
                    }
                    if (!isSelect && liselect || isSelect && !liselect && li) {
                        if (this.selectionSettings.showCheckbox && !li.classList.contains('e-disabled')) {
                            this.notify('updatelist', { li: li, module: 'listbox' });
                            if (canFocus) { (li as HTMLElement).focus(); }
                        } else {
                            if (isSelect && !li.classList.contains('e-disabled')) {
                                li.classList.add(cssClass.selected);
                                li.setAttribute('aria-selected', 'true');
                                if (canFocus) { (li as HTMLElement).focus(); }
                            } else {
                                li.classList.remove(cssClass.selected);
                                li.removeAttribute('aria-selected');
                            }
                        }
                    }
                }
            });
        }
        this.updateSelectTag();
    }

    private updateSelectTag(): void {
        const ele: Element = this.getSelectTag(); let innerHTML: string = '';
        if (isNullOrUndefined(ele)) { return; }
        ele.innerHTML = '';
        if (this.value) {
            for (let i: number = 0, len: number = this.value.length; i < len; i++) {
                innerHTML += '<option selected>' + this.value[i as number] + '</option>';
            }
            ele.innerHTML += innerHTML;
            for (let i: number = 0, len: number = ele.childNodes.length; i < len; i++) {
                (ele.childNodes[i as number] as HTMLElement).setAttribute('value', this.value[i as number].toString());
            }
        }
        this.checkSelectAll();
    }

    private checkDisabledState(inst: ListBox): boolean {
        if (inst.isVirtualActive() && inst.dataSource instanceof Array) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const all: any[] = inst.getFullItems();
            for (let i: number = 0; i < all.length; i++) { if (!inst.isVirtualItemDisabled(all[i as number])) { return false; } }
            return true;
        }
        if (isNullOrUndefined(inst.ulElement)) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            if (!isNullOrUndefined(this.dataSource) && isNullOrUndefined((this.dataSource as any).length)) {
                return false;
            } else {
                return true;
            }
        } else {
            if (inst.ulElement.querySelectorAll('.e-disabled').length > 0) {
                return inst.liCollections.length === inst.ulElement.querySelectorAll('.e-disabled').length;
            }
            return inst.ulElement.querySelectorAll('.' + cssClass.li).length === 0;
        }
    }

    private updateToolBarState(): void {
        if (this.toolbarSettings.items.length) {
            const listObj: ListBox = this.getScopedListBox();
            const wrap: Element = this.list.parentElement.getElementsByClassName('e-listbox-tool')[0];
            this.toolbarSettings.items.forEach((value: string) => {
                const btn: HTMLButtonElement = wrap.querySelector('[data-value="' + value + '"]');
                switch (value) {
                case 'moveAllTo':
                    btn.disabled = this.checkDisabledState(this);
                    break;
                case 'moveAllFrom':
                    btn.disabled = this.checkDisabledState(listObj);
                    break;
                case 'moveFrom':
                    btn.disabled = listObj.value && listObj.value.length ? false : true;
                    break;
                case 'moveUp':
                    btn.disabled = this.isVirtualActive() && this.dataSource instanceof Array ?
                        !(this.value && this.value.length && !this.isVirtualEdgeSelected(true)) :
                        this.value && this.value.length
                        && !this.isSelected(this.ulElement.children[0]) ? false : true;
                    break;
                case 'moveDown':
                    btn.disabled = this.isVirtualActive() && this.dataSource instanceof Array ?
                        !(this.value && this.value.length && !this.isVirtualEdgeSelected(false)) :
                        this.value && this.value.length
                        && !this.isSelected(this.ulElement.children[this.ulElement.childElementCount - 1]) ? false : true;
                    break;
                default:
                    btn.disabled = this.value && this.value.length ? false : true;
                    break;
                }
            });
        }
    }

    private setCheckboxPosition(): void {
        const listWrap: HTMLElement = this.list;
        if (!this.initLoad && this.selectionSettings.checkboxPosition === 'Left') {
            listWrap.classList.remove('e-right');
        }
        if (this.selectionSettings.checkboxPosition === 'Right') {
            listWrap.classList.add('e-right');
        }
    }

    private showCheckbox(showCheckbox: boolean): void {
        let index: number = 0;
        const liColl: NodeListOf<Element> = this.list.lastElementChild.querySelectorAll('li');
        const liCollLen: number = this.list.lastElementChild.getElementsByClassName('e-list-item').length;
        if (showCheckbox) {
            this.ulElement = this.renderItems(this.listData as obj[], this.fields);
            this.mainList = this.ulElement;
            this.list.removeChild(this.list.getElementsByTagName('ul')[0]);
            this.list.appendChild(this.ulElement);
            if (this.selectionSettings.showSelectAll && !this.list.getElementsByClassName('e-selectall-parent')[0]) {
                const l10nShow: L10n = new L10n(
                    this.getModuleName(), { selectAllText: 'Select All', unSelectAllText: 'Unselect All' }, this.locale);
                this.showSelectAll = true;
                this.selectAllText = l10nShow.getConstant('selectAllText');
                this.unSelectAllText = l10nShow.getConstant('unSelectAllText');
                this.popupWrapper = this.list;
                if (this.checkBoxSelectionModule) {
                    this.checkBoxSelectionModule.checkAllParent = null;
                }
                this.notify('selectAll', {});
                this.checkSelectAll();
            }
        } else {
            if (this.list.getElementsByClassName('e-selectall-parent')[0]) {
                this.list.removeChild(this.list.getElementsByClassName('e-selectall-parent')[0]);
            }
            for (index; index < liCollLen; index++) {
                if (liColl[index as number].classList.contains('e-list-item')) {
                    const checkboxElem: Element = liColl[index as number].getElementsByClassName('e-checkbox-wrapper')[0];
                    if (checkboxElem) {
                        liColl[index as number].removeChild(checkboxElem);
                    }
                }
                if (liColl[index as number].hasAttribute('aria-selected')) {
                    liColl[index as number].removeAttribute('aria-selected');
                }
            }
            this.mainList = this.ulElement;
        }
        this.value = [];
    }

    private isSelected(ele: Element): boolean {
        if (!isNullOrUndefined(ele)) {
            return ele.classList.contains(cssClass.selected) || ele.querySelector('.e-check') !== null;
        } else {
            return false;
        }
    }

    private getSelectTag(): Element {
        return this.list.getElementsByClassName('e-hidden-select')[0];
    }

    private getToolElem(): Element {
        return this.list.parentElement.getElementsByClassName('e-listbox-tool')[0];
    }

    private formResetHandler(): void {
        this.value = this.initialSelectedOptions;
    }

    /**
     * Return the module name.
     *
     * @private
     * @returns {string} - Module name
     */
    public getModuleName(): string {
        return 'listbox';
    }

    /**
     * Get the properties to be maintained in the persisted state.
     *
     * @returns {string} - Persist data
     */
    protected getPersistData(): string {
        return this.addOnPersist(['value']);
    }

    protected getLocaleName(): string {
        return 'listbox';
    }

    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.unwireEvents();
        const hiddenSelect: Element = this.getSelectTag();
        if (hiddenSelect) {
            hiddenSelect.innerHTML = '';
            detach(hiddenSelect);
        }
        if (this.element.tagName === 'EJS-LISTBOX') {
            this.element.innerHTML = '';
        } else {
            this.element.style.display = 'inline-block';
            if (this.toolbarSettings.items.length) {
                this.list.parentElement.parentElement.insertBefore(this.list, this.list.parentElement);
                detach(this.list.nextElementSibling);
            }
            this.list.parentElement.insertBefore(this.element, this.list);
        }
        // Destroy Sortable instance before super.destroy() to prevent use-after-free
        if (this.ulElement && this.ulElement.classList.contains('e-sortable')) {
            const sortableInst: Sortable = getComponent(this.ulElement, 'sortable') as Sortable;
            if (sortableInst) {
                sortableInst.destroy();
            }
        }
        // Destroy Input component for filter
        if (this.filterInputObj && this.filterInputObj.container && this.filterInput) {
            Input.destroy({
                element: this.filterInput,
                floatLabelType: 'Never',
                properties: {
                    placeholder: this.filterBarPlaceholder,
                    showClearButton: true
                }
            });
        }
        if (this.filterParent && this.filterParent.parentElement) {
            if (this.filterInputContainer && this.filterInputContainer.innerHTML) {
                this.filterInputContainer.innerHTML = '';
            }
            this.filterParent.innerHTML = '';
            detach(this.filterParent);
        }
        // Clear circular reference (tBListBox holds reference to this)
        if (this.tBListBox) {
            this.tBListBox.tBListBox = null;
            this.tBListBox = null;
        }
        super.destroy();
        this.enableRtlElements = []; this.liCollections = null; this.list = null; this.ulElement = null;
        this.endVirtualDrag();
        this.mainList = null; this.spinner = null; this.rippleFun = null;
        this.filterInput = null; this.clearFilterIconElem = null; this.filterParent = null;
        this.filterInputContainer = null; this.targetInputElement = null; this.filterInputObj = null;
        // Destroy checkBoxSelectionModule references after super.destroy() completes
        if (this.checkBoxSelectionModule) {
            if (this.checkBoxSelectionModule.onDocumentClick) {
                this.checkBoxSelectionModule.onDocumentClick = null;
            }
            if (this.checkBoxSelectionModule.checkAllParent) {
                this.checkBoxSelectionModule.checkAllParent = null;
            }
            if (this.checkBoxSelectionModule.clearIconElement) {
                this.checkBoxSelectionModule.clearIconElement = null;
            }
            this.checkBoxSelectionModule = null;
        }
        if (this.itemTemplate) { this.clearTemplate(); }
    }

    /**
     * Called internally if any of the property value changed.
     *
     * @param {ListBoxModel} newProp - Specifies the new properties.
     * @param {ListBoxModel} oldProp - Specifies the old properties.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: ListBoxModel, oldProp: ListBoxModel): void {
        const wrap: Element = this.toolbarSettings.items.length ? this.list.parentElement : this.list;
        super.onPropertyChanged(newProp, oldProp);
        this.setUpdateInitial(['fields', 'query', 'dataSource'], newProp as { [key: string]: string; });
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'cssClass':
                if (oldProp.cssClass) {
                    removeClass([wrap], oldProp.cssClass.split(' '));
                }
                if (newProp.cssClass) {
                    addClass([wrap], newProp.cssClass.replace(/\s+/g, ' ').trim().split(' '));
                }
                break;
            case 'enableRtl':
                if (newProp.enableRtl) {
                    this.list.classList.add('e-rtl');
                } else {
                    this.list.classList.remove('e-rtl');
                }
                this.refreshVirtualLayout();
                break;
            case 'value':
                removeClass(this.list.querySelectorAll('.' + cssClass.selected), cssClass.selected);
                this.clearSelection(this.value);
                this.setSelection();
                break;
            case 'height':
                this.setHeight();
                this.refreshVirtualLayout();
                break;
            case 'enabled':
                this.setEnable();
                break;
            case 'allowDragAndDrop':
                if (newProp.allowDragAndDrop) {
                    this.initDraggable();
                } else {
                    if (this.ulElement && this.ulElement.classList.contains('e-sortable')) {
                        const sortableInst: Sortable = getComponent(this.ulElement, 'sortable') as Sortable;
                        if (sortableInst) {
                            sortableInst.destroy();
                        }
                    }
                }
                break;
            case 'allowFiltering':
                if (this.allowFiltering) {
                    this.setFiltering();
                } else {
                    // Detach filterParent which contains the entire filter UI tree
                    if (this.filterParent) {
                        // Clear all listeners from container and input before detaching
                        if (this.filterInputContainer && this.filterInputContainer.innerHTML) {
                            this.filterInputContainer.innerHTML = '';
                        }
                        this.filterParent.innerHTML = '';
                        detach(this.filterParent);
                    }
                    // Clean up all references
                    this.filterInput = null;
                    this.filterParent = null;
                    this.filterInputContainer = null;
                    this.clearFilterIconElem = null;
                    this.targetInputElement = null;
                    removeClass([this.list], 'e-filter-list');
                }
                break;
            case 'filterBarPlaceholder':
                if (this.allowFiltering) {
                    if (this.filterInput) { Input.setPlaceholder(newProp.filterBarPlaceholder, this.filterInput as HTMLInputElement); }
                }
                break;
            case 'scope':
                if (this.allowDragAndDrop && this.ulElement) {
                    const sortableInst: Sortable = getComponent(this.ulElement, 'sortable') as Sortable;
                    if (sortableInst) {
                        sortableInst.scope = newProp.scope;
                    }
                }
                if (this.toolbarSettings.items.length) {
                    if (oldProp.scope) {
                        const oldScopeElem: HTMLElement = document.querySelector(oldProp.scope) as HTMLElement;
                        const oldScopeListBox: ListBox = getComponent(oldScopeElem, this.getModuleName()) as ListBox;
                        if (oldScopeListBox) {
                            oldScopeListBox.tBListBox = null;
                        }
                    }
                    if (newProp.scope) {
                        const newScopeElem: HTMLElement = document.querySelector(newProp.scope) as HTMLElement;
                        const newScopeListBox: ListBox = getComponent(newScopeElem, this.getModuleName()) as ListBox;
                        if (newScopeListBox) {
                            newScopeListBox.tBListBox = this;
                        }
                    }
                }
                break;
            case 'toolbarSettings': {
                let ele: Element;
                const pos: string = newProp.toolbarSettings.position;
                const toolElem: Element = this.getToolElem();
                if (pos) {
                    removeClass([wrap], ['e-right', 'e-left']);
                    wrap.classList.add('e-' + pos.toLowerCase());
                    if (pos === 'Left') {
                        wrap.insertBefore(toolElem, this.list);
                    } else {
                        wrap.appendChild(toolElem);
                    }
                }
                if (newProp.toolbarSettings.items) {
                    oldProp.toolbarSettings.items = isNullOrUndefined(oldProp.toolbarSettings.items) ? [] : oldProp.toolbarSettings.items;
                    if (oldProp.toolbarSettings && oldProp.toolbarSettings.items.length) {
                        ele = this.list.parentElement;
                        ele.parentElement.insertBefore(this.list, ele);
                        detach(ele);
                    }
                    this.initToolbarAndStyles();
                    this.wireToolbarEvent();
                }
                break;
            }
            case 'selectionSettings': {
                const showSelectAll: boolean = newProp.selectionSettings.showSelectAll;
                const showCheckbox: boolean = newProp.selectionSettings.showCheckbox;
                if (!isNullOrUndefined(showSelectAll)) {
                    this.showSelectAll = showSelectAll;
                    if (this.showSelectAll) {
                        const l10nSel: L10n = new L10n(
                            this.getModuleName(), { selectAllText: 'Select All', unSelectAllText: 'Unselect All' }, this.locale);
                        const selectAllElem: Element | null = this.list.querySelector('.e-selectall-parent');
                        if (this.checkBoxSelectionModule) {
                            this.checkBoxSelectionModule.checkAllParent = null;
                        }
                        if (selectAllElem) {
                            detach(selectAllElem);
                        }
                        this.showSelectAll = true;
                        this.selectAllText = l10nSel.getConstant('selectAllText');
                        this.unSelectAllText = l10nSel.getConstant('selectAllText');
                        this.popupWrapper = this.list;
                    }
                    this.notify('selectAll', {});
                    this.checkSelectAll();
                }
                if (!isNullOrUndefined(showCheckbox)) {
                    this.showCheckbox(showCheckbox);
                }
                if (this.selectionSettings.showCheckbox) {
                    this.setCheckboxPosition();
                }
                break;
            }
            case 'dataSource':
                this.isDataSourceUpdate = true;
                this.jsonData = [].slice.call(this.dataSource);
                break;
            }
        }
    }
}

/**
 * Interface for before item render event.
 */
export interface BeforeItemRenderEventArgs extends BaseEventArgs {
    /**
     * Returns the list element before rendering.
     */
    element: Element;
    /**
     * Returns the list item before rendering.
     */
    item: { [key: string]: Object };
}

/**
 * Interface for drag and drop event args.
 */
export interface SourceDestinationModel {
    /**
     * Specifies the list items before  drag or drop in the ListBox.
     */
    previousData?: string[] | boolean[] | number[] | { [key: string]: Object; }[] | DataManager;
    /**
     * Specifies the list items after drag or drop in the ListBox.
     */
    currentData?: string[] | boolean[] | number[] | { [key: string]: Object; }[] | DataManager;
}

/**
 * Interface for drag and drop event.
 */
export interface DragEventArgs {
    /**
     * Returns the previous index of the selected list item.
     */
    previousIndex?: number;
    /**
     * Returns the current index of the selected list item.
     */
    currentIndex?: number;
    /**
     * Returns the selected list element.
     */
    elements: Element[];
    /**
     * Returns the selected list items.
     */
    items: Object[];
    /**
     * Returns the target list element where the selected list element to be dropped.
     */
    target?: Element;
    /**
     * Returns true if the list element is dragged from ListBox. Otherwise, it remains false.
     */
    dragSelected?: boolean;
    /**
     * Returns the previous list item.
     */
    previousItem?: object[];
    /**
     * Returns the previous  and current list items of the source list box.
     */
    source?: SourceDestinationModel;
    /**
     * Returns the previous and current list items of the destination list box.
     */
    destination?: SourceDestinationModel;
    /**
     * Specifies the event.
     */
    event: Event;
    /**
     * Illustrates whether the current action needs to be prevented or not.
     */
    cancel?: boolean;
}

/**
 * Interface for change event args.
 */
export interface ListBoxChangeEventArgs extends BaseEventArgs {
    /**
     * Returns the selected list elements.
     */
    elements: Element[];
    /**
     * Returns the selected list items.
     */
    items: Object[];
    /**
     * Returns the selected state or selected list item in the ListBox.
     */
    value: number[] | string[] | boolean[];
    /**
     * Specifies the event.
     */
    event: Event;
}

/**
 * Interface for Drop event args.
 */
export interface DropEventArgs {
    /**
     * Returns the previous index of the selected list item.
     */
    previousIndex: number;
    /**
     * Returns the current index of the selected list item.
     */
    currentIndex: number;
    /**
     * Returns the selected list element to be dropped.
     */
    droppedElement: Element;
    /**
     * Returns the target list element where the selected list element to be dropped.
     */
    target: Element;
    /**
     * Returns the dragged list element.
     */
    helper: Element;
    /**
     * Illustrates whether the current action needs to be prevented or not.
     */
    cancel?: boolean;
    /**
     * Returns the selected list items.
     */
    items?: Object[];
}
interface ListBoxClassList {
    backIcon: string;
    filterBarClearIcon: string;
    filterInput: string;
    filterParent: string;
    clearIcon: string;
}
const listBoxClasses: ListBoxClassList = {
    backIcon: 'e-input-group-icon e-back-icon e-icons',
    filterBarClearIcon: 'e-input-group-icon e-clear-icon e-icons',
    filterInput: 'e-input-filter',
    filterParent: 'e-filter-parent',
    clearIcon: 'e-clear-icon'
};
