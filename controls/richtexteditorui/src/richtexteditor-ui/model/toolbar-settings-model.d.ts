import { BaseEventArgs, ChildProperty, EmitType, Event, Property } from '@syncfusion/ej2-base';import { ToolbarItem, ToolbarType, ToolbarPosition, FontSizeItem, FontFamilyItem, LineHeightItem } from './toolbar.types';import { ToolbarSubItem } from '../../base/renderer/toolbar-item-config';import { ToolbarItemModel } from '../../base/renderer/toolbar-item-normalizer';import { UpdatedToolbarStatusEventArgs } from '../interface';
import {ToolbarItemClickedEventArgs} from "./toolbar-settings";

/**
 * Interface for a class ToolbarSettings
 */
export interface ToolbarSettingsModel {

    /**
     * Specifies whether to render the Toolbar in the Editor.
     *
     * @type {boolean}
     * @default true
     */
    enable?: boolean;

    /**
     * Defines the items displayed in the toolbar.
     *
     * @type {ToolbarItem[]}
     * @default ['Undo', 'Redo', '|', 'Bold', 'Italic', 'Underline', 'Strikethrough', '|', 'Formats', 'Quote', '|', 'NumberFormatList', 'BulletFormatList', '|', 'Link', '|', 'HorizontalLine', 'InlineCode']
     */
    items?: ToolbarItem[];

    /**
     * Defines the toolbar overflow and layout behavior.
     *
     * @type {ToolbarType}
     * @default 'Auto'
     */
    type?: ToolbarType;

    /**
     * Defines whether the toolbar is rendered above or below the editor.
     *
     * @type {ToolbarPosition}
     * @default 'Top'
     */
    position?: ToolbarPosition;

    /**
     * Whether the toolbar remains visible while its scroll owner is scrolled.
     *
     * @type {boolean}
     * @default true
     */
    enableFloating?: boolean;

    /**
     * Non-negative vertical offset, in pixels, applied while floating.
     *
     * @type {number}
     * @default 0
     */
    floatingOffset?: number;

    /**
     * Event raised when a toolbar item is clicked in the component.
     *
     * @event itemClicked
     */
    itemClicked?: EmitType<ToolbarItemClickedEventArgs>;

    /**
     * Raised after the toolbar item status (active states, dropdown values, color picker selections)
     * has been synchronized with the current editor selection. This event fires after formatting states
     * are updated to reflect the user's current cursor position or selection in the editor.
     *
     * @event updatedToolbarStatus
     */
    updatedToolbarStatus?: EmitType<UpdatedToolbarStatusEventArgs>;

}

/**
 * Interface for a class FontSize
 */
export interface FontSizeModel {

    /**
     * Specifies the width of the dropdown content area.
     *
     * @type {string}
     * @default null
     */
    width?: string;

    /**
     * Specifies the default font size items for the dropdown.
     * Each item includes id, text, command, and typed value payload.
     *
     * @type {FontSizeItem[]}
     * @default DEFAULT_FONT_SIZE_ITEMS
     */
    items?: FontSizeItem[];

}

/**
 * Interface for a class LineHeight
 */
export interface LineHeightModel {

    /**
     * Retains line-height values found in pasted or imported content even when
     * they are not present in the configured `items` collection.
     *
     * When enabled, a non-configured value is shown in the toolbar dropdown
     * as `Custom: {value}`. The headless editor still only persists its closed
     * preset set (`1`, `1.15`, `1.5`, `2`, `2.5`, `3`).
     *
     * @type {boolean}
     * @default false
     */
    supportAllValues?: boolean;

    /**
     * Specifies the line height items displayed in the dropdown.
     * Each item includes text, command, and a unitless value payload.
     *
     * @type {LineHeightItem[]}
     * @default DEFAULT_LINE_HEIGHT_ITEMS
     */
    items?: LineHeightItem[];

}

/**
 * Interface for a class FontFamily
 */
export interface FontFamilyModel {

    /**
     * Specifies the width of the dropdown content area.
     *
     * @type {string}
     * @default null
     */
    width?: string;

    /**
     * Specifies the default font family items for the dropdown.
     * Each item includes id, text, command, and typed value payload.
     *
     * @type {FontFamilyItem[]}
     * @default DEFAULT_FONT_FAMILY_ITEMS
     */
    items?: FontFamilyItem[];

}

/**
 * Interface for a class Format
 */
export interface FormatModel {

    /**
     * Specifies the width of the Format dropdown.
     *
     * @type {string}
     * @default null
     */
    width?: string;

    /**
     * Specifies the items displayed in the Format dropdown.
     *
     * @type {ToolbarSubItem[]}
     * @default DEFAULT_FORMAT_ITEMS
     */
    items?: ToolbarSubItem[];

}