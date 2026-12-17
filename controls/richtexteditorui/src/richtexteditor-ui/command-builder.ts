/**
 * Chainable command builder for executing editor commands with type-safe arguments.
 */

import { EditorController } from '../controller/editor-controller';
import { CommandExecutedEventArgs, CommandName } from '../common/command-catalog';
import { ToggleCollapsiblePayload } from '@syncfusion/ej2-headless-editor/src/extensions/collapsible';
import {
    ImageCommand,
    ImageCommandArgs,
    ImageInsertCommand,
    ImageUpdateCommand,
    AudioCommand,
    AudioCommandArgs,
    AudioInsertCommand,
    AudioUpdateCommand,
    AudioPlaybackCommand,
    VideoCommand,
    VideoCommandArgs,
    VideoInsertCommand,
    VideoUpdateCommand,
    VideoPlaybackCommand,
    InsertContentCommand,
    TableCommand,
    TableCommandArgs
} from '../controller/interface';
import {
    LinkCommand,
    ColorCommand,
    FontSizeCommand,
    FontFamilyCommand,
    LineHeightCommand,
    CodeBlockCommand,
    ListCommand,
    ListStyleTypeCommand,
    AlignmentCommand,
    CalloutCommand
} from '../controller/interface';
import { InsertTablePayload } from '../common/table-payload';

/**
 * Base builder for toggle commands (bold, italic, etc.)
 */
export class ToggleCommandBuilder {
    protected editor: any;
    protected commandName: string;

    constructor(editor: any, commandName: string) {
        this.editor = editor;
        this.commandName = commandName;
    }

    /**
     * Executes the toggle command
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand(this.commandName, undefined);
    }

    /**
     * Execute the command with optional arguments
     *
     * @param {string} command - The command name
     * @param {any} args - Optional command arguments
     * @returns {Promise<CommandExecutedEventArgs>} The outcome of the command.
     */
    protected executeCommand(command: string, args?: any): Promise<CommandExecutedEventArgs> {
        const controller: EditorController = (this.editor as any).editorController;
        return controller.run(this.editor, { command: command as CommandName, value: args, source: 'api' });
    }
}

/**
 * Builder for the copyFormat command.
 */
export class CopyFormatCommandBuilder extends ToggleCommandBuilder {
    private mode: 'once' | 'sticky' | 'none';

    constructor(editor: any, mode: 'once' | 'sticky' | 'none') {
        super(editor, 'copyFormat');
        this.mode = mode;
    }

    /**
     * Copies the format with the chosen mode.
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand('copyFormat', { mode: this.mode });
    }
}

/**
 * Builder for collapsible command
 */
export class CollapsibleCommandBuilder extends ToggleCommandBuilder {
    private collapsibleArgs: ToggleCollapsiblePayload = {
        triggerType: 'paragraph'
    };

    /**
     * Creates a collapsible command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any) {
        super(editor, 'collapsible');
    }

    /**
     * Set trigger type
     *
     * @param {'paragraph' | 'heading'} triggerType - Trigger type
     * @returns {CollapsibleCommandBuilder} - Builder instance
     */
    public triggerType(triggerType: 'paragraph' | 'heading'): this {
        this.collapsibleArgs.triggerType = triggerType;
        return this;
    }

    /**
     * Set heading level
     *
     * @param {1 | 2 | 3 | 4} level - Heading level
     * @returns {CollapsibleCommandBuilder} - Builder instance
     */
    public level(level: 1 | 2 | 3 | 4): this {
        this.collapsibleArgs.level = level;
        return this;
    }

    /**
     * Execute the collapsible command
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand('collapsible', this.collapsibleArgs);
    }
}

/**
 * Builder for link command with chainable URL/text options.
 *
 * Owns the link-command payload assembly and dispatch. The internal link module
 * simply produces the building blocks (operation, href, displayText, target,
 * title) and delegates the final mutation through this builder so all
 * link-related actions route through one entry point.
 */
export class LinkCommandBuilder extends ToggleCommandBuilder {
    private linkArgs: Partial<{
        operation: 'insert' | 'edit' | 'remove' | 'open' | 'copy';
        url?: string;
        href?: string;
        text?: string;
        displayText?: string;
        title?: string | null;
        target?: string | null;
        rel?: string | null;
    }> = { operation: 'insert' };
    /** Original mouse/keyboard event to forward through the action pipeline. */
    private sourceEvent?: MouseEvent | KeyboardEvent;

    constructor(editor: any) {
        super(editor, 'link');
    }

    /**
     * Set the URL/href for the link. Alias for `href()` to match the
     * public API expected from dialog consumers.
     *
     * @param {string} urlValue - The URL value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    public url(urlValue: string): this {
        this.linkArgs.href = urlValue;
        this.linkArgs.url = urlValue;
        return this;
    }

    /**
     * Set the href for the link.
     *
     * @param {string} hrefValue - The href value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    public href(hrefValue: string): this {
        this.linkArgs.href = hrefValue;
        return this;
    }

    /**
     * Set the visible text of the link.
     *
     * @param {string} textValue - The text value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    public text(textValue: string): this {
        this.linkArgs.text = textValue;
        return this;
    }

    /**
     * Set the display text of the link. Alias for `text()`.
     *
     * @param {string} displayValue - The display text value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    public displayText(displayValue: string): this {
        this.linkArgs.displayText = displayValue;
        return this;
    }

    /**
     * Set the title/tooltip attribute of the link.
     *
     * @param {string | null} titleValue - The title value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    public title(titleValue: string | null): this {
        this.linkArgs.title = titleValue;
        return this;
    }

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
    public operation(operation: 'insert' | 'edit' | 'remove' | 'open' | 'copy'): this {
        this.linkArgs.operation = operation;
        return this;
    }

    /**
     * Set the target attribute (e.g. `'_blank'`, `'_self'`).
     *
     * @param {string | null} targetValue - The target attribute value to set
     * @returns {LinkCommandBuilder} - This builder instance for chaining
     */
    public target(targetValue: '_blank' | '_self' | string | null): this {
        this.linkArgs.target = targetValue;
        return this;
    }

    /**
     * Execute the link command and dispatch through the action pipeline.
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        const value: LinkCommand = this.linkArgs as LinkCommand;
        return this.executeCommand('link', value);
    }
}

/**
 * Builder for color commands (fontColor, backgroundColor)
 */
export class ColorCommandBuilder extends ToggleCommandBuilder {
    private colorArgs: ColorCommand = { color: '' };

    /**
     * Creates a color command builder
     *
     * @param {any} editor - The editor instance
     * @param {'fontColor' | 'backgroundColor'} commandName - The command name
     */
    constructor(editor: any, commandName: 'fontColor' | 'backgroundColor') {
        super(editor, commandName);
    }

    /**
     * Set the color value
     *
     * @param {string} colorValue - The color value to set
     * @returns {ColorCommandBuilder} - This builder instance for chaining
     */
    public color(colorValue: string): this {
        this.colorArgs.color = colorValue;
        return this;
    }

    /**
     * Execute the color command with set options
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand(this.commandName, this.colorArgs);
    }
}

/**
 * Builder for font size command
 */
export class FontSizeCommandBuilder extends ToggleCommandBuilder {
    private sizeArgs: FontSizeCommand = { size: '' };

    /**
     * Creates a font size command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any) {
        super(editor, 'fontSize');
    }

    /**
     * Set the font size
     *
     * @param {string} sizeValue - The font size value to set
     * @returns {FontSizeCommandBuilder} - This builder instance for chaining
     */
    public size(sizeValue: string): this {
        this.sizeArgs.size = sizeValue;
        return this;
    }

    /**
     * Execute the font size command with set options
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand('setFontSize', this.sizeArgs);
    }
}

/**
 * Builder for font family command
 */
export class FontFamilyCommandBuilder extends ToggleCommandBuilder {
    private fontArgs: FontFamilyCommand = { family: '' };

    /**
     * Creates a font family command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any) {
        super(editor, 'fontName');
    }

    /**
     * Set the font family name
     *
     * @param {string} fontName - The font family name to set
     * @returns {FontFamilyCommandBuilder} - This builder instance for chaining
     */
    public family(fontName: string): this {
        this.fontArgs.family = fontName;
        return this;
    }

    /**
     * Execute the font family command with set options
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand('setFontFamily', this.fontArgs);
    }
}

/**
 * Builder for the line height command.
 */
export class LineHeightCommandBuilder extends ToggleCommandBuilder {
    private heightArgs: LineHeightCommand = { lineHeight: '' };

    /**
     * Creates a line height command builder.
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any) {
        super(editor, 'lineHeight');
    }

    /**
     * Set the line height multiplier.
     *
     * @param {string} value - Unitless multiplier (for example `'1.5'`), or `'Default'` to clear
     * @returns {LineHeightCommandBuilder} - This builder instance for chaining
     */
    public lineHeight(value: string): this {
        this.heightArgs.lineHeight = value;
        return this;
    }

    /**
     * Execute the line height command with the configured value.
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand('setLineHeight', this.heightArgs);
    }
}

/**
 * Builder for code block command
 */
export class CodeBlockCommandBuilder extends ToggleCommandBuilder {
    private codeArgs: CodeBlockCommand = { language: '' };

    /**
     * Creates a code block command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any) {
        super(editor, 'codeBlock');
    }

    /**
     * Set the code language
     *
     * @param {string} lang - The language code to set
     * @returns {CodeBlockCommandBuilder} - This builder instance for chaining
     */
    public language(lang: string): this {
        this.codeArgs.language = lang;
        return this;
    }

    /**
     * Execute the code block command with set options
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand('codeBlock', this.codeArgs);
    }
}

/**
 * Builder for list commands (numberedList, bulletList)
 */
export class ListCommandBuilder extends ToggleCommandBuilder {
    private listArgs: ListCommand = {};

    /**
     * Creates a list command builder
     *
     * @param {any} editor - The editor instance
     * @param {'numberedList' | 'bulletList'} commandName - The command name
     */
    constructor(editor: any, commandName: 'numberedList' | 'bulletList') {
        super(editor, commandName);
    }

    /**
     * Set list options
     *
     * @param {Partial<ListCommand>} opts - The list command options
     * @returns {ListCommandBuilder} - This builder instance for chaining
     */
    public options(opts: Partial<ListCommand>): this {
        this.listArgs = { ...this.listArgs, ...opts };
        return this;
    }

    /**
     * Execute the list command with set options
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand(this.commandName, this.listArgs);
    }
}

/**
 * Builder for list style command
 */
export class ListStyleCommandBuilder extends ToggleCommandBuilder {
    private styleArgs: ListStyleTypeCommand = { listType: 'none' };

    /**
     * Creates a list style command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any) {
        super(editor, 'setListStyle');
    }

    /**
     * Set the list style type
     *
     * @param {string} styleType - The list style type to set
     * @returns {ListStyleCommandBuilder} - This builder instance for chaining
     */
    public listType(styleType: string): this {
        (this.styleArgs as any).listType = styleType;
        return this;
    }

    /**
     * Execute the list style command with set options
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand('setListStyle', this.styleArgs);
    }
}
/**
 * Builder for checklist command
 */
export class ChecklistCommandBuilder extends ToggleCommandBuilder {

    /**
     * Creates a checklist command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any) {
        super(editor, 'checklist');
    }

    /**
     * Execute the checklist command
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand(this.commandName);
    }
}

/**
 * Builder for text alignment command
 */
export class AlignmentCommandBuilder extends ToggleCommandBuilder {
    private alignArgs: AlignmentCommand = { align: 'left' };

    /**
     * Creates an alignment command builder
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any) {
        super(editor, 'setTextAlign');
    }

    /**
     * Set the text alignment
     *
     * @param {'left' | 'center' | 'right' | 'justify'} alignment - The alignment to set
     * @returns {AlignmentCommandBuilder} - This builder instance for chaining
     */
    public align(alignment: 'left' | 'center' | 'right' | 'justify'): this {
        this.alignArgs.align = alignment;
        return this;
    }

    /**
     * Execute the alignment command with set options
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand('setTextAlign', this.alignArgs);
    }
}

/**
 * Builder for the callout command. Sets the callout variant (info | warning
 * | error | success | note) before dispatching the toggle to the headless
 * editor.
 */
export class CalloutCommandBuilder extends ToggleCommandBuilder {
    private calloutArgs: CalloutCommand = {callout: 'info'};

    constructor(editor: any) {
        super(editor, 'callout');
    }

    /**
     * Set the callout variant.
     *
     * @param {CalloutCommand} variant - The variant to apply. Valid values:
     *                                   `'info' | 'warning' | 'error' | 'success' | 'note'`.
     * @returns {CalloutCommandBuilder} this builder, for chaining.
     */
    public callout(variant: 'info' | 'warning' | 'error' | 'success' | 'note'): this {
        this.calloutArgs.callout = variant;
        return this;
    }

    /** Execute the callout command with set options.
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand('callout', this.calloutArgs);
    }
}

export class InsertContentCommandBuilder extends ToggleCommandBuilder {
    private contentArgs: InsertContentCommand = { content: '' };

    constructor(editor: any) {
        super(editor, 'insertContent');
    }

    // Sets the content to insert.
    public content(content: string | object): this {
        this.contentArgs.content = content;
        return this;
    }

    // Executes the insert content command.
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand('insertContent', this.contentArgs);
    }
}

/**
 * Builder for horizontal line command
 */
export class HorizontalRuleCommandBuilder extends ToggleCommandBuilder {
    constructor(editor: any) {
        super(editor, 'horizontalRule');
    }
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
export class TableCommandBuilder extends ToggleCommandBuilder {
    private tableCommand: TableCommand = 'insertTable';
    private tableArgs?: TableCommandArgs;

    /**
     * Creates a table command builder.
     *
     * @param {any} editor - The editor instance used to execute the command.
     */
    constructor(editor: any) {
        super(editor, 'table');
    }

    /**
     * Configures the command and its optional arguments.
     *
     * @param {TableCommand} command - The table command to execute.
     * @param {TableCommandArgs} [args] - Optional arguments for the command.
     * @returns {this} The current builder instance.
     * @private
     */
    private configure(command: TableCommand, args?: TableCommandArgs): this {
        this.tableCommand = command;
        this.tableArgs = args;
        return this;
    }

    /**
     * Configures an insert-table command.
     *
     * @param {InsertTablePayload} payload - The table creation options.
     * @returns {this} The current builder instance.
     */
    public insertTable(payload: InsertTablePayload): this {
        return this.configure('insertTable', payload);
    }

    /**
     * Configures a command to set the background color of the selected cells.
     *
     * @param {string} color - The background color to apply.
     * @returns {this} The current builder instance.
     */
    public cellBackground(color: string): this {
        return this.configure('tableCellBackground', { color });
    }

    /**
     * Configures a command to set the vertical alignment of the selected cells.
     *
     * @param {unknown} value - The vertical alignment value.
     * @returns {this} The current builder instance.
     */
    public verticalAlign(value: 'top' | 'middle' | 'bottom'): this {
        return this.configure(
            'setTableCellVerticalAlign',
            { attribute: 'verticalAlign', value }
        );
    }

    /**
     * Configures a command to set the horizontal alignment of the selected cells.
     *
     * @param {unknown} value - The horizontal alignment value.
     * @returns {this} The current builder instance.
     */
    public horizontalAlign(
        value: 'left' | 'center' | 'right' | 'justify'
    ): this {
        return this.configure(
            'setTableCellHorizontalAlign', { attribute: 'align', value }
        );
    }

    /**
     * Configures a command to insert a row before the selected row.
     *
     * @returns {this} The current builder instance.
     */
    public insertRowBefore(): this {
        return this.configure('insertRowBefore');
    }

    /**
     * Configures a command to insert a row after the selected row.
     *
     * @returns {this} The current builder instance.
     */
    public insertRowAfter(): this {
        return this.configure('insertRowAfter');
    }

    /**
     * Configures a command to delete the selected row.
     *
     * @returns {this} The current builder instance.
     */
    public deleteRow(): this {
        return this.configure('deleteRow');
    }

    /**
     * Configures a command to insert a column to the left of the selected column.
     *
     * @returns {this} The current builder instance.
     */
    public insertColumnLeft(): this {
        return this.configure('insertColumnBefore');
    }

    /**
     * Configures a command to insert a column to the right of the selected column.
     *
     * @returns {this} The current builder instance.
     */
    public insertColumnRight(): this {
        return this.configure('insertColumnAfter');
    }

    /**
     * Configures a command to delete the selected column.
     *
     * @returns {this} The current builder instance.
     */
    public deleteColumn(): this {
        return this.configure('deleteColumn');
    }

    /**
     * Configures a command to toggle the header state of the table row.
     *
     * @returns {this} The current builder instance.
     */
    public toggleHeaderRow(): this {
        return this.configure('toggleHeaderRow');
    }

    /**
     * Configures a command to toggle the header state of the table column.
     *
     * @returns {this} The current builder instance.
     */
    public toggleHeaderColumn(): this {
        return this.configure('toggleHeaderColumn');
    }

    /**
     * Configures a command to remove the selected table.
     *
     * @returns {this} The current builder instance.
     */
    public remove(): this {
        return this.configure('deleteTable');
    }

    /**
     * Executes the configured table command.
     *
     * If no command-specific arguments were configured, the command is
     * dispatched without arguments.
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand(this.tableCommand, this.tableArgs);
    }
}

/**
 * Chainable builder for image-related editor commands.
 *
 * The builder dispatches controller-level image commands. The image plugin
 * translates those commands to the corresponding headless editor command,
 * such as `insertImage`, `updateImage`, or `setImageAlign`.
 */
export class ImageCommandBuilder extends ToggleCommandBuilder {
    private imageCommand: ImageCommand = 'imageInsert';
    private imageArgs?: ImageCommandArgs;

    /**
     * Creates an image command builder.
     *
     * @param {any} editor - The editor instance used to execute the command.
     */
    constructor(editor: any) {
        super(editor, 'image');
    }

    /**
     * Configures the image command and its optional payload.
     *
     * @param {ImageCommand} command - The image command to execute.
     * @param {ImageCommandArgs} [args] - Optional command payload.
     * @returns {this} The current builder instance.
     * @private
     */
    private configure(command: ImageCommand, args?: ImageCommandArgs): this {
        this.imageCommand = command;
        this.imageArgs = args;
        return this;
    }

    /**
     * Configures an image insertion command.
     *
     * @param {ImageInsertCommand} payload - The image insertion details.
     * @returns {this} The current builder instance.
     */
    public insertImage(payload: ImageInsertCommand): this {
        return this.configure('imageInsert', payload);
    }

    /**
     * Configures an image update command.
     *
     * @param {ImageUpdateCommand} payload - The image properties to update.
     * @returns {this} The current builder instance.
     */
    public updateImage(payload: ImageUpdateCommand): this {
        return this.configure('imageUpdate', payload);
    }

    /**
     * Configures an alt-text update command.
     *
     * @param {string} alt - The alternative text for the selected image.
     * @returns {this} The current builder instance.
     */
    public altText(alt: string): this {
        return this.configure('altText', { alt });
    }

    /**
     * Configures the image caption toggle command.
     *
     * @returns {this} The current builder instance.
     */
    public caption(): this {
        return this.configure('caption');
    }

    /**
     * Configures an image alignment command.
     *
     * @param {'left' | 'center' | 'right' | 'none'} align - The image alignment.
     * @returns {this} The current builder instance.
     */
    public align(align: 'left' | 'center' | 'right' | 'none'): this {
        return this.configure('alignImage', { value: align });
    }

    /**
     * Configures an image display-mode command.
     *
     * @param {'block' | 'inline'} mode - The image display mode.
     * @returns {this} The current builder instance.
     */
    public display(mode: 'block' | 'inline'): this {
        return this.configure('displayImage', { mode });
    }

    /**
     * Configures an image wrapping command.
     *
     * @param {'left' | 'right' | 'none'} wrap - The image wrapping mode.
     * @returns {this} The current builder instance.
     */
    public wrapText(wrap: 'left' | 'right' | 'none'): this {
        return this.configure('wrapTextImage', { value: wrap });
    }

    /**
     * Configures an image dimension command.
     *
     * @param {number | null} [width] - The image width.
     * @param {number | null} [height] - The image height.
     * @returns {this} The current builder instance.
     */
    public dimension(width?: number | null, height?: number | null): this {
        return this.configure('dimensionImage', { width, height });
    }

    /**
     * Configures an image replacement command.
     *
     * @param {string} src - The replacement image source.
     * @returns {this} The current builder instance.
     */
    public replace(src: string): this {
        return this.configure('replaceImage', { src });
    }

    /**
     * Configures an image removal command.
     *
     * @returns {this} The current builder instance.
     */
    public remove(): this {
        return this.configure('removeImage');
    }

    /**
     * Executes the configured image command.
     *
     * @returns {void}
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand(this.imageCommand, this.imageArgs);
    }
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
export class VideoCommandBuilder extends ToggleCommandBuilder {
    private videoCommand: VideoCommand = 'videoInsert';
    private videoArgs?: VideoCommandArgs;

    /**
     * Creates a video command builder.
     *
     * @param {any} editor - The editor instance used to execute the command.
     */
    constructor(editor: any) {
        super(editor, 'video');
    }

    private configure(command: VideoCommand, args?: VideoCommandArgs): this {
        this.videoCommand = command;
        this.videoArgs = args;
        return this;
    }

    /**
     * Configures a video insertion command.
     *
     * @param {VideoInsertCommand} payload - The video insertion details.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public insertVideo(payload: VideoInsertCommand): this {
        return this.configure('videoInsert', payload);
    }

    /**
     * Configures a video update command.
     *
     * @param {VideoUpdateCommand} payload - The video properties to update.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public updateVideo(payload: VideoUpdateCommand): this {
        return this.configure('videoUpdate', payload);
    }

    /**
     * Configures the video caption toggle command.
     *
     * @returns {this} The current builder instance.
     * @hidden
     */
    public caption(): this {
        return this.configure('captionVideo');
    }

    /**
     * Configures a video alignment command.
     *
     * @param {'left' | 'center' | 'right' | 'none'} align - The video alignment.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public align(align: 'left' | 'center' | 'right' | 'none'): this {
        return this.configure('alignVideo', { value: align });
    }

    /**
     * Configures a video display-mode command.
     *
     * @param {'block' | 'inline'} mode - The video display mode.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public display(mode: 'block' | 'inline'): this {
        return this.configure('displayVideo', { mode });
    }

    /**
     * Configures a video wrapping command.
     *
     * @param {'left' | 'right' | 'none'} wrap - The video wrapping mode.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public wrapText(wrap: 'left' | 'right' | 'none'): this {
        return this.configure('wrapTextVideo', { value: wrap });
    }

    /**
     * Configures a video dimension command.
     *
     * @param {number | null} [width] - The video width.
     * @param {number | null} [height] - The video height.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public dimension(width?: number | null, height?: number | null): this {
        return this.configure('dimensionVideo', { width, height });
    }

    /**
     * Configures a video replacement command. Only the source changes.
     *
     * @param {string} src - The replacement video source.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public replace(src: string): this {
        return this.configure('replaceVideo', { src });
    }

    /**
     * Configures a video playback settings command. All options are applied in one history step.
     *
     * @param {VideoPlaybackCommand} options - The playback options to apply.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public playback(options: VideoPlaybackCommand): this {
        return this.configure('playbackVideo', options);
    }

    /**
     * Configures a video removal command.
     *
     * @returns {this} The current builder instance.
     * @hidden
     */
    public remove(): this {
        return this.configure('removeVideo');
    }

    /**
     * Executes the configured video command.
     *
     * @returns {void}
     * @hidden
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand(this.videoCommand, this.videoArgs);
    }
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
export class AudioCommandBuilder extends ToggleCommandBuilder {
    private audioCommand: AudioCommand = 'audioInsert';
    private audioArgs?: AudioCommandArgs;

    /**
     * Creates an audio command builder.
     *
     * @param {any} editor - The editor instance used to execute the command.
     */
    constructor(editor: any) {
        super(editor, 'audio');
    }

    private configure(command: AudioCommand, args?: AudioCommandArgs): this {
        this.audioCommand = command;
        this.audioArgs = args;
        return this;
    }

    /**
     * Configures an audio insertion command.
     *
     * @param {AudioInsertCommand} payload - The audio insertion details.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public insertAudio(payload: AudioInsertCommand): this {
        return this.configure('audioInsert', payload);
    }

    /**
     * Configures an audio update command.
     *
     * @param {AudioUpdateCommand} payload - The audio properties to update.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public updateAudio(payload: AudioUpdateCommand): this {
        return this.configure('audioUpdate', payload);
    }

    /**
     * Configures the audio caption toggle command.
     *
     * @returns {this} The current builder instance.
     * @hidden
     */
    public caption(): this {
        return this.configure('captionAudio');
    }

    /**
     * Configures an audio alignment command.
     *
     * @param {'left' | 'center' | 'right' | 'none'} align - The audio alignment.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public align(align: 'left' | 'center' | 'right' | 'none'): this {
        return this.configure('alignAudio', { value: align });
    }

    /**
     * Configures an audio display-mode command.
     *
     * @param {'block' | 'inline'} mode - The audio display mode.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public display(mode: 'block' | 'inline'): this {
        return this.configure('displayAudio', { mode });
    }

    /**
     * Configures an audio wrapping command.
     *
     * @param {'left' | 'right' | 'none'} wrap - The audio wrapping mode.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public wrapText(wrap: 'left' | 'right' | 'none'): this {
        return this.configure('wrapTextAudio', { value: wrap });
    }

    /**
     * Configures an audio replacement command. Only the source changes.
     *
     * @param {string} src - The replacement audio source.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public replace(src: string): this {
        return this.configure('replaceAudio', { src });
    }

    /**
     * Configures an audio playback settings command. All options are applied in one history step.
     *
     * @param {AudioPlaybackCommand} options - The playback options to apply.
     * @returns {this} The current builder instance.
     * @hidden
     */
    public playback(options: AudioPlaybackCommand): this {
        return this.configure('playbackAudio', options);
    }

    /**
     * Configures an audio removal command.
     *
     * @returns {this} The current builder instance.
     * @hidden
     */
    public remove(): this {
        return this.configure('removeAudio');
    }

    /**
     * Executes the configured audio command.
     *
     * @returns {void}
     * @hidden
     */
    public apply(): Promise<CommandExecutedEventArgs> {
        return this.executeCommand(this.audioCommand, this.audioArgs);
    }
}

/**
 * Command executor providing chainable builders for all supported commands
 */
export class CommandExecutor {
    private editor: any;

    /**
     * Creates a command executor
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any) {
        this.editor = editor;
    }

    /**
     * Get a builder for the bold command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public bold(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'bold');
    }

    /**
     * Get a builder for the italic command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public italic(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'italic');
    }

    /**
     * Get a builder for the underline command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public underline(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'underline');
    }

    /**
     * Get a builder for the strikethrough command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public strikethrough(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'strikethrough');
    }

    /**
     * Get a builder for the subscript command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public subscript(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'subscript');
    }

    /**
     * Get a builder for the superscript command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public superscript(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'superscript');
    }

    /**
     * Get a builder for the lowercase command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public lowercase(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'lowercase');
    }

    /**
     * Get a builder for the uppercase command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public uppercase(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'uppercase');
    }

    /**
     * Get a builder for the undo command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public undo(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'undo');
    }

    /**
     * Get a builder for the redo command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public redo(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'redo');
    }

    /**
     * Get a builder for the heading1 command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public heading1(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'heading1');
    }

    /**
     * Get a builder for the heading2 command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public heading2(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'heading2');
    }

    /**
     * Get a builder for the heading3 command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public heading3(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'heading3');
    }

    /**
     * Get a builder for the heading4 command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public heading4(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'heading4');
    }

    /**
     * Get a builder for the paragraph command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public paragraph(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'paragraph');
    }
    /**
     * Get a builder for the collapsible command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public collapsible(): CollapsibleCommandBuilder {
        return new CollapsibleCommandBuilder(this.editor);
    }

    /**
     * Get a builder for the blockQuote command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public blockQuote(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'blockQuote');
    }

    /**
     * Get a builder for the horizontalRule command
     *
     * @returns {HorizontalRuleCommandBuilder} - The horizontal rule command builder
     */
    public horizontalRule(): HorizontalRuleCommandBuilder {
        return new HorizontalRuleCommandBuilder(this.editor);
    }

    /**
     * Get a builder for the indent command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public indent(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'indent');
    }

    /**
     * Get a builder for the outdent command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public outdent(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'outdent');
    }

    /**
     * Get a builder for the clearFormat command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public clearFormat(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'clearFormat');
    }

    /**
     * Get a builder for the copyFormat command. Copies formatting and arms the painter.
     *
     * @param {'once' | 'sticky' | 'none'} mode - Painter mode after copying. Defaults to `once`.
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public copyFormat(mode: 'once' | 'sticky' | 'none' = 'once'): CopyFormatCommandBuilder {
        return new CopyFormatCommandBuilder(this.editor, mode);
    }

    /**
     * Get a builder for the pasteFormat command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public pasteFormat(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'pasteFormat');
    }

    /**
     * Get a builder for the stopFormatPainter command. Keeps the copied format.
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public stopFormatPainter(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'stopFormatPainter');
    }

    /**
     * Get a builder for the clearCopiedFormat command. Discards the copied format.
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public clearCopiedFormat(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'clearCopiedFormat');
    }

    /**
     * Get a builder for the inlineCode command
     *
     * @returns {ToggleCommandBuilder} - The command builder
     */
    public inlineCode(): ToggleCommandBuilder {
        return new ToggleCommandBuilder(this.editor, 'inlineCode');
    }

    /**
     * Get a builder for the link command
     *
     * @returns {LinkCommandBuilder} - The link command builder
     */
    public link(): LinkCommandBuilder {
        return new LinkCommandBuilder(this.editor);
    }

    /**
     * Get a builder for the fontColor command
     *
     * @returns {ColorCommandBuilder} - The color command builder
     */
    public fontColor(): ColorCommandBuilder {
        return new ColorCommandBuilder(this.editor, 'fontColor');
    }

    /**
     * Get a builder for the backgroundColor command
     *
     * @returns {ColorCommandBuilder} - The color command builder
     */
    public backgroundColor(): ColorCommandBuilder {
        return new ColorCommandBuilder(this.editor, 'backgroundColor');
    }

    /**
     * Get a builder for the fontSize command
     *
     * @returns {FontSizeCommandBuilder} - The font size command builder
     */
    public fontSize(): FontSizeCommandBuilder {
        return new FontSizeCommandBuilder(this.editor);
    }

    /**
     * Get a builder for the fontName command
     *
     * @returns {FontFamilyCommandBuilder} - The font family command builder
     */
    public fontName(): FontFamilyCommandBuilder {
        return new FontFamilyCommandBuilder(this.editor);
    }

    /**
     * Get a builder for the line height command.
     *
     * @returns {LineHeightCommandBuilder} - The line height command builder
     */
    public lineHeight(): LineHeightCommandBuilder {
        return new LineHeightCommandBuilder(this.editor);
    }

    /**
     * Get a builder for the codeBlock command
     *
     * @returns {CodeBlockCommandBuilder} - The code block command builder
     */
    public codeBlock(): CodeBlockCommandBuilder {
        return new CodeBlockCommandBuilder(this.editor);
    }

    /**
     * Get a builder for the numberedList command
     *
     * @returns {ListCommandBuilder} - The list command builder
     */
    public numberedList(): ListCommandBuilder {
        return new ListCommandBuilder(this.editor, 'numberedList');
    }

    /**
     * Get a builder for the bulletList command
     *
     * @returns {ListCommandBuilder} - The list command builder
     */
    public bulletList(): ListCommandBuilder {
        return new ListCommandBuilder(this.editor, 'bulletList');
    }

    /**
     * Get a builder for the setListStyle command
     *
     * @returns {ListStyleCommandBuilder} - The list style command builder
     */
    public setListStyle(): ListStyleCommandBuilder {
        return new ListStyleCommandBuilder(this.editor);
    }

    /**
     * Get a builder for the toggleTaskList command
     *
     * @returns {ChecklistCommandBuilder} - The task list command builder
     */
    public toggleTaskList(): ChecklistCommandBuilder {
        return new ChecklistCommandBuilder(this.editor);
    }

    /**
     * Get a builder for the setTextAlign command
     *
     * @returns {AlignmentCommandBuilder} - The alignment command builder
     */
    public setTextAlign(): AlignmentCommandBuilder {
        return new AlignmentCommandBuilder(this.editor);
    }

    /**
     * Get a builder for the callout command.
     *
     * @returns {CalloutCommandBuilder} the callout command builder.
     */
    public callout(): CalloutCommandBuilder {
        return new CalloutCommandBuilder(this.editor);
    }

    /**
     * Gets a builder for table-related commands.
     *
     * @returns {TableCommandBuilder} The table command builder.
     */
    public table(): TableCommandBuilder {
        return new TableCommandBuilder(this.editor);
    }

    /**
     * Gets a builder for image-related commands.
     *
     * @returns {ImageCommandBuilder} The image command builder.
     */
    public image(): ImageCommandBuilder {
        return new ImageCommandBuilder(this.editor);
    }

    /**
     * Gets a builder for video-related commands.
     *
     * @returns {VideoCommandBuilder} The video command builder.
     */
    public video(): VideoCommandBuilder {
        return new VideoCommandBuilder(this.editor);
    }

    /**
     * Gets a builder for audio-related commands.
     *
     * @returns {AudioCommandBuilder} The audio command builder.
     */
    public audio(): AudioCommandBuilder {
        return new AudioCommandBuilder(this.editor);
    }

    public insertContent(): InsertContentCommandBuilder {
        return new InsertContentCommandBuilder(this.editor);
    }
}
