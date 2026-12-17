import { ChildProperty, Property, Event, EmitType } from '@syncfusion/ej2-base';import { EmojiItemModel, EmojiItemSelectEventArgs } from '../interface';

/**
 * Interface for a class EmojiSettings
 */
export interface EmojiSettingsModel {

    /**
     * Defines custom emoji items. An empty array uses the built-in picker data.
     *
     * @type {EmojiItemModel[]}
     * @default []
     */
    items?: EmojiItemModel[];

    /**
     * Enables searching the palette.
     *
     * @type {boolean}
     * @default true
     */
    enableSearch?: boolean;

    /**
     * Displays and records recently inserted values in memory.
     *
     * @type {boolean}
     * @default true
     */
    showRecent?: boolean;

    /**
     * Specifies the palette width in pixels or CSS units.
     *
     * @type {string | number}
     * @aspType string
     * @default '380px'
     */
    popupWidth?: string | number;

    /**
     * Specifies the palette height in pixels or CSS units.
     *
     * @type {string | number}
     * @aspType string
     * @default '400px'
     */
    popupHeight?: string | number;

    /**
     * Raised before insertion. Canceling keeps the palette or colon session active.
     *
     * @event itemSelect
     */
    itemSelect?: EmitType<EmojiItemSelectEventArgs>;

}