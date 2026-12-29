import { ChildProperty, Property, Event, EmitType } from '@syncfusion/ej2-base';
import { ISlashCommandItem, SlashCommandItemSelectArgs } from '../../common/interface';
import { SlashCommandItems } from '../../common/types';

/**
 * Configures the slash command settings of the RichTextEditor.
 */
export class SlashCommandSettings extends ChildProperty<SlashCommandSettings> {
    /**
     * Defines the items to be displayed in the slash command popup.
     *
     * @aspType string[]
     * @default ['Paragraph', 'Heading 1', 'Heading 2', 'Heading 3', 'Heading 4', 'NumberedList', 'BulletList', 'Checklist', 'Blockquote', 'Table', 'Link', 'Image', 'Collapsible Paragraph', 'Collapsible Heading 1', 'Collapsible Heading 2', 'Collapsible Heading 3', 'Collapsible Heading 4', 'Info', 'Warning', 'Error', 'Success', 'Note' ]
     */
    @Property(['Paragraph', 'Emoji', 'Heading 1', 'Heading 2', 'Heading 3', 'Heading 4', 'NumberedList', 'BulletList', 'Checklist', 'Blockquote', 'Table', 'Link', 'Image', 'Collapsible Paragraph', 'Collapsible Heading 1', 'Collapsible Heading 2', 'Collapsible Heading 3', 'Collapsible Heading 4', 'Info', 'Warning', 'Error', 'Success', 'Note' ])
    public items: (SlashCommandItems | ISlashCommandItem)[];

    /**
     * Specifies the width of the slash command popup. Can be defined in pixels, numbers, or percentages.
     * A numeric value is treated as pixels.
     *
     * @type {string | number}
     * @default '300px'
     * @aspType string
     */
    @Property('300px')
    public popupWidth: string | number;

    /**
     * Specifies the height of the slash command popup. Can be defined in pixels, numbers, or percentages.
     * A numeric value is treated as pixels.
     *
     * @type {string | number}
     * @default '320px'
     * @aspType string
     */
    @Property('320px')
    public popupHeight: string | number;

    /**
     * Raised when a slash command item is selected from the slash command popup.
     *
     * Set `args.cancel` to `true` inside the handler to prevent the default
     * command execution. The event args are of type
     * {@link SlashCommandItemSelectArgs}.
     *
     * @event itemSelect
     */
    @Event()
    public itemSelect: EmitType<SlashCommandItemSelectArgs>;
}
