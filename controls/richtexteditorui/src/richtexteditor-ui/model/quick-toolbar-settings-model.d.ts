import { ChildProperty, Property } from '@syncfusion/ej2-base';import { LinkQuickToolbarItem, TableQuickToolbarItem, ImageQuickToolbarItem, VideoQuickToolbarItem, AudioQuickToolbarItem, ToolbarItem } from './toolbar.types';

/**
 * Interface for a class QuickToolbarSettings
 */
export interface QuickToolbarSettingsModel {

    /**
     * Specifies whether the quick toolbar is enabled in the RichTextEditor.
     *
     * @type {boolean}
     * @default true
     */
    enable?: boolean;

    /**
     * Specifies the toolbar items shown when text is selected.
     * If no items are configured, the text quick toolbar is not rendered.
     *
     * @type {ToolbarItem[]}
     * @default null
     */
    text?: ToolbarItem[];

    /**
     * Specifies the toolbar items shown when an image is selected.
     *
     * @type {ImageQuickToolbarItem[]}
     * @default ['AltText', 'Caption', '|', 'Align', 'Display', 'WrapText', '|', 'Dimension', 'Replace', 'Remove']
     */
    image?: ImageQuickToolbarItem[];

    /**
     * Specifies the toolbar items shown when a video is selected.
     *
     * @type {VideoQuickToolbarItem[]}
     * @default ['Caption', '|', 'Align', 'Display', 'WrapText', '|', 'Dimension', 'Replace', 'PlaybackSettings', '|', 'Remove']
     */
    video?: VideoQuickToolbarItem[];

    /**
     * Specifies the toolbar items shown when an audio is selected.
     *
     * @type {AudioQuickToolbarItem[]}
     * @default ['Caption', '|', 'Align', 'Display', 'WrapText', '|', 'Replace', 'PlaybackSettings', '|', 'Remove']
     */
    audio?: AudioQuickToolbarItem[];

    /**
     * Specifies the toolbar items shown when the cursor is inside a link.
     * If no items are configured, the link quick toolbar is not initialized.
     *
     * Default order: Open, Copy, Edit, Remove
     *
     * @type {LinkQuickToolbarItem[]}
     * @default [ 'OpenLink', 'CopyLink', 'EditLink', 'RemoveLink']
     */
    link?: LinkQuickToolbarItem[];

    /**
     * Items displayed in the Table Quick Toolbar.
     *
     * The `Row` and `Column` dropdowns host the `Header Row` and
     * `Header Column` switches.
     *
     * @type {TableQuickToolbarItem[]}
     * @default ['Row', 'Column', '|', 'CellBackgroundColor', 'Align', 'VerticalAlign', 'Styles', '|', 'Remove']
     */
    table?: TableQuickToolbarItem[];

    /**
     * Specifies whether to append the quick toolbar popup to the document body instead of the editor container.
     * Enable this to avoid clipping in containers with constrained width or overflow.
     * Disable it to keep the popup positioned within the editor container.
     *
     * @type {boolean}
     * @default false
     */
    enableAppendToBody?: boolean;

}