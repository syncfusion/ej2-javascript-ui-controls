import { ChildProperty, Property } from '@syncfusion/ej2-base';
import { LinkQuickToolbarItem, TableQuickToolbarItem, ImageQuickToolbarItem, VideoQuickToolbarItem, AudioQuickToolbarItem, ToolbarItem } from './toolbar.types';

export const DEFAULT_IMAGE_QUICK_TOOLBAR_ITEMS: ImageQuickToolbarItem[] = [
    'AltText',
    'Caption',
    'Align',
    'Display',
    'WrapText',
    'Dimension',
    'Replace',
    'Remove'
];

/**
 * Default video quick toolbar items.
 *
 * @hidden
 */
export const DEFAULT_VIDEO_QUICK_TOOLBAR_ITEMS: VideoQuickToolbarItem[] = [
    'Caption',
    '|',
    'Align',
    'Display',
    'WrapText',
    '|',
    'Dimension',
    'Replace',
    'PlaybackSettings',
    '|',
    'Remove'
];

/**
 * Default audio quick toolbar items.
 *
 * @hidden
 */
export const DEFAULT_AUDIO_QUICK_TOOLBAR_ITEMS: AudioQuickToolbarItem[] = [
    'Caption',
    '|',
    'Align',
    'Display',
    'WrapText',
    '|',
    'Replace',
    'PlaybackSettings',
    '|',
    'Remove'
];

export const DEFAULT_TABLE_QUICK_TOOLBAR_ITEMS: TableQuickToolbarItem[] = [
    'Row',
    'Column',
    '|',
    'CellBackgroundColor',
    'Align',
    'VerticalAlign',
    'Styles',
    '|',
    'Remove'
];

/**
 * Configures the quick toolbar settings of the RichTextEditor.
 */
export class QuickToolbarSettings extends ChildProperty<QuickToolbarSettings> {
    /**
     * Specifies whether the quick toolbar is enabled in the RichTextEditor.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public enable: boolean;

    /**
     * Specifies the toolbar items shown when text is selected.
     * If no items are configured, the text quick toolbar is not rendered.
     *
     * @type {ToolbarItem[]}
     * @default null
     */
    @Property(null)
    public text: ToolbarItem[];

    /**
     * Specifies the toolbar items shown when an image is selected.
     *
     * @type {ImageQuickToolbarItem[]}
     * @default ['AltText', 'Caption', '|', 'Align', 'Display', 'WrapText', '|', 'Dimension', 'Replace', 'Remove']
     */
    @Property(['AltText', 'Caption', '|', 'Align', 'Display', 'WrapText', '|', 'Dimension', 'Replace', 'Remove'])
    public image: ImageQuickToolbarItem[];

    /**
     * Specifies the toolbar items shown when a video is selected.
     *
     * @type {VideoQuickToolbarItem[]}
     * @default ['Caption', '|', 'Align', 'Display', 'WrapText', '|', 'Dimension', 'Replace', 'PlaybackSettings', '|', 'Remove']
     */
    @Property(['Caption', '|', 'Align', 'Display', 'WrapText', '|', 'Dimension', 'Replace', 'PlaybackSettings', '|', 'Remove'])
    public video: VideoQuickToolbarItem[];

    /**
     * Specifies the toolbar items shown when an audio is selected.
     *
     * @type {AudioQuickToolbarItem[]}
     * @default ['Caption', '|', 'Align', 'Display', 'WrapText', '|', 'Replace', 'PlaybackSettings', '|', 'Remove']
     */
    @Property(['Caption', '|', 'Align', 'Display', 'WrapText', '|', 'Replace', 'PlaybackSettings', '|', 'Remove'])
    public audio: AudioQuickToolbarItem[];

    /**
     * Specifies the toolbar items shown when the cursor is inside a link.
     * If no items are configured, the link quick toolbar is not initialized.
     *
     * Default order: Open, Copy, Edit, Remove
     *
     * @type {LinkQuickToolbarItem[]}
     * @default [ 'OpenLink', 'CopyLink', 'EditLink', 'RemoveLink']
     */
    @Property(['Open', 'Copy', 'Edit', 'Remove'])
    public link: LinkQuickToolbarItem[];

    /**
     * Items displayed in the Table Quick Toolbar.
     *
     * The `Row` and `Column` dropdowns host the `Header Row` and
     * `Header Column` switches.
     *
     * @type {TableQuickToolbarItem[]}
     * @default ['Row', 'Column', '|', 'CellBackgroundColor', 'Align', 'VerticalAlign', 'Styles', '|', 'Remove']
     */
    @Property(['Row', 'Column', '|', 'CellBackgroundColor', 'Align', 'VerticalAlign', 'Styles', '|', 'Remove'])
    public table: TableQuickToolbarItem[];

    /**
     * Specifies whether to append the quick toolbar popup to the document body instead of the editor container.
     * Enable this to avoid clipping in containers with constrained width or overflow.
     * Disable it to keep the popup positioned within the editor container.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public enableAppendToBody: boolean;
}
