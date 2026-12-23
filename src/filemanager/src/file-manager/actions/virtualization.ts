import { EventHandler, isNullOrUndefined, detach, formatUnit, initializeTelemetryFeature } from '@syncfusion/ej2-base';
import { FileManager } from '../base';
import { ListBase } from '@syncfusion/ej2-lists';
import { createElement, selectAll } from '@syncfusion/ej2-base';
import * as CLS from '../base/classes';
import { LargeIconsView } from '../layout';

/**
 * The shape of a single item of the large icon view data source.
 */
interface VirtualizationItem {
    /** The data of the item, keyed by the field names of the data source. */
    [key: string]: Object;
}

/**
 * Renders the large icon view of the File Manager with virtual scrolling, so
 * that folders with a very large number of items keep a bounded DOM size.
 *
 * The module renders only the items that fit into the viewport and uses a top
 * and a bottom spacer element to keep the scrollbar of the view in sync with
 * the total height of the folder.
 */
export class Virtualization {
    /**
     * Creates the virtualization module of a File Manager instance.
     *
     * @param {FileManager} instance - The File Manager instance that owns the module.
     */
    constructor(instance: FileManager) {
        initializeTelemetryFeature('Virtualization', 'FileManager');
        this.filemanagerInstance = instance;
        this.largeIconInstance = instance.largeiconsviewModule;
    }

    /**
     * The file manager component instance that owns this module.
     */
    private filemanagerInstance: FileManager;
    /**
     * The LargeIconsView module that the virtualization module renders.
     */
    private largeIconInstance: LargeIconsView;
    /**
     * The number of items that can be rendered in the viewport.
     */
    private itemCount: number;
    /**
     * The number of items that can be rendered per row.
     */
    private rowItemCount: number;
    /**
     * The items that are currently rendered in the viewport.
     */
    private items: Object[];
    /**
     * The list item elements that are currently rendered in the viewport.
     */
    private itemList: HTMLElement[];
    /**
     * The scroll position of the view at the previous scroll event.
     */
    private scrollPosition: number;
    /**
     * The total height that the items of the folder occupy.
     */
    private totalHeight: number;
    /**
     * The rendered height of a single list item.
     */
    private listItemHeight: number;
    /**
     * The height of the top spacer element.
     */
    private topElementHeight: number;
    /**
     * The height of the bottom spacer element.
     */
    private bottomElementHeight: number;
    /**
     * The number of items that have been rendered.
     */
    private renderedCount: number;
    /**
     * The number of items in the last, possibly incomplete, row.
     */
    private lastRowCount: number;
    /**
     * The top spacer element that keeps the scroll position in sync with the
     * total height of the folder.
     */
    private topElement: HTMLElement;
    /**
     * The bottom spacer element that keeps the scroll position in sync with the
     * total height of the folder.
     */
    private bottomElement: HTMLElement;
    /**
     * The number of rows that were scrolled by the previous scroll event.
     */
    private listDiff: number;


    /**
     * Sets up UI virtualization for the large icon view.
     *
     * @returns {void}
     */
    public setUIVirtualization(): void {
        // Get the current view data source
        const currentViewItems: VirtualizationItem[] = this.largeIconInstance.items as VirtualizationItem[];
        // Get the first item in the data source
        const firstItem: VirtualizationItem[] = currentViewItems.slice(0, 1);
        // Create a list element from the first item in the data source
        const listElements: HTMLElement = ListBase.createListFromJson(createElement, firstItem, this.largeIconInstance.listObj);
        // Get the list items from the list element
        this.itemList = Array.prototype.slice.call(selectAll('.' + CLS.LIST_ITEM, listElements));
        // Append the list element to the large icon element
        this.largeIconInstance.element.appendChild(listElements);
        const emptyElement: Element = this.largeIconInstance.element.querySelector('.' + CLS.EMPTY);
        if (this.itemList.length !== 0 && !isNullOrUndefined(emptyElement)) {
            this.largeIconInstance.element.removeChild(emptyElement);
        }
        // Get the total number of items
        this.itemCount = this.getItemCount(Object.keys(this.largeIconInstance.allItems).length);
        // Remove the first child element from the large icon element
        this.largeIconInstance.element.firstChild.remove();
        // Set the items for the large icon view to the current view data source, limited to the number of items to display
        this.largeIconInstance.items = currentViewItems.slice(0, this.itemCount);
    }

    /**
     * Sets the height of the top and bottom elements that are used for virtualization.
     * These elements are used to give the appearance of an infinitely scrolling list.
     *
     * @returns {void}
     */
    public setUlElementHeight(): void {
        // Calculate the number of items in the last row
        this.lastRowCount = this.getLastRowCount();
        // Create top and bottom elements
        this.topElement = this.filemanagerInstance.createElement('div');
        this.topElement.classList.add('e-virtual-top');
        this.largeIconInstance.element.firstElementChild.insertBefore(
            this.topElement, this.largeIconInstance.element.firstElementChild.firstChild);
        this.bottomElement = this.filemanagerInstance.createElement('div');
        this.bottomElement.classList.add('e-virtual-bottom');
        this.largeIconInstance.element.firstElementChild.insertBefore(this.bottomElement, null);
        // Calculate the height of a single list item
        this.listItemHeight = this.getListItemHeight();
        // Calculate the total height of the list
        this.totalHeight = this.getTotalHeight();
        // Set the initial height of the top and bottom elements
        this.topElement.style.height = 0 + 'px';
        this.bottomElement.style.height = this.totalHeight + 'px';
        // Initialize the top and bottom element heights
        this.topElementHeight = 0;
        this.bottomElementHeight = this.totalHeight;
        // Initialize the list difference variable
        this.listDiff = 0;
        // Set the initial rendered count
        this.renderedCount = this.itemCount;
    }

    /**
     * Calculates the number of items of the last, possibly incomplete, row.
     *
     * @returns {number} The number of items in the last row.
     */
    private getLastRowCount(): number {
        const remainingItems: number = this.largeIconInstance.allItems.length - this.itemCount;
        const remainder: number = remainingItems % this.rowItemCount;
        return remainder ? remainder : this.rowItemCount;
    }

    /**
     * Calculates the rendered height of a single list item, including its margins.
     *
     * @returns {number} The height of a single list item in pixels.
     */
    private getListItemHeight(): number {
        const marginValue: number = this.getVerticalMargin(this.largeIconInstance.itemList[0]);
        return this.largeIconInstance.itemList[0].getBoundingClientRect().height + marginValue;
    }

    /**
     * Calculates the total height that all items of the folder would need.
     *
     * @returns {number} The total height of all items in pixels.
     */
    private getTotalHeight(): number {
        const totalItems: number = Object.keys(this.largeIconInstance.allItems).length;
        return (totalItems / this.rowItemCount) * this.listItemHeight;
    }

    /**
     * Reads the top and the bottom margin of a list item from its computed style.
     *
     * @param {HTMLElement} itemElement - The list item whose margins are read.
     * @returns {number} The sum of the top and the bottom margin in pixels.
     */
    private getVerticalMargin(itemElement: HTMLElement): number {
        const style: CSSStyleDeclaration = window.getComputedStyle(itemElement);
        return parseInt(style.getPropertyValue('margin-top'), 10) +
            parseInt(style.getPropertyValue('margin-bottom'), 10);
    }

    /**
     * Reads the left and the right margin of a list item from its computed style.
     *
     * @param {HTMLElement} itemElement - The list item whose margins are read.
     * @returns {number} The sum of the left and the right margin in pixels.
     */
    private getHorizontalMargin(itemElement: HTMLElement): number {
        const style: CSSStyleDeclaration = window.getComputedStyle(itemElement);
        return parseInt(style.getPropertyValue('margin-right'), 10) +
            parseInt(style.getPropertyValue('margin-left'), 10);
    }

    /**
     * Calculates the number of items to display in the list based on the available width and height.
     *
     * @param {number} dataSourceLength The length of the data source.
     * @returns {number} The number of items to display.
     */
    private getItemCount(dataSourceLength: number): number {
        // Calculate the number of items that can fit in a single row
        this.rowItemCount = this.getRowItemCount();
        // Calculate the number of items that can fit in the available height
        const visibleRowCount: number = Math.round(
            parseFloat(formatUnit(this.largeIconInstance.element.clientHeight)) / this.itemList[0].offsetHeight
        );
        let itemCount: number = this.rowItemCount * visibleRowCount;
        // If the calculated item count is greater than the data source length, set the item count to the data source length
        if (itemCount > dataSourceLength  || itemCount === 0) {
            itemCount = dataSourceLength;
        }
        return itemCount;
    }

    /**
     * Calculates the number of items that fit into a single row of the large icon view.
     *
     * @returns {number} The number of items per row.
     */
    private getRowItemCount(): number {
        const widthMargin: number = this.getHorizontalMargin(this.itemList[0]);
        const availableWidth: number = parseFloat(formatUnit(this.largeIconInstance.element.firstElementChild.clientWidth));
        const itemWidth: number = this.itemList[0].offsetWidth + widthMargin;
        return Math.floor(availableWidth / itemWidth);
    }

    /**
     * Wires or un wires the scroll event for the list element.
     *
     * @param {boolean} destroy - Set `true` to unwire the scroll event.
     * @returns {void}
     */
    public wireScrollEvent(destroy: boolean): void {
        if (!destroy) {
            // Wire the scroll event
            EventHandler.add(this.largeIconInstance.element.firstElementChild, 'scroll', this.onVirtualUiScroll, this);
        } else {
            // Unwire the scroll event
            EventHandler.remove(this.largeIconInstance.element.firstElementChild, 'scroll', this.onVirtualUiScroll);
        }
    }

    /**
     * Handles the scroll event for the list element.
     * This method updates the top and bottom elements and the displayed items based on the scroll position.
     *
     * @returns {void}
     * @private
     */
    private onVirtualUiScroll(): void {
        // Set the starting height to 0
        const startingHeight: number =  0;
        // Get the current scroll position
        this.scrollPosition = isNullOrUndefined(this.scrollPosition) ? 0 : this.scrollPosition;
        const scroll: number = this.getScrollerHeight(startingHeight);
        // Calculate the height of the top element
        this.topElementHeight = this.listItemHeight * Math.floor(scroll / this.listItemHeight);
        // Calculate the height of the bottom element
        this.bottomElementHeight = this.totalHeight - this.topElementHeight;
        // If the scroll position is less than or equal to the total height, set the top and bottom element heights.
        // Otherwise, set the top element height to the total height and the bottom element height to 0.
        [this.topElementHeight, this.bottomElementHeight] = scroll <= this.totalHeight ?
            [this.topElementHeight, this.bottomElementHeight] : [this.totalHeight, 0];
        // If the top element height has changed, update the top and bottom element heights and re-render the items.
        if (this.topElementHeight !== parseFloat(this.topElement.style.height)) {
            this.topElement.style.height = this.topElementHeight + 'px';
            this.bottomElement.style.height = this.bottomElementHeight + 'px';
            // Check whether the scroll direction is upward or downward
            if (scroll > this.scrollPosition) {
                // Scrolling is upward
                const listDiff: number = Math.round(((this.topElementHeight / this.listItemHeight) - this.listDiff));
                this.onNormalScroll(listDiff, true);
            } else {
                // Scrolling is downward
                const listDiff: number = Math.round((this.listDiff - (this.topElementHeight / this.listItemHeight)));
                this.onNormalScroll(listDiff, false);
            }
        }
        // Update the list difference and scroll position variables
        this.listDiff = Math.round(this.topElementHeight / this.listItemHeight);
        this.scrollPosition = scroll;
        // Update the list of items and the items property of the largeIconInstance
        this.largeIconInstance.itemList = Array.prototype.slice.call(selectAll('.' + CLS.LIST_ITEM, this.largeIconInstance.element));
        this.itemCount = this.itemCount !== this.largeIconInstance.itemList.length ?
            this.largeIconInstance.itemList.length : this.itemCount;
        this.largeIconInstance.items = this.largeIconInstance.allItems.slice(this.renderedCount -
            this.itemCount, this.renderedCount);
    }

    /**
     * Calculates the current scroll position of the list element.
     *
     * @param {number} startingHeight The starting height from which to calculate the scroll position.
     * @returns {number} The current scroll position.
     * @private
     */
    private getScrollerHeight(startingHeight: number): number {
        // If the scroll position is less than or equal to the starting height, return 0.
        // Otherwise, return the scroll position minus the starting height.
        const scrollTop: number = this.largeIconInstance.element.firstElementChild.scrollTop;
        return ((scrollTop - startingHeight) <= 0) ? 0 : (scrollTop - startingHeight);
    }

    /**
     * Calculates the current scroll position of the list element.
     *
     * This is the retained name of the scroll-height helper. It is kept so that
     * the existing callers and specs that use the original spelling keep
     * working, while {@link getScrollerHeight} holds the corrected spelling.
     *
     * @param {number} startingHeight The starting height from which to calculate the scroll position.
     * @returns {number} The current scroll position.
     * @private
     */
    private getscrollerHeight(startingHeight: number): number {
        return this.getScrollerHeight(startingHeight);
    }

    /**
     * This method updates the displayed items and the selection based on the scroll direction.
     *
     * @param {number} listDiff The number of rows to update.
     * @param {boolean} isScrollingDown If set to true, the scroll direction is downward.
     * @returns {void}
     * @private
     */
    private onNormalScroll(listDiff: number, isScrollingDown: boolean): void {
        // Update the displayed items
        for (let i: number = 0; i < listDiff; i++) {
            this.updateUI(isScrollingDown);
        }
    }

    /**
     * Updates the items in the large icons view.
     *
     * @param {boolean} isScrollingDown - If set to true, the scroll direction is downward.
     * @returns {void}
     * @private
     */
    private updateUI(isScrollingDown: boolean): void {
        if (isScrollingDown) {
            this.appendNextRow();
        } else {
            this.prependPreviousRow();
        }
    }

    /**
     * Renders the next row of items below the viewport and drops the first row
     * of the viewport to keep the number of rendered items bounded.
     *
     * @returns {void}
     * @private
     */
    private appendNextRow(): void {
        // Get the next batch of items to be displayed
        this.items = this.largeIconInstance.allItems.slice(this.renderedCount, this.renderedCount + this.rowItemCount);
        // If there are items to be displayed, create list elements for them and append them to the list
        if (this.items.length > 0) {
            const listElements: HTMLElement = ListBase.createListFromJson(
                createElement, this.items as { [key: string]: Object; }[], this.largeIconInstance.listObj
            );
            this.itemList = Array.prototype.slice.call(selectAll('.' + CLS.LIST_ITEM, listElements));
            this.itemList.forEach((liEle: HTMLElement) => {
                this.largeIconInstance.element.firstElementChild.insertBefore(liEle, this.bottomElement);
            });
            // Update the rendered count variable
            this.renderedCount = (this.largeIconInstance.allItems.length >= this.renderedCount + this.rowItemCount) ?
                this.renderedCount + this.rowItemCount : this.renderedCount + this.lastRowCount;
            // Remove the first batch of items from the list
            for (let i: number = 0; i < this.rowItemCount; i++) {
                detach(this.topElement.nextElementSibling);
            }
        }
    }

    /**
     * Renders the row of items above the viewport and drops the last row of the
     * viewport to keep the number of rendered items bounded.
     *
     * @returns {void}
     * @private
     */
    private prependPreviousRow(): void {
        let lastItemIndex: number;
        let isAllRendered: boolean;
        if (this.renderedCount === this.largeIconInstance.allItems.length) {
            // Set lastItemIndex to the last item in the last row
            lastItemIndex = this.renderedCount - (this.itemCount - this.rowItemCount + this.lastRowCount);
            // Set renderedCount to the total number of items that have been rendered, except for the items in the last row
            this.renderedCount = ((this.renderedCount - this.lastRowCount) < this.itemCount) ?
                this.itemCount : (this.renderedCount - this.lastRowCount);
            // Set isAllRendered to true to indicate that all items have been rendered
            isAllRendered = true;
        } else {
            // Set lastItemIndex to the last item in the current row
            lastItemIndex = this.renderedCount - this.itemCount;
            // Set renderedCount to the total number of items that have been rendered, except for the items in the current row
            this.renderedCount = ((this.renderedCount - this.rowItemCount) < this.itemCount) ?
                this.itemCount : (this.renderedCount - this.rowItemCount);
        }
        // Set startItemIndex to the first item in the current or previous row
        const startItemIndex: number = (lastItemIndex - this.rowItemCount > 0) ? lastItemIndex - this.rowItemCount : 0;
        // Set the items array to the items in the current or previous row
        this.items = this.largeIconInstance.allItems.slice(startItemIndex, lastItemIndex);
        if (this.items.length > 0) {
            // Create a list of elements from the items array
            const listElements: HTMLElement = ListBase.createListFromJson(
                createElement, this.items as { [key: string]: Object; }[], this.largeIconInstance.listObj
            );
            // Set the itemList array to the list items in the list elements
            this.itemList = Array.prototype.slice.call(selectAll('.' + CLS.LIST_ITEM, listElements));
            // Add the items to the beginning of the list
            for (let len: number = this.itemList.length; len > 0; len--) {
                this.largeIconInstance.element.firstElementChild.insertBefore(
                    this.itemList[len - 1], this.topElement.nextElementSibling
                );
            }
            // Remove the last row of items from the list
            for (let i: number = 0; i < ((isAllRendered) ? this.lastRowCount : this.rowItemCount); i++) {
                detach(this.bottomElement.previousElementSibling);
            }
        }
    }

    /**
     * For internal use only - Get the module name.
     *
     * @returns {string} - returns the module name.
     * @private
     */
    private getModuleName(): string {
        return 'virtualization';
    }

    /**
     * Destroys the component.
     *
     * @returns {void}
     */
    public destroy(): void {
        // If the file manager has already been destroyed, return immediately
        if (this.filemanagerInstance.isDestroyed) { return; }
        // If the large icon element has a child element, unwire the scroll event
        if (!isNullOrUndefined(this.largeIconInstance.element.firstElementChild)) {
            this.wireScrollEvent(true);
        }
    }
}
