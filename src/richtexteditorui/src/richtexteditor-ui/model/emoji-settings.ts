import { ChildProperty, Property, Event, EmitType } from '@syncfusion/ej2-base';
import { EmojiItemModel, EmojiItemSelectEventArgs } from '../interface';

/**
 * Configures emoji and special character insertion.
 *
 * @public
 */
export class EmojiSettings extends ChildProperty<EmojiSettings> {
    /**
     * Defines custom emoji items. An empty array uses the built-in picker data.
     *
     * @type {EmojiItemModel[]}
     * @default []
     */
    @Property([])
    public items: EmojiItemModel[];

    /**
     * Enables searching the palette.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public enableSearch: boolean;

    /**
     * Displays and records recently inserted values in memory.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public showRecent: boolean;

    /**
     * Specifies the palette width in pixels or CSS units.
     *
     * @type {string | number}
     * @aspType string
     * @default '380px'
     */
    @Property('380px')
    public popupWidth: string | number;

    /**
     * Specifies the palette height in pixels or CSS units.
     *
     * @type {string | number}
     * @aspType string
     * @default '400px'
     */
    @Property('400px')
    public popupHeight: string | number;

    /**
     * Raised before insertion. Canceling keeps the palette or colon session active.
     *
     * @event itemSelect
     */
    @Event()
    public itemSelect: EmitType<EmojiItemSelectEventArgs>;
}
