/**
 * Chainable command builder for executing editor commands with type-safe arguments.
 */
import { CommandExecutedEventArgs } from '../common/command-catalog';
import { ImageInsertCommand, ImageUpdateCommand, AudioInsertCommand, AudioUpdateCommand, AudioPlaybackCommand, VideoInsertCommand, VideoUpdateCommand, VideoPlaybackCommand } from '../controller/interface';
import { ListCommand } from '../controller/interface';
import { InsertTablePayload } from '../common/table-payload';
/**
 * Base builder for toggle commands (bold, italic, etc.)
 */
export declare class ToggleCommandBuilder {
    protected editor: any;
    protected commandName: string;
    constructor(editor: any, commandName: string);
    /**
     * Executes the toggle command
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
    /**
     * Execute the command with optional arguments
     *
     * @param {string} command - The command name
     * @param {any} args - Optional command arguments
     * @returns {Promise<CommandExecutedEventArgs>} The outcome of the command.
     */
    protected executeCommand(command: string, args?: any): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for the copyFormat command.
 */
export declare class CopyFormatCommandBuilder extends ToggleCommandBuilder {
    private mode;
    constructor(editor: any, mode: 'once' | 'sticky' | 'none');
    /**
     * Copies the format with the chosen mode.
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for collapsible command
 */
export declare class CollapsibleCommandBuilder extends ToggleCommandBuilder {
    private collapsibleArgs;
    /**
     * Creates a collapsible command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any);
    /**
     * Set trigger type
     *
     * @param {'paragraph' | 'heading'} triggerType - Trigger type
     * @returns {CollapsibleCommandBuilder} - Builder instance
     */
    triggerType(triggerType: 'paragraph' | 'heading'): this;
    /**
     * Set heading level
     *
     * @param {1 | 2 | 3 | 4} level - Heading level
     * @returns {CollapsibleCommandBuilder} - Builder instance
     */
    level(level: 1 | 2 | 3 | 4): this;
    /**
     * Execute the collapsible command
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for link command with chainable URL/text options.
 *
 * Owns the link-command payload assembly and dispatch. The internal link module
 * simply produces the building blocks (operation, href, displayText, target,
 * title) and delegates the final mutation through this builder so all
 * link-related actions route through one entry point.
 */
export declare class LinkCommandBuilder extends ToggleCommandBuilder {
    private linkArgs;
    /** Original mouse/keyboard event to forward through the action pipeline. */
    private sourceEvent?;
    constructor(editor: any);
    /**
     * Set the URL/href for the link. Alias for `href()` to match the
     * public API expected from dialog consumers.
     *
     * @param {string} urlValue - The URL value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    url(urlValue: string): this;
    /**
     * Set the href for the link.
     *
     * @param {string} hrefValue - The href value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    href(hrefValue: string): this;
    /**
     * Set the visible text of the link.
     *
     * @param {string} textValue - The text value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    text(textValue: string): this;
    /**
     * Set the display text of the link. Alias for `text()`.
     *
     * @param {string} displayValue - The display text value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    displayText(displayValue: string): this;
    /**
     * Set the title/tooltip attribute of the link.
     *
     * @param {string | null} titleValue - The title value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    title(titleValue: string | null): this;
    /**
     * Set the link operation mode.
     *
     * Default is `'insert'`. Pass `'edit'` to update an existing link,
     * `'remove'` to unlink a selection, and `'open'` / `'copy'` for the
     * matching Quick Toolbar actions.
     *
     * @param {'insert' | 'edit' | 'remove' | 'open' | 'copy'} operation - The operation type
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    operation(operation: 'insert' | 'edit' | 'remove' | 'open' | 'copy'): this;
    /**
     * Set the target attribute (e.g. `'_blank'`, `'_self'`).
     *
     * @param {string | null} targetValue - The target attribute value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    target(targetValue: '_blank' | '_self' | string | null): this;
    /**
     * Execute the link command and dispatch through the action pipeline.
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for color commands (fontColor, backgroundColor)
 */
export declare class ColorCommandBuilder extends ToggleCommandBuilder {
    private colorArgs;
    /**
     * Creates a color command builder
     *
     * @param {any} editor - The editor instance
     * @param {'fontColor' | 'backgroundColor'} commandName - The command name
     */
    constructor(editor: any, commandName: 'fontColor' | 'backgroundColor');
    /**
     * Set the color value
     *
     * @param {string} colorValue - The color value to set
     * @returns {ColorCommandBuilder} - This builder instance for chaining
     */
    color(colorValue: string): this;
    /**
     * Execute the color command with set options
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for font size command
 */
export declare class FontSizeCommandBuilder extends ToggleCommandBuilder {
    private sizeArgs;
    /**
     * Creates a font size command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any);
    /**
     * Set the font size
     *
     * @param {string} sizeValue - The font size value to set
     * @returns {FontSizeCommandBuilder} - This builder instance for chaining
     */
    size(sizeValue: string): this;
    /**
     * Execute the font size command with set options
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for font family command
 */
export declare class FontFamilyCommandBuilder extends ToggleCommandBuilder {
    private fontArgs;
    /**
     * Creates a font family command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any);
    /**
     * Set the font family name
     *
     * @param {string} fontName - The font family name to set
     * @returns {FontFamilyCommandBuilder} - This builder instance for chaining
     */
    family(fontName: string): this;
    /**
     * Execute the font family command with set options
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for the line height command.
 */
export declare class LineHeightCommandBuilder extends ToggleCommandBuilder {
    private heightArgs;
    /**
     * Creates a line height command builder.
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any);
    /**
     * Set the line height multiplier.
     *
     * @param {string} value - Unitless multiplier (for example `'1.5'`), or `'Default'` to clear
     * @returns {LineHeightCommandBuilder} - This builder instance for chaining
     */
    lineHeight(value: string): this;
    /**
     * Execute the line height command with the configured value.
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for code block command
 */
export declare class CodeBlockCommandBuilder extends ToggleCommandBuilder {
    private codeArgs;
    /**
     * Creates a code block command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any);
    /**
     * Set the code language
     *
     * @param {string} lang - The language code to set
     * @returns {CodeBlockCommandBuilder} - This builder instance for chaining
     */
    language(lang: string): this;
    /**
     * Execute the code block command with set options
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for list commands (numberedList, bulletList)
 */
export declare class ListCommandBuilder extends ToggleCommandBuilder {
    private listArgs;
    /**
     * Creates a list command builder
     *
     * @param {any} editor - The editor instance
     * @param {'numberedList' | 'bulletList'} commandName - The command name
     */
    constructor(editor: any, commandName: 'numberedList' | 'bulletList');
    /**
     * Set list options
     *
     * @param {Partial<ListCommand>} opts - The list command options
     * @returns {ListCommandBuilder} - This builder instance for chaining
     */
    options(opts: Partial<ListCommand>): this;
    /**
     * Execute the list command with set options
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for list style command
 */
export declare class ListStyleCommandBuilder extends ToggleCommandBuilder {
    private styleArgs;
    /**
     * Creates a list style command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any);
    /**
     * Set the list style type
     *
     * @param {string} styleType - The list style type to set
     * @returns {ListStyleCommandBuilder} - This builder instance for chaining
     */
    listType(styleType: string): this;
    /**
     * Execute the list style command with set options
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for checklist command
 */
export declare class ChecklistCommandBuilder extends ToggleCommandBuilder {
    /**
     * Creates a checklist command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any);
    /**
     * Execute the checklist command
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for text alignment command
 */
export declare class AlignmentCommandBuilder extends ToggleCommandBuilder {
    private alignArgs;
    /**
     * Creates an alignment command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any);
    /**
     * Set the text alignment
     *
     * @param {'left' | 'center' | 'right' | 'justify'} alignment - The alignment to set
     * @returns {AlignmentCommandBuilder} - This builder instance for chaining
     */
    align(alignment: 'left' | 'center' | 'right' | 'justify'): this;
    /**
     * Execute the alignment command with set options
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for the callout command. Sets the callout variant (info | warning
 * | error | success | note) before dispatching the toggle to the headless
 * editor.
 */
export declare class CalloutCommandBuilder extends ToggleCommandBuilder {
    private calloutArgs;
    constructor(editor: any);
    /**
     * Set the callout variant.
     *
     * @param {CalloutCommand} variant - The variant to apply. Valid values:
     *                                   `'info' | 'warning' | 'error' | 'success' | 'note'`.
     * @returns {CalloutCommandBuilder} this builder, for chaining.
     */
    callout(variant: 'info' | 'warning' | 'error' | 'success' | 'note'): this;
    /** Execute the callout command with set options.
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
export declare class InsertContentCommandBuilder extends ToggleCommandBuilder {
    private contentArgs;
    constructor(editor: any);
    content(content: string | object): this;
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Builder for horizontal line command
 */
export declare class HorizontalRuleCommandBuilder extends ToggleCommandBuilder {
    constructor(editor: any);
}
/**
 * Chainable builder for table-related editor commands.
 *
 * The builder supports table creation, row and column operations, header
 * toggling, table removal, and table-cell formatting commands.
 *
 * Each command is configured through a chainable method and dispatched when
 * {@link TableCommandBuilder.apply} is called.
 */
export declare class TableCommandBuilder extends ToggleCommandBuilder {
    private tableCommand;
    private tableArgs?;
    /**
     * Creates a table command builder.
     *
     * @param {any} editor - The editor instance used to execute the command.
     */
    constructor(editor: any);
    /**
     * Configures the command and its optional arguments.
     *
     * @param {TableCommand} command - The table command to execute.
     * @param {TableCommandArgs} [args] - Optional arguments for the command.
     * @returns {this} The current builder instance.
     * @private
     */
    private configure;
    /**
     * Configures an insert-table command.
     *
     * @param {InsertTablePayload} payload - The table creation options.
     * @returns {this} The current builder instance.
     */
    insertTable(payload: InsertTablePayload): this;
    /**
     * Configures a command to set the background color of the selected cells.
     *
     * @param {string} color - The background color to apply.
     * @returns {this} The current builder instance.
     */
    cellBackground(color: string): this;
    /**
     * Configures a command to set the vertical alignment of the selected cells.
     *
     * @param {unknown} value - The vertical alignment value.
     * @returns {this} The current builder instance.
     */
    verticalAlign(value: 'top' | 'middle' | 'bottom'): this;
    /**
     * Configures a command to set the horizontal alignment of the selected cells.
     *
     * @param {unknown} value - The horizontal alignment value.
     * @returns {this} The current builder instance.
     */
    horizontalAlign(value: 'left' | 'center' | 'right' | 'justify'): this;
    /**
     * Configures a command to insert a row before the selected row.
     *
     * @returns {this} The current builder instance.
     */
    insertRowBefore(): this;
    /**
     * Configures a command to insert a row after the selected row.
     *
     * @returns {this} The current builder instance.
     */
    insertRowAfter(): this;
    /**
     * Configures a command to delete the selected row.
     *
     * @returns {this} The current builder instance.
     */
    deleteRow(): this;
    /**
     * Configures a command to insert a column to the left of the selected column.
     *
     * @returns {this} The current builder instance.
     */
    insertColumnLeft(): this;
    /**
     * Configures a command to insert a column to the right of the selected column.
     *
     * @returns {this} The current builder instance.
     */
    insertColumnRight(): this;
    /**
     * Configures a command to delete the selected column.
     *
     * @returns {this} The current builder instance.
     */
    deleteColumn(): this;
    /**
     * Configures a command to toggle the header state of the table row.
     *
     * @returns {this} The current builder instance.
     */
    toggleHeaderRow(): this;
    /**
     * Configures a command to toggle the header state of the table column.
     *
     * @returns {this} The current builder instance.
     */
    toggleHeaderColumn(): this;
    /**
     * Configures a command to remove the selected table.
     *
     * @returns {this} The current builder instance.
     */
    remove(): this;
    /**
     * Executes the configured table command.
     *
     * If no command-specific arguments were configured, the command is
     * dispatched without arguments.
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Chainable builder for image-related editor commands.
 *
 * The builder dispatches controller-level image commands. The image plugin
 * translates those commands to the corresponding headless editor command,
 * such as `insertImage`, `updateImage`, or `setImageAlign`.
 */
export declare class ImageCommandBuilder extends ToggleCommandBuilder {
    private imageCommand;
    private imageArgs?;
    /**
     * Creates an image command builder.
     *
     * @param {any} editor - The editor instance used to execute the command.
     */
    constructor(editor: any);
    /**
     * Configures the image command and its optional payload.
     *
     * @param {ImageCommand} command - The image command to execute.
     * @param {ImageCommandArgs} [args] - Optional command payload.
     * @returns {this} The current builder instance.
     * @private
     */
    private configure;
    /**
     * Configures an image insertion command.
     *
     * @param {ImageInsertCommand} payload - The image insertion details.
     * @returns {this} The current builder instance.
     */
    insertImage(payload: ImageInsertCommand): this;
    /**
     * Configures an image update command.
     *
     * @param {ImageUpdateCommand} payload - The image properties to update.
     * @returns {this} The current builder instance.
     */
    updateImage(payload: ImageUpdateCommand): this;
    /**
     * Configures an alt-text update command.
     *
     * @param {string} alt - The alternative text for the selected image.
     * @returns {this} The current builder instance.
     */
    altText(alt: string): this;
    /**
     * Configures the image caption toggle command.
     *
     * @returns {this} The current builder instance.
     */
    caption(): this;
    /**
     * Configures an image alignment command.
     *
     * @param {'left' | 'center' | 'right' | 'none'} align - The image alignment.
     * @returns {this} The current builder instance.
     */
    align(align: 'left' | 'center' | 'right' | 'none'): this;
    /**
     * Configures an image display-mode command.
     *
     * @param {'block' | 'inline'} mode - The image display mode.
     * @returns {this} The current builder instance.
     */
    display(mode: 'block' | 'inline'): this;
    /**
     * Configures an image wrapping command.
     *
     * @param {'left' | 'right' | 'none'} wrap - The image wrapping mode.
     * @returns {this} The current builder instance.
     */
    wrapText(wrap: 'left' | 'right' | 'none'): this;
    /**
     * Configures an image dimension command.
     *
     * @param {number | null} [width] - The image width.
     * @param {number | null} [height] - The image height.
     * @returns {this} The current builder instance.
     */
    dimension(width?: number | null, height?: number | null): this;
    /**
     * Configures an image replacement command.
     *
     * @param {string} src - The replacement image source.
     * @returns {this} The current builder instance.
     */
    replace(src: string): this;
    /**
     * Configures an image removal command.
     *
     * @returns {this} The current builder instance.
     */
    remove(): this;
    /**
     * Executes the configured image command.
     *
     * @returns {void}
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Chainable builder for video-related editor commands.
 *
 * The builder dispatches controller-level video commands. The video plugin
 * translates those commands to the headless editor commands, such as
 * `insertVideo`, `updateVideo`, or `setVideoAlign`.
 *
 * @hidden
 */
export declare class VideoCommandBuilder extends ToggleCommandBuilder {
    private videoCommand;
    private videoArgs?;
    /**
     * Creates a video command builder.
     *
     * @param {any} editor - The editor instance used to execute the command.
     */
    constructor(editor: any);
    private configure;
    /**
     * Configures a video insertion command.
     *
     * @param {VideoInsertCommand} payload - The video insertion details.
     * @returns {this} The current builder instance.
     * @hidden
     */
    insertVideo(payload: VideoInsertCommand): this;
    /**
     * Configures a video update command.
     *
     * @param {VideoUpdateCommand} payload - The video properties to update.
     * @returns {this} The current builder instance.
     * @hidden
     */
    updateVideo(payload: VideoUpdateCommand): this;
    /**
     * Configures the video caption toggle command.
     *
     * @returns {this} The current builder instance.
     * @hidden
     */
    caption(): this;
    /**
     * Configures a video alignment command.
     *
     * @param {'left' | 'center' | 'right' | 'none'} align - The video alignment.
     * @returns {this} The current builder instance.
     * @hidden
     */
    align(align: 'left' | 'center' | 'right' | 'none'): this;
    /**
     * Configures a video display-mode command.
     *
     * @param {'block' | 'inline'} mode - The video display mode.
     * @returns {this} The current builder instance.
     * @hidden
     */
    display(mode: 'block' | 'inline'): this;
    /**
     * Configures a video wrapping command.
     *
     * @param {'left' | 'right' | 'none'} wrap - The video wrapping mode.
     * @returns {this} The current builder instance.
     * @hidden
     */
    wrapText(wrap: 'left' | 'right' | 'none'): this;
    /**
     * Configures a video dimension command.
     *
     * @param {number | null} [width] - The video width.
     * @param {number | null} [height] - The video height.
     * @returns {this} The current builder instance.
     * @hidden
     */
    dimension(width?: number | null, height?: number | null): this;
    /**
     * Configures a video replacement command. Only the source changes.
     *
     * @param {string} src - The replacement video source.
     * @returns {this} The current builder instance.
     * @hidden
     */
    replace(src: string): this;
    /**
     * Configures a video playback settings command. All options are applied in one history step.
     *
     * @param {VideoPlaybackCommand} options - The playback options to apply.
     * @returns {this} The current builder instance.
     * @hidden
     */
    playback(options: VideoPlaybackCommand): this;
    /**
     * Configures a video removal command.
     *
     * @returns {this} The current builder instance.
     * @hidden
     */
    remove(): this;
    /**
     * Executes the configured video command.
     *
     * @returns {void}
     * @hidden
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Chainable builder for audio-related editor commands.
 *
 * The builder dispatches controller-level audio commands. The audio plugin
 * translates those commands to the headless editor commands, such as
 * `insertAudio`, `updateAudio`, or `setAudioAlign`.
 *
 * @hidden
 */
export declare class AudioCommandBuilder extends ToggleCommandBuilder {
    private audioCommand;
    private audioArgs?;
    /**
     * Creates an audio command builder.
     *
     * @param {any} editor - The editor instance used to execute the command.
     */
    constructor(editor: any);
    private configure;
    /**
     * Configures an audio insertion command.
     *
     * @param {AudioInsertCommand} payload - The audio insertion details.
     * @returns {this} The current builder instance.
     * @hidden
     */
    insertAudio(payload: AudioInsertCommand): this;
    /**
     * Configures an audio update command.
     *
     * @param {AudioUpdateCommand} payload - The audio properties to update.
     * @returns {this} The current builder instance.
     * @hidden
     */
    updateAudio(payload: AudioUpdateCommand): this;
    /**
     * Configures the audio caption toggle command.
     *
     * @returns {this} The current builder instance.
     * @hidden
     */
    caption(): this;
    /**
     * Configures an audio alignment command.
     *
     * @param {'left' | 'center' | 'right' | 'none'} align - The audio alignment.
     * @returns {this} The current builder instance.
     * @hidden
     */
    align(align: 'left' | 'center' | 'right' | 'none'): this;
    /**
     * Configures an audio display-mode command.
     *
     * @param {'block' | 'inline'} mode - The audio display mode.
     * @returns {this} The current builder instance.
     * @hidden
     */
    display(mode: 'block' | 'inline'): this;
    /**
     * Configures an audio wrapping command.
     *
     * @param {'left' | 'right' | 'none'} wrap - The audio wrapping mode.
     * @returns {this} The current builder instance.
     * @hidden
     */
    wrapText(wrap: 'left' | 'right' | 'none'): this;
    /**
     * Configures an audio replacement command. Only the source changes.
     *
     * @param {string} src - The replacement audio source.
     * @returns {this} The current builder instance.
     * @hidden
     */
    replace(src: string): this;
    /**
     * Configures an audio playback settings command. All options are applied in one history step.
     *
     * @param {AudioPlaybackCommand} options - The playback options to apply.
     * @returns {this} The current builder instance.
     * @hidden
     */
    playback(options: AudioPlaybackCommand): this;
    /**
     * Configures an audio removal command.
     *
     * @returns {this} The current builder instance.
     * @hidden
     */
    remove(): this;
    /**
     * Executes the configured audio command.
     *
     * @returns {void}
     * @hidden
     */
    apply(): Promise<CommandExecutedEventArgs>;
}
/**
 * Command executor providing chainable builders for all supported commands
 */
export declare class CommandExecutor {
    private editor;
    /**
     * Creates a command executor
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any);
    /**
     * Get a builder for the bold command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    bold(): ToggleCommandBuilder;
    /**
     * Get a builder for the italic command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    italic(): ToggleCommandBuilder;
    /**
     * Get a builder for the underline command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    underline(): ToggleCommandBuilder;
    /**
     * Get a builder for the strikethrough command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    strikethrough(): ToggleCommandBuilder;
    /**
     * Get a builder for the subscript command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    subscript(): ToggleCommandBuilder;
    /**
     * Get a builder for the superscript command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    superscript(): ToggleCommandBuilder;
    /**
     * Get a builder for the lowercase command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    lowercase(): ToggleCommandBuilder;
    /**
     * Get a builder for the uppercase command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    uppercase(): ToggleCommandBuilder;
    /**
     * Get a builder for the undo command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    undo(): ToggleCommandBuilder;
    /**
     * Get a builder for the redo command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    redo(): ToggleCommandBuilder;
    /**
     * Get a builder for the heading1 command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    heading1(): ToggleCommandBuilder;
    /**
     * Get a builder for the heading2 command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    heading2(): ToggleCommandBuilder;
    /**
     * Get a builder for the heading3 command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    heading3(): ToggleCommandBuilder;
    /**
     * Get a builder for the heading4 command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    heading4(): ToggleCommandBuilder;
    /**
     * Get a builder for the paragraph command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    paragraph(): ToggleCommandBuilder;
    /**
     * Get a builder for the collapsible command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    collapsible(): CollapsibleCommandBuilder;
    /**
     * Get a builder for the blockQuote command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    blockQuote(): ToggleCommandBuilder;
    /**
     * Get a builder for the horizontalRule command
     *
     * @returns {HorizontalRuleCommandBuilder} - The horizontal rule command builder
     */
    horizontalRule(): HorizontalRuleCommandBuilder;
    /**
     * Get a builder for the indent command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    indent(): ToggleCommandBuilder;
    /**
     * Get a builder for the outdent command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    outdent(): ToggleCommandBuilder;
    /**
     * Get a builder for the clearFormat command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    clearFormat(): ToggleCommandBuilder;
    /**
     * Get a builder for the copyFormat command. Copies formatting and arms the painter.
     *
     * @param {'once' | 'sticky' | 'none'} mode - Painter mode after copying. Defaults to `once`.
     * @returns {ToggleCommandBuilder} - The command builder
     */
    copyFormat(mode?: 'once' | 'sticky' | 'none'): CopyFormatCommandBuilder;
    /**
     * Get a builder for the pasteFormat command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    pasteFormat(): ToggleCommandBuilder;
    /**
     * Get a builder for the stopFormatPainter command. Keeps the copied format.
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    stopFormatPainter(): ToggleCommandBuilder;
    /**
     * Get a builder for the clearCopiedFormat command. Discards the copied format.
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    clearCopiedFormat(): ToggleCommandBuilder;
    /**
     * Get a builder for the inlineCode command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    inlineCode(): ToggleCommandBuilder;
    /**
     * Get a builder for the link command
     *
     * @returns {LinkCommandBuilder} - The link command builder
     */
    link(): LinkCommandBuilder;
    /**
     * Get a builder for the fontColor command
     *
     * @returns {ColorCommandBuilder} - The color command builder
     */
    fontColor(): ColorCommandBuilder;
    /**
     * Get a builder for the backgroundColor command
     *
     * @returns {ColorCommandBuilder} - The color command builder
     */
    backgroundColor(): ColorCommandBuilder;
    /**
     * Get a builder for the fontSize command
     *
     * @returns {FontSizeCommandBuilder} - The font size command builder
     */
    fontSize(): FontSizeCommandBuilder;
    /**
     * Get a builder for the fontName command
     *
     * @returns {FontFamilyCommandBuilder} - The font family command builder
     */
    fontName(): FontFamilyCommandBuilder;
    /**
     * Get a builder for the line height command.
     *
     * @returns {LineHeightCommandBuilder} - The line height command builder
     */
    lineHeight(): LineHeightCommandBuilder;
    /**
     * Get a builder for the codeBlock command
     *
     * @returns {CodeBlockCommandBuilder} - The code block command builder
     */
    codeBlock(): CodeBlockCommandBuilder;
    /**
     * Get a builder for the numberedList command
     *
     * @returns {ListCommandBuilder} - The list command builder
     */
    numberedList(): ListCommandBuilder;
    /**
     * Get a builder for the bulletList command
     *
     * @returns {ListCommandBuilder} - The list command builder
     */
    bulletList(): ListCommandBuilder;
    /**
     * Get a builder for the setListStyle command
     *
     * @returns {ListStyleCommandBuilder} - The list style command builder
     */
    setListStyle(): ListStyleCommandBuilder;
    /**
     * Get a builder for the toggleTaskList command
     *
     * @returns {ChecklistCommandBuilder} - The task list command builder
     */
    toggleTaskList(): ChecklistCommandBuilder;
    /**
     * Get a builder for the setTextAlign command
     *
     * @returns {AlignmentCommandBuilder} - The alignment command builder
     */
    setTextAlign(): AlignmentCommandBuilder;
    /**
     * Get a builder for the callout command.
     *
     * @returns {CalloutCommandBuilder} the callout command builder.
     */
    callout(): CalloutCommandBuilder;
    /**
     * Gets a builder for table-related commands.
     *
     * @returns {TableCommandBuilder} The table command builder.
     */
    table(): TableCommandBuilder;
    /**
     * Gets a builder for image-related commands.
     *
     * @returns {ImageCommandBuilder} The image command builder.
     */
    image(): ImageCommandBuilder;
    /**
     * Gets a builder for video-related commands.
     *
     * @returns {VideoCommandBuilder} The video command builder.
     */
    video(): VideoCommandBuilder;
    /**
     * Gets a builder for audio-related commands.
     *
     * @returns {AudioCommandBuilder} The audio command builder.
     */
    audio(): AudioCommandBuilder;
    insertContent(): InsertContentCommandBuilder;
}
