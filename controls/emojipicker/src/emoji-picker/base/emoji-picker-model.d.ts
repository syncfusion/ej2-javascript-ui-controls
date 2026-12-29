import { Component, INotifyPropertyChanged, NotifyPropertyChanges, Property, Collection, Event, EmitType } from '@syncfusion/ej2-base';import { EventHandler, KeyboardEventArgs, L10n, addClass, removeClass, attributes, closest, detach, compile } from '@syncfusion/ej2-base';import { getUniqueID, isNullOrUndefined, formatUnit, extend, deleteObject } from '@syncfusion/ej2-base';import { Button } from '@syncfusion/ej2-buttons';import { Popup } from '@syncfusion/ej2-popups';import { TextBox, InputEventArgs } from '@syncfusion/ej2-inputs';import { EmojiPickerItem } from '../models/models';import { EmojiPickerItemModel } from '../models/models-model';import { emojiPickerClassNames as CLS, emojiPickerLocale, EMOJI_PICKER_RECENT_ID, EMOJI_PICKER_RECENT_ICON } from '../common/config';import { emojiData } from '../common/emoji-data';import { EmojiSearch } from '../actions/search';import { RecentItems } from '../actions/recent';import { CategoryToolbar } from '../renderer/toolbar';import { EmojiGrid } from '../renderer/grid';import { EmojiSelectEventArgs, EmojiSelectSource, EmojiPickerBeforeOpenCloseEventArgs } from './interface';import { EmojiPickerOpenCloseEventArgs, EmojiSearchEventArgs, EmojiCategory } from './interface';
import {ComponentModel} from '@syncfusion/ej2-base';

/**
 * Interface for a class EmojiPicker
 */
export interface EmojiPickerModel extends ComponentModel{

    /**
     * Specifies the element relative to which the popup is positioned.
     * It can be an element or a selector string of the element. If not specified or not found,
     * the host element is used as the positioning reference.
     *
     * @default null
     * @aspType string
     */
    relateTo?: HTMLElement | string;

    /**
     * Specifies whether to render the built-in button that toggles the popup visibility.
     *
     * @default true
     */
    showButton?: boolean;

    /**
     * Specifies whether focus returns to the host element when the popup closes
     * through item selection or the Escape key.
     *
     * @default true
     */
    focusOnClose?: boolean;

    /**
     * Defines class/multiple classes separated by a space for the Emoji Picker button and popup.
     *
     * @default ""
     */
    cssClass?: string;

    /**
     * Specifies whether the Emoji Picker is disabled.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * Defines class/multiple classes separated by a space for the icon of the Emoji Picker button.
     * The button shows only this icon; its accessible name is the localized `emojiPicker` text.
     *
     * @default "e-icons e-emoji"
     */
    iconCss?: string;

    /**
     * Specifies the items of the Emoji Picker. When it is empty, the built-in emoji set is used.
     * Items that have a `groupBy` value are shown in categories with the category toolbar.
     * Items without a `groupBy` value are shown in one flat grid.
     *
     * @default []
     */
    items?: EmojiPickerItemModel[];

    /**
     * Specifies whether the search box is shown in the popup.
     *
     * @default true
     */
    enableSearch?: boolean;

    /**
     * Specifies whether the recently selected items are shown as the first category.
     * Recent items are tracked per instance; set `enablePersistence` to keep them across page loads.
     *
     * @default true
     */
    showRecent?: boolean;

    /**
     * Specifies the template of an item. It can be a template string, a selector of a template element or a function.
     *
     * @default null
     * @aspType string
     */
    itemTemplate?: string | Function;

    /**
     * Specifies the width of the popup. It can be a number in pixels or a valid CSS unit.
     * When it is `auto`, the width defined by the theme is used.
     *
     * @default "auto"
     * @aspType string
     */
    popupWidth?: string | number;

    /**
     * Specifies the height of the popup. It can be a number in pixels or a valid CSS unit.
     * When it is `auto`, the height defined by the theme is used.
     *
     * @default "auto"
     * @aspType string
     */
    popupHeight?: string | number;

    /**
     * Triggers once the component rendering is completed.
     *
     * @event created
     */
    created?: EmitType<Event>;

    /**
     * Triggers before the popup opens. Set `cancel` to `true` to keep it closed.
     *
     * @event beforeOpen
     */
    beforeOpen?: EmitType<EmojiPickerBeforeOpenCloseEventArgs>;

    /**
     * Triggers after the popup opens.
     *
     * @event open
     */
    open?: EmitType<EmojiPickerOpenCloseEventArgs>;

    /**
     * Triggers before the popup closes. Set `cancel` to `true` to keep it open.
     *
     * @event beforeClose
     */
    beforeClose?: EmitType<EmojiPickerBeforeOpenCloseEventArgs>;

    /**
     * Triggers after the popup closes.
     *
     * @event close
     */
    close?: EmitType<EmojiPickerOpenCloseEventArgs>;

    /**
     * Triggers when an item is selected. Set `cancel` to `true` to ignore the selection.
     *
     * @event select
     */
    select?: EmitType<EmojiSelectEventArgs>;

    /**
     * Triggers when the search text changes.
     *
     * @event search
     */
    search?: EmitType<EmojiSearchEventArgs>;

    /**
     * Triggers when the component is destroyed.
     *
     * @event destroyed
     */
    destroyed?: EmitType<Event>;

}