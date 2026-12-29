/**
 * Type definitions and interfaces for the `EditorController` and its public surface.
 *
 * These types define the contract between the component layer (toolbars, dialogs,
 * context menus) and the headless `EditorCore`. All command-driven mutations
 * route through the controller via the action pipeline defined here.
 */
import { ToggleCollapsiblePayload } from '@syncfusion/ej2-headless-editor/src/extensions/collapsible';
import { InsertTablePayload, TablePropertiesPayload } from '../common/table-payload';

/**
 * Re-export the local adapter so call sites that depend on
 * `EditorCommandMap.insertTable` can use a single import path.
 */
export type { InsertTablePayload };
type LinkCommandBase = {
    url?: string;
    href?: string;
    text?: string;
    displayText?: string;
    title?: string | null;
    target?: string | null;
    rel?: string | null;
};

type LinkCommand =
    ({
        operation: 'insert';
    } & LinkCommandBase) |
    ({
        operation: 'edit';
    } & LinkCommandBase) |
    {
        operation: 'remove';
    } |
    ({
        operation: 'open' | 'copy';
    } & LinkCommandBase)

export type { LinkCommand };

export type ColorCommand = {
    color: string
}

export type InsertContentCommand = {
    content: string | object
}

/**
 * Value payload for the `fontSize` command.
 *
 * @property size - CSS size string (e.g. `"12px"`, `"1.5em"`, `"small"`).
 *                  An empty string signals the unset variant and clears
 *                  any previously applied font size.
 */
export type FontSizeCommand = {
    size: string
}

/**
 * Value payload for the `fontFamily` command.
 *
 * @property family - Font family name (e.g. `"Arial"`, `"Times New Roman"`, `"monospace"`).
 *                    An empty string signals the unset variant and clears
 *                    any previously applied font family.
 */
export type FontFamilyCommand = {
    family: string
}

/**
 * Value payload for the `setLineHeight` command.
 *
 * @property lineHeight - Unitless line-height multiplier (e.g. `"1.5"`).
 *                        `'Default'` or an empty string clears any applied
 *                        line height and restores inherited styling.
 */
export type LineHeightCommand = {
    lineHeight: string
}

/**
 * Value payload for the `codeBlock` command.
 *
 * @property language - Language identifier for syntax highlighting. Common
 *                      values include `"javascript"`, `"typescript"`,
 *                      `"html"`, `"css"`, `"python"`, `"plaintext"`, etc.
 *                      An empty string applies a plain code block with no
 *                      specific language annotation.
 */
export type CodeBlockCommand = {
    language: string
}

export type CalloutType = 'info' | 'warning' | 'error' | 'success' | 'note';

export type CalloutCommand = {
    callout: CalloutType
}

/**
 * Value payload for the `codeBlockLanguage` command.
 *
 * Updates the language attribute of the code block at the current
 * selection. The headless `setCodeBlockLanguage` command resolves the
 * target block by walking the selection's `$from` ancestors — no id
 * is required, since the headless `EditorNode` model is position-based
 * and intentionally identifier-free.
 */
export type CodeBlockLanguageCommand = {
    language: string;
}

/**
 * Value payload for the `codeBlockCopy` command.
 *
 * Copies the plain text content of the code block at the current
 * selection. Resolution is by selection in the headless editor.
 */
export type CodeBlockCopyCommand = Record<string, never>;

/**
 * Numbered (ordered) list style types.
 *
 * Mirrors the CSS `list-style-type` values supported by the
 * `<ol type>` attribute and the headless editor's `orderedList`
 * node schema. `'none'` signals the unset variant and clears any
 * previously applied numbered-list style.
 */
export type NumberListType =
    | 'none'
    | 'decimal'
    | 'lower-alpha'
    | 'lower-greek'
    | 'upper-roman'
    | 'lower-roman'
    | 'upper-alpha';

/**
 * Bulleted (unordered) list style types.
 *
 * Mirrors the CSS `list-style-type` values supported by the
 * `<ul>` element and the headless editor's `bulletList` node
 * schema. `'none'` signals the unset variant and clears any
 * previously applied bulleted-list style.
 */
export type BulletListType =
    | 'none'
    | 'disc'
    | 'circle'
    | 'square';

/**
 * Discriminated union of all list-style type identifiers.
 *
 * Use {@link NumberListType} or {@link BulletListType} for
 * narrower contexts. `'task'` represents a checklist style — the
 * headless editor's `toggleTaskList` command handles wrapping the
 * selection in a task list whose `<li>` elements carry a checkbox
 * marker. This union is the full set supported by the editor and
 * is the value type for the {@link ListStyleTypeCommand} payload.
 */
export type ListStyleType = NumberListType | BulletListType | 'task';

/**
 * Value payload for the `numberedList` and `bulletList` commands.
 *
 * @property listType - Optional style identifier to apply when the
 *                      list is created. When omitted the editor
 *                      uses its default (decimal for numbered,
 *                      disc for bulleted, task for checklist).
 *                      Any {@link ListStyleType} is accepted,
 *                      including `'task'` for checklists.
 * @property keepMarks - When true, active marks on the new list
 *                       item are preserved after toggling.
 */
export type ListCommand = {
    listType?: ListStyleType;
    keepMarks?: boolean;
}

/**
 * Value payload for the `setListStyle` command.
 *
 * Converts the list at the current selection to the supplied
 * list style type (e.g. `'lower-alpha'`, `'square'`).
 */
export type ListStyleTypeCommand = {
    listType: ListStyleType;
}

/**
 * Text alignment values supported by the editor.
 *
 * Mirrors the headless editor's `SetTextAlignPayload.align` and
 * the CSS `text-align` property.
 */
export type AlignmentType = 'left' | 'center' | 'right' | 'justify';

/**
 * Value payload for the `setTextAlign` command.
 *
 * @property align - The alignment value to apply to the
 *                   selected block (paragraph or heading).
 */
export type AlignmentCommand = {
    align: AlignmentType;
}

/**
 * Image display modes supported by the editor.
 *
 * Mirrors the headless editor's `ImageDisplayMode`. The RTE
 * surface exposes the same union to consumers; the bridge from
 * `imageSettings.display` (`'inline' | 'break'`) → `'inline' | 'block'`
 * happens at insertion time inside `EditorController`.
 */
export type EditorImageDisplay = 'inline' | 'block';

/**
 * Image insertion payload for the `imageInsert` command.
 *
 * Mirrors the headless editor's `InsertImagePayload` from
 * `@syncfusion/ej2-headless-editor/src/extensions/builtins/image`. The
 * editor surface carries the same fields; `width` / `height` are
 * `number` to match the headless schema. The `display` field bridges
 * `imageSettings.display` to the headless's `'inline' | 'block'`.
 *
 * The headless editor renders block and inline images as `<img>`
 * tags that differ only in their CSS class
 * (`e-img-block` / `e-img-inline`); the spec's `<figure>` /
 * `<figcaption>` story is captured in a follow-up change that
 * introduces a NodeView override.
 */
export interface ImageInsertCommand {
    src: string;
    alt?: string;
    title?: string;
    /** Width in CSS pixels; `null`/`undefined` clears. */
    width?: number;
    /** Height in CSS pixels; `null`/`undefined` clears. */
    height?: number;
    /** Display mode at insertion; default is `'block'`. */
    display?: EditorImageDisplay;
    /**
     * Forward-compat attribute bag for editor-level concerns that the
     * headless extension does not natively model (caption, wrap, …).
     * Stored on the node and emitted as DOM attributes. Empty by
     * default.
     */
    attributes?: Record<string, string>;
}

/**
 * Video insertion payload for the `videoInsert` command.
 *
 * @hidden
 */
export interface VideoInsertCommand {
    /** Video source URL. */
    src: string;
    /** Source type. Derived from the URL when omitted. */
    sourceType?: string;
    /** Accessible name. */
    title?: string;
    /** Display mode. */
    display?: EditorImageDisplay;
    /** Initial width in pixels. */
    width?: number;
    /** Initial height in pixels. */
    height?: number;
    /** Show the player controls. */
    controls?: boolean;
    /** Start playing automatically. */
    autoplay?: boolean;
    /** Loop the video. */
    loop?: boolean;
    /** Start muted. */
    muted?: boolean;
}

/**
 * Video update payload for the `videoUpdate` and `replaceVideo` commands.
 *
 * @hidden
 */
export interface VideoUpdateCommand {
    /** Replacement source URL. */
    src?: string;
    /** Accessible name. */
    title?: string;
}

/**
 * Playback options payload for the `playbackVideo` command.
 *
 * @hidden
 */
export interface VideoPlaybackCommand {
    controls?: boolean;
    autoplay?: boolean;
    loop?: boolean;
    muted?: boolean;
    start?: number | null;
}

/**
 * Audio insertion payload for the `audioInsert` command.
 *
 * @hidden
 */
export interface AudioInsertCommand {
    /** Audio source URL. */
    src: string;
    /** Accessible name. */
    title?: string;
    /** Display mode. */
    display?: 'block' | 'inline';
    /** Start playing automatically. */
    autoplay?: boolean;
    /** Loop the audio. */
    loop?: boolean;
    /** Start muted. */
    muted?: boolean;
}

/**
 * Audio update payload for the `audioUpdate` and `replaceAudio` commands.
 *
 * @hidden
 */
export interface AudioUpdateCommand {
    /** Replacement source URL. */
    src?: string;
    /** Accessible name. */
    title?: string;
}

/**
 * Playback options payload for the `playbackAudio` command.
 *
 * @hidden
 */
export interface AudioPlaybackCommand {
    autoplay?: boolean;
    loop?: boolean;
    muted?: boolean;
    preload?: 'none' | 'metadata' | 'auto';
    start?: number | null;
}

/**
 * Image update payload for the `imageUpdate` command.
 *
 * Mirrors the headless editor's `UpdateImagePayload`. `null` on
 * `width` / `height` signals "clear". `display` round-trips between
 * `'inline'` and `'block'` and the headless plugin automatically
 * preserves any other stored attributes across the transform.
 */
export interface ImageUpdateCommand {
    /** Optional selector for which image to update. Defaults to the current selection. */
    target?: { src?: string; id?: string };
    src?: string;
    alt?: string;
    title?: string;
    /** `null` clears the width. */
    width?: number | null;
    /** `null` clears the height. */
    height?: number | null;
    display?: EditorImageDisplay;
    attributes?: Record<string, string>;
}

export type EditorCommandName =
    Extract<keyof EditorCommandMap, string>;

export interface EditorCommandMap {
    bold: void;
    italic: void;
    underline: void;
    strikethrough: void;
    subscript: void;
    superscript: void;
    /**
     * Inserts an image node at the current selection. Accepts a
     * partial {@link ImageInsertCommand} payload — `src` is required;
     * `display` falls back to `imageSettings.display`.
     */
    imageInsert: ImageInsertCommand;
    /**
     * Updates an existing image node identified by `target` (or the
     * current selection). All fields are optional; `null` on
     * `width` / `height` clears that dimension.
     */
    imageUpdate: ImageUpdateCommand;
    /** Inserts a video node at the current selection. */
    videoInsert: VideoInsertCommand;
    /** Updates the selected video node. */
    videoUpdate: VideoUpdateCommand;
    /** Inserts an audio node at the current selection. */
    audioInsert: AudioInsertCommand;
    /** Updates the selected audio node. */
    audioUpdate: AudioUpdateCommand;
    lowercase: void;
    uppercase: void;
    undo: void;
    redo: void;
    link: LinkCommand;
    heading1: void;
    heading2: void;
    heading3: void;
    heading4: void;
    paragraph: void;
    collapsible: ToggleCollapsiblePayload;
    blockQuote: void;
    indent: void;
    outdent: void;
    codeBlock: CodeBlockCommand;
    callout: CalloutCommand;
    horizontalRule: void;
    clearFormat: void;
    formatPainter: void;
    copyFormat: { mode?: 'once' | 'sticky' | 'none' };
    pasteFormat: void;
    stopFormatPainter: void;
    clearCopiedFormat: void;
    fontColor: ColorCommand;
    backgroundColor: ColorCommand;
    setFontSize: FontSizeCommand;
    setFontFamily: FontFamilyCommand;
    setLineHeight: LineHeightCommand;
    inlineCode: void;
    numberedList: ListCommand;
    bulletList: ListCommand;
    setListStyle: ListStyleTypeCommand;
    checklist: void;
    setTextAlign: AlignmentCommand;
    insertTable: InsertTablePayload;
    table: void;
    insertContent: InsertContentCommand;
    // Commands used by the Table Quick Toolbar.
    insertRowBefore: void;
    insertRowAfter: void;
    deleteRow: void;
    insertColumnBefore: void;
    insertColumnAfter: void;
    deleteColumn: void;
    toggleHeaderRow: void;
    toggleHeaderColumn: void;
    toggleRowNumbers: void;
    tableCellBackground: ColorCommand;
    setTableCellVerticalAlign: { attribute: 'verticalAlign'; value: 'top' | 'middle' | 'bottom' };
    setTableCellHorizontalAlign: { attribute: 'textAlign'; value: 'left' | 'center' | 'right' | 'justify' };
    deleteTable: void;
    toggleTableStyle: { style: 'dashedBorders' | 'alternateRows' };
    mergeCells: { direction?: 'top' | 'right' | 'bottom' | 'left' };
    splitCell: { direction?: 'horizontal' | 'vertical' };
    tableCellProperties: Record<string, string | null>;
    setTableProperties: TablePropertiesPayload;
    // Commands used by the Image Quick Toolbar
    altText: ImageUpdateCommand;
    caption: void;
    alignImage: void;
    setAlignImage: { attribute: 'alignImage'; value: 'left' | 'center' | 'right' };
    displayImage: void;
    inlineImage: void;
    breakImage: void;
    wrapTextImage: void;
    setWrapTextImage: { attribute: 'wrapTextImage'; value: 'left' | 'right' };
    dimensionImage: { width?: number | null; height?: number | null };
    replaceImage: ImageUpdateCommand;
    removeImage: void;
    // Commands used by the Video Quick Toolbar
    captionVideo: void;
    alignVideo: void;
    setAlignVideo: { attribute: 'alignVideo'; value: 'left' | 'center' | 'right' };
    displayVideo: void;
    inlineVideo: void;
    breakVideo: void;
    wrapTextVideo: void;
    setWrapTextVideo: { attribute: 'wrapTextVideo'; value: 'left' | 'right' };
    dimensionVideo: { width?: number | null; height?: number | null };
    replaceVideo: VideoUpdateCommand;
    playbackVideo: VideoPlaybackCommand;
    removeVideo: void;
    // Commands used by the Audio Quick Toolbar
    captionAudio: void;
    alignAudio: void;
    setAlignAudio: { attribute: 'alignAudio'; value: 'left' | 'center' | 'right' };
    displayAudio: void;
    inlineAudio: void;
    breakAudio: void;
    wrapTextAudio: void;
    setWrapTextAudio: { attribute: 'wrapTextAudio'; value: 'left' | 'right' };
    replaceAudio: AudioUpdateCommand;
    playbackAudio: AudioPlaybackCommand;
    removeAudio: void;
    /**
     * Per-block language change routed through the editor-core pipeline.
     * Targets a specific code block by stable node id (`nodeId`) and
     * updates only that block's `language` attribute.
     */
    codeBlockLanguage: CodeBlockLanguageCommand;
    /**
     * Per-block copy routed through the editor-core pipeline. Targets
     * a specific code block by stable node id (`nodeId`) and copies
     * its plain text to the clipboard.
     */
    codeBlockCopy: CodeBlockCopyCommand;
    /** Adds a comment thread on the current selection. */
    addComment: CommentContentCommand;
    /** Adds a reply to a thread. */
    replyComment: CommentReplyCommand;
    /** Edits a message. Only the author can edit a message. */
    editComment: CommentEditCommand;
    /** Deletes a reply. Only the author can delete a message. */
    deleteComment: CommentMessageCommand;
    /** Deletes a thread with all its replies. Only the creator can delete a thread. */
    deleteCommentThread: CommentThreadCommand;
    /** Resolves an open thread. */
    resolveComment: CommentThreadCommand;
    /** Reopens a resolved thread. */
    reopenComment: CommentThreadCommand;
    /** Turns Track Changes on when it is off, and off when it is on. */
    trackChanges: void;
    /** Turns Track Changes on. */
    enableTrackChanges: void;
    /** Turns Track Changes off. Pending changes are kept. */
    disableTrackChanges: void;
    /** Accepts the listed pending changes in one step. */
    acceptTrackedChanges: TrackedChangesIdsCommand;
    /** Discards the listed pending changes in one step. */
    rejectTrackedChanges: TrackedChangesIdsCommand;
    /** Accepts every pending change in one step. */
    acceptAllTrackedChanges: void;
    /** Discards every pending change in one step. */
    rejectAllTrackedChanges: void;

}

/**
 * Body of a comment message.
 *
 * @hidden
 */
export interface CommentBody {
    /** `'html'` for rich text from the comment input, `'text'` for plain text. */
    format: 'text' | 'html';
    /** The message body. */
    value: string;
}

/**
 * Value payload for the `acceptTrackedChanges` and `rejectTrackedChanges` commands.
 *
 * @hidden
 */
export interface TrackedChangesIdsCommand {
    /** Change ids to resolve together. Ids that are not pending are ignored. */
    ids: string[];
}

/**
 * Value payload for the `addComment` command.
 *
 * @hidden
 */
export interface CommentContentCommand {
    /** Body of the first message. */
    content: CommentBody;
}

/**
 * Value payload for the `replyComment` command.
 *
 * @hidden
 */
export interface CommentReplyCommand {
    /** Thread to reply to. */
    threadId: string;
    /** Body of the reply. */
    content: CommentBody;
}

/**
 * Value payload for the `editComment` command.
 *
 * @hidden
 */
export interface CommentEditCommand {
    /** Thread that holds the message. */
    threadId: string;
    /** Message to edit. */
    messageId: string;
    /** New body. */
    content: CommentBody;
}

/**
 * Value payload for the `deleteComment` command.
 *
 * @hidden
 */
export interface CommentMessageCommand {
    /** Thread that holds the message. */
    threadId: string;
    /** Message to delete. */
    messageId: string;
}

/**
 * Value payload for the thread commands `deleteCommentThread`, `resolveComment` and `reopenComment`.
 *
 * @hidden
 */
export interface CommentThreadCommand {
    /** Thread the command applies to. */
    threadId: string;
}

/**
 * The UI state broadcast to listeners when `EditorCore` signals a change.
 *
 * This object is frozen before being passed to listeners, ensuring
 * immutability. Fields are added as UI modules require them.
 */
export interface EditorUiState {
    /**
     * True if the document contains no content (text or nodes).
     */
    isDocumentEmpty: boolean;
    /**
     * True if a selection currently exists in the document.
     */
    hasSelection: boolean;
}

/**
 * Restricted interface exposed to UI modules (toolbars, dialogs, etc.).
 *
 * The facade enforces that all mutations route through `EditorController`
 * and that UI modules do not obtain a direct reference to `EditorController`
 * or `EditorCore`.
 */
export interface IEditorController {
    process?: Function;
    /**
     * Narrow command-execution surface used by the toolbar layer.
     *
     * Invokes a registered command by name on the headless editor through
     * the controller's action pipeline. Returning `void` keeps the surface
     * simple — the toolbar does not need to know whether the action
     * dispatched a transaction.
     *
     * @param command - Built-in command name (e.g. `'bold'`, `'italic'`).
     * @param value - Optional command value (e.g. a color string).
     */
    execute?: (command: EditorCommandName, value?: unknown) => void;
}

export type TableCommand =
    | 'insertTable'
    | 'tableCellBackground'
    | 'setTableCellVerticalAlign'
    | 'setTableCellHorizontalAlign'
    | 'tableCellProperties'
    | 'insertRowBefore'
    | 'insertRowAfter'
    | 'deleteRow'
    | 'insertColumnBefore'
    | 'insertColumnAfter'
    | 'deleteColumn'
    | 'toggleHeaderRow'
    | 'toggleHeaderColumn'
    | 'toggleRowNumbers'
    | 'deleteTable'
    | 'setTableProperties';

export type TableCommandArgs =
    | InsertTablePayload
    | TablePropertiesPayload
    | { color: string }
    | { attribute: string; value: unknown }
    | Record<string, string | null>;

export type ImageCommandArgs =
    | ImageInsertCommand
    | ImageUpdateCommand
    | { alt: string }
    | { value: 'left' | 'center' | 'right' | 'none' }
    | { mode: 'block' | 'inline' }
    | { value: 'left' | 'right' | 'none' }
    | { width?: number | null; height?: number | null }
    | { src: string };

/**
 * Payloads accepted by the video command builder.
 *
 * @hidden
 */
export type VideoCommandArgs =
    | VideoInsertCommand
    | VideoUpdateCommand
    | VideoPlaybackCommand
    | { value: 'left' | 'center' | 'right' | 'none' }
    | { mode: 'block' | 'inline' }
    | { value: 'left' | 'right' | 'none' }
    | { width?: number | null; height?: number | null }
    | { src: string };

/**
 * Command names supported by the video command builder.
 *
 * @hidden
 */
export type VideoCommand =
    | 'videoInsert'
    | 'videoUpdate'
    | 'captionVideo'
    | 'alignVideo'
    | 'setAlignVideo'
    | 'displayVideo'
    | 'inlineVideo'
    | 'breakVideo'
    | 'wrapTextVideo'
    | 'setWrapTextVideo'
    | 'dimensionVideo'
    | 'replaceVideo'
    | 'playbackVideo'
    | 'removeVideo';

/**
 * Payloads accepted by the audio command builder.
 *
 * @hidden
 */
export type AudioCommandArgs =
    | AudioInsertCommand
    | AudioUpdateCommand
    | AudioPlaybackCommand
    | { value: 'left' | 'center' | 'right' | 'none' }
    | { mode: 'block' | 'inline' }
    | { value: 'left' | 'right' | 'none' }
    | { src: string };

/**
 * Command names supported by the audio command builder.
 *
 * @hidden
 */
export type AudioCommand =
    | 'audioInsert'
    | 'audioUpdate'
    | 'captionAudio'
    | 'alignAudio'
    | 'setAlignAudio'
    | 'displayAudio'
    | 'inlineAudio'
    | 'breakAudio'
    | 'wrapTextAudio'
    | 'setWrapTextAudio'
    | 'replaceAudio'
    | 'playbackAudio'
    | 'removeAudio';

/**
 * Command names supported by the image command builder.
 */
export type ImageCommand =
    | 'imageInsert'
    | 'imageUpdate'
    | 'altText'
    | 'caption'
    | 'alignImage'
    | 'setAlignImage'
    | 'displayImage'
    | 'inlineImage'
    | 'breakImage'
    | 'wrapTextImage'
    | 'setWrapTextImage'
    | 'dimensionImage'
    | 'replaceImage'
    | 'removeImage';
