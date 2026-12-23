import { BaseEventArgs, ChildProperty, EmitType, Event, Property } from '@syncfusion/ej2-base';
import { ToolbarItem, ToolbarType, ToolbarPosition, FontSizeItem, FontFamilyItem, LineHeightItem } from './toolbar.types';
import { ToolbarSubItem } from '../../base/renderer/toolbar-item-config';
import { ToolbarItemModel } from '../../base/renderer/toolbar-item-normalizer';
import { UpdatedToolbarStatusEventArgs } from '../interface';

/**
 * Default font size items for the dropdown.
 */
const DEFAULT_FONT_SIZE_ITEMS: FontSizeItem[] = [
    { text: 'Default', value: 'Default' },
    { text: '8', value: '8px'  },
    { text: '10', value: '10px' },
    { text: '12', value: '12px' },
    { text: '14', value: '14px' },
    { text: '16', value: '16px' },
    { text: '18', value: '18px' },
    { text: '24', value: '24px' }
];

/**
 * Default font family items for the dropdown.
 */
/**
 * Default line height items for the dropdown.
 * Values are the unitless multipliers accepted by the headless editor.
 */
const DEFAULT_LINE_HEIGHT_ITEMS: LineHeightItem[] = [
    { text: 'Default', value: 'Default' },
    { text: '1', value: '1' },
    { text: '1.15', value: '1.15' },
    { text: '1.5', value: '1.5' },
    { text: '2', value: '2' },
    { text: '2.5', value: '2.5' },
    { text: '3', value: '3' }
];

const DEFAULT_FONT_FAMILY_ITEMS: FontFamilyItem[] = [
    { text: 'Default', value: 'Default' },
    { text: 'Arial', value: 'Arial' },
    { text: 'Helvetica', value: 'Helvetica' },
    { text: 'Times New Roman', value: 'Times New Roman' },
    { text: 'Courier New', value: 'Courier New' }
];

/**
 * Default format items for the dropdown.
 */
const DEFAULT_FORMAT_ITEMS: ToolbarSubItem[] = [
    { id: 'Paragraph', text: 'Paragraph', command: 'paragraph' },
    { id: 'Heading 1', text: 'Heading 1', command: 'heading1' },
    { id: 'Heading 2', text: 'Heading 2', command: 'heading2' },
    { id: 'Heading 3', text: 'Heading 3', command: 'heading3' },
    { id: 'Heading 4', text: 'Heading 4', command: 'heading4' }
];

/**
 * Configures the Toolbar settings of the RichTextEditor.
 */
export class ToolbarSettings extends ChildProperty<ToolbarSettings> {
    /**
     * Specifies whether to render the Toolbar in the Editor.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public enable: boolean;

    /**
     * Defines the items displayed in the toolbar.
     *
     * @type {ToolbarItem[]}
     * @default ['Undo', 'Redo', '|', 'Bold', 'Italic', 'Underline', 'Strikethrough', '|', 'Formats', 'Quote', '|', 'NumberFormatList', 'BulletFormatList', '|', 'Link', '|', 'HorizontalLine', 'InlineCode']
     */
    @Property(['Undo', 'Redo', '|', 'Bold', 'Italic', 'Underline', 'Strikethrough', '|', 'Formats', 'Quote', '|', 'NumberFormatList', 'BulletFormatList', '|', 'Link', '|', 'HorizontalLine', 'InlineCode'])
    public items: ToolbarItem[];

    /**
     * Defines the toolbar overflow and layout behavior.
     *
     * @type {ToolbarType}
     * @default 'Auto'
     */
    @Property('Auto')
    public type: ToolbarType;

    /**
     * Defines whether the toolbar is rendered above or below the editor.
     *
     * @type {ToolbarPosition}
     * @default 'Top'
     */
    @Property('Top')
    public position: ToolbarPosition;

    /**
     * Whether the toolbar remains visible while its scroll owner is scrolled.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public enableFloating: boolean;

    /**
     * Non-negative vertical offset, in pixels, applied while floating.
     *
     * @type {number}
     * @default 0
     */
    @Property(0)
    public floatingOffset: number;

    /**
     * Event raised when a toolbar item is clicked in the component.
     *
     * @event itemClicked
     */
    @Event()
    public itemClicked: EmitType<ToolbarItemClickedEventArgs>;

    /**
     * Raised after the toolbar item status (active states, dropdown values, color picker selections)
     * has been synchronized with the current editor selection. This event fires after formatting states
     * are updated to reflect the user's current cursor position or selection in the editor.
     *
     * @event updatedToolbarStatus
     */
    @Event()
    public updatedToolbarStatus: EmitType<UpdatedToolbarStatusEventArgs>;

}

/**
 * Represents the event arguments for a toolbar item click event in the component.
 */
export interface ToolbarItemClickedEventArgs extends BaseEventArgs {
    /**
     * Specifies the toolbar item that was clicked.
     * Represents the model of the toolbar item that triggered the click event.
     *
     * @type {ToolbarItemModel}
     * @default null
     *
     */
    item?: ToolbarItemModel
    /**
     * Specifies the event object associated with the toolbar item click.
     * Represents the underlying event that triggered the click action, providing details about the event.
     *
     * @type {Event}
     * @default null
     *
     */
    event?: Event

    /**
     * Specifies the index of the message data associated with the toolbar item click event.
     * This property is not applicable for header toolbar item click.
     *
     * @type {number}
     * @default -1
     */
    dataIndex?: number
}

/**
 * Font size settings for the editor.
 * Configures the font size dropdown control within the toolbar.
 */
export class FontSize extends ChildProperty<FontSize> {
    /**
     * Specifies the width of the dropdown content area.
     *
     * @type {string}
     * @default null
     */
    @Property(null)
    public width: string;

    /**
     * Specifies the default font size items for the dropdown.
     * Each item includes id, text, command, and typed value payload.
     *
     * @type {FontSizeItem[]}
     * @default DEFAULT_FONT_SIZE_ITEMS
     */
    @Property(DEFAULT_FONT_SIZE_ITEMS)
    public items: FontSizeItem[];

}

/**
 * Line height settings for the editor.
 * Configures the line height dropdown control within the toolbar.
 *
 * Selecting an item applies a unitless CSS `line-height` multiplier to the
 * current text block. Selecting `Default` clears the attribute so the block
 * inherits its stylesheet line height.
 */
export class LineHeight extends ChildProperty<LineHeight> {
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
    @Property(false)
    public supportAllValues: boolean;

    /**
     * Specifies the line height items displayed in the dropdown.
     * Each item includes text, command, and a unitless value payload.
     *
     * @type {LineHeightItem[]}
     * @default DEFAULT_LINE_HEIGHT_ITEMS
     */
    @Property(DEFAULT_LINE_HEIGHT_ITEMS)
    public items: LineHeightItem[];

}

/**
 * Font family settings for the editor.
 * Configures the font family dropdown control within the toolbar.
 */
export class FontFamily extends ChildProperty<FontFamily> {
    /**
     * Specifies the width of the dropdown content area.
     *
     * @type {string}
     * @default null
     */
    @Property(null)
    public width: string;

    /**
     * Specifies the default font family items for the dropdown.
     * Each item includes id, text, command, and typed value payload.
     *
     * @type {FontFamilyItem[]}
     * @default DEFAULT_FONT_FAMILY_ITEMS
     */
    @Property(DEFAULT_FONT_FAMILY_ITEMS)
    public items: FontFamilyItem[];

}

/**
 * Configuration for the Format toolbar item.
 */
export class Format extends ChildProperty<Format> {
    /**
     * Specifies the width of the Format dropdown.
     *
     * @type {string}
     * @default null
     */
    @Property(null)
    public width: string;

    /**
     * Specifies the items displayed in the Format dropdown.
     *
     * @type {ToolbarSubItem[]}
     * @default DEFAULT_FORMAT_ITEMS
     */
    @Property(DEFAULT_FORMAT_ITEMS)
    public items: ToolbarSubItem[];

}
