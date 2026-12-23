import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Interface for a class EmojiPickerItem
 */
export interface EmojiPickerItemModel {

    /**
     * Specifies the value that is shown in the picker and returned when the item is selected.
     * Multi code point sequences such as ZWJ emojis and flags are supported.
     *
     * @type {string}
     * @default ''
     */
    value?: string;

    /**
     * Specifies the name of the item. It is used for searching, as the tooltip and as the accessible name.
     *
     * @type {string}
     * @default ''
     */
    name?: string;

    /**
     * Specifies additional search terms for the item.
     *
     * @type {string[]}
     * @default []
     */
    keywords?: string[];

    /**
     * Specifies the group (category) of the item. Items that share the same `groupBy` value are shown
     * under one category in the category toolbar. When no item has a `groupBy` value, the items are shown
     * as one flat grid without the category toolbar.
     *
     * @type {string}
     * @default ''
     */
    groupBy?: string;

}