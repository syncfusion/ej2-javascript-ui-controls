import { BaseEventArgs } from '@syncfusion/ej2-base';
import { EmojiPickerItemModel } from '../models/models-model';

/**
 * Defines where the selected item was picked from.
 * ```props
 * Category :- The item was selected from a category (or from the flat grid when the items are not grouped).
 * Recent :- The item was selected from the recently used category.
 * Search :- The item was selected from the search results.
 * ```
 */
export type EmojiSelectSource = 'Category' | 'Recent' | 'Search';

/**
 * Interface for the `select` event of the Emoji Picker.
 */
export interface EmojiSelectEventArgs extends BaseEventArgs {
    /**
     * Specifies the selected item. Insert `item.value` into the target content.
     */
    item: EmojiPickerItemModel;
    /**
     * Specifies the element of the selected item.
     */
    element: HTMLElement;
    /**
     * Specifies where the item was selected from.
     */
    source: EmojiSelectSource;
    /**
     * Specifies the event that triggered the selection.
     */
    event?: Event;
    /**
     * Set to `true` to cancel the selection. A cancelled selection does not update the recently used
     * items and does not close the popup.
     */
    cancel?: boolean;
}

/**
 * Interface for the `beforeOpen` and `beforeClose` events of the Emoji Picker.
 */
export interface EmojiPickerBeforeOpenCloseEventArgs extends BaseEventArgs {
    /**
     * Specifies the popup element.
     */
    element: HTMLElement;
    /**
     * Specifies the event that opens or closes the popup.
     */
    event: Event;
    /**
     * Set to `true` to prevent the popup from opening or closing.
     */
    cancel?: boolean;
}

/**
 * Interface for the `open` and `close` events of the Emoji Picker.
 */
export interface EmojiPickerOpenCloseEventArgs extends BaseEventArgs {
    /**
     * Specifies the popup element.
     */
    element: HTMLElement;
}

/**
 * Interface for the `search` event of the Emoji Picker.
 */
export interface EmojiSearchEventArgs extends BaseEventArgs {
    /**
     * Specifies the search text.
     */
    query: string;
    /**
     * Specifies the items that match the search text.
     */
    items: EmojiPickerItemModel[];
}

/**
 * Defines a category that is rendered in the category toolbar.
 *
 * @hidden
 */
export interface EmojiCategory {
    /**
     * Unique identifier of the category.
     */
    id: string;
    /**
     * Display name of the category.
     */
    name: string;
    /**
     * Glyph shown as the category icon.
     */
    icon: string;
    /**
     * Items of the category.
     */
    items: EmojiPickerItemModel[];
}
