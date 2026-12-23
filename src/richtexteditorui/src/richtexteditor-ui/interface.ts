import { EmojiPickerItemModel } from '@syncfusion/ej2-emoji-picker';
import { BaseEventArgs, EmitType } from '@syncfusion/ej2-base';
import { ToolbarSettingsModel, FontSizeModel, FontFamilyModel, FormatModel, LineHeightModel } from './model/toolbar-settings-model';
import { ToolbarItem } from './model/toolbar.types';
import { BeforeCommandExecuteEventArgs, CommandExecutedEventArgs, BeforeKeyActionEventArgs } from '../common/command-catalog';
import { DocumentChangeAction, EditorNode, Selection } from '@syncfusion/ej2-headless-editor';
import {
    CommentAction, CommentChange, CommentDeleteReason, CommentSyncReason, CommentSyncStatus, CommentThread, StoredThread
} from '@syncfusion/ej2-headless-editor';
import { EditorDocument } from './types/editor-document';
import { FontColorModel, BackgroundColorModel } from './model/color-picker-settings-model';
import {
    BeforeDialogOpenEventArgs,
    BeforeDialogCloseEventArgs,
    BeforePopupOpenEventArgs,
    BeforePopupCloseEventArgs,
    BeforeFileUploadEventArgs,
    FileUploadingEventArgs,
    FileSelectedEventArgs,
    FileUploadSuccessEventArgs,
    FileUploadFailedEventArgs,
    FileRemovingEventArgs,
    ExportingEventArgs
} from '../common/interface';
import { ListSettingsModel } from './model/list-settings-model';
import { ImportExportSettingsModel } from './model/import-export-settings-model';
import { SlashCommandSettingsModel, ClearFormatSettingsModel } from './model';

/**
 * Interface for the RichTextEditor wrapper component.
 * Mirrors the public options shape consumed by EditorBase.
 *
 * @private
 */
export interface IRichTextEditorUIModel {
    /**
     * Configures the toolbar settings used by the editor.
     */
    toolbarSettings?: ToolbarSettingsModel;
    /**
     * Configures the font size settings used by the editor.
     */
    fontSize?: FontSizeModel;
    /**
     * Configures the font family settings used by the editor.
     */
    fontFamily?: FontFamilyModel;
    listSettings?: ListSettingsModel;
    format?: FormatModel;
    slashCommandSettings?: SlashCommandSettingsModel;
    /**
     * Configures the import/export settings used by the Import / Export
     * toolbar actions.
     */
    importExportSettings?: ImportExportSettingsModel;

    /**
     * Configures the Clear Format behavior of the editor. The Clear Format
     * command reads these settings every time it fires, the editor's
     * `extensions` must include `clearFormatExtension` for the flags to take
     * effect.
     *
     * @default
     * {
     *   clearInlineFormat: true,
     *   clearBlockFormat: false,
     *   clearProtectedFormat: false
     * }
     */
    clearFormatSettings?: ClearFormatSettingsModel;
    enabled?: boolean;
    readOnly?: boolean;
    width?: string | number;
    height?: string | number;
    placeholder?: string;
    htmlAttributes?: { [key: string]: string };
    enablePersistence?: boolean;
    /**
     * Editor content.
     *
     * The accepted type depends on `valueFormat`:
     *  - `'html'`: an HTML string.
     *  - `'json'`: an `EditorDocument` object.
     *
     * @see {@link ValueFormat}
     */
    value?: string | EditorDocument;
    /**
     * Format used by the `value` property and getter methods.
     *
     * @default 'json'
     */
    valueFormat?: ValueFormat;
    saveInterval?: number;
    cssClass?: string;
    locale?: string;
    enableRtl?: boolean;
    /**
     * Enables HTML sanitization for incoming editor content.
     */
    enableHtmlSanitizer?: boolean;
    created?: EmitType<Object>;
    destroyed?: EmitType<Object>;
    focus?: EmitType<FocusEventArgs>;
    blur?: EmitType<BlurEventArgs>;
    change?: EmitType<ChangeEventArgs>;
    /** Raised for live selection updates, including selection-only transactions. */
    selectionChanged?: EmitType<SelectionChangedEventArgs>;
    beforeCommandExecute?: EmitType<BeforeCommandExecuteEventArgs>;
    commandExecuted?: EmitType<CommandExecutedEventArgs>;
    beforeKeyAction?: EmitType<BeforeKeyActionEventArgs>;
    /**
     * Configures the font color picker (color palette, default color, mode, columns,
     * mode switcher, and recent-colors visibility).
     */
    fontColor?: FontColorModel;
    /**
     * Configures the background color / text highlight color picker using the
     * same shape as `fontColor` but with background-specific defaults
     * (`default: '#FFF7C7'`, `columns: 5`).
     */
    backgroundColor?: BackgroundColorModel;
    isDestroyed?: boolean
    /**
     * Sub component rendered inside the editor. Each event arg extends the
     * underlying ej2 event args with a `source` field (a {@link DialogType}
     * value) identifying the editor feature (link, image, or table).
     */
    beforeDialogOpen?: EmitType<BeforeDialogOpenEventArgs>;
    beforeDialogClose?: EmitType<BeforeDialogCloseEventArgs>;
    beforePopupOpen?: EmitType<BeforePopupOpenEventArgs>;
    beforePopupClose?: EmitType<BeforePopupCloseEventArgs>;
    beforeFileUpload?: EmitType<BeforeFileUploadEventArgs>;
    fileUploading?: EmitType<FileUploadingEventArgs>;
    fileSelected?: EmitType<FileSelectedEventArgs>;
    fileUploadSuccess?: EmitType<FileUploadSuccessEventArgs>;
    fileUploadFailed?: EmitType<FileUploadFailedEventArgs>;
    fileRemoving?: EmitType<FileRemovingEventArgs>;
    wordImporting?: EmitType<FileUploadingEventArgs>;
    documentExporting?: EmitType<ExportingEventArgs>;
    getCssClass(isSpace?: boolean): string
    rootElement: HTMLElement
}

/**
 * Event arguments for the itemClick event raised when a toolbar item is clicked.
 */
export interface itemClickEventArgs {
    /** Stable ID of the toolbar item that was clicked */
    itemId: string;
    /** The toolbar item configuration */
    item: ToolbarItem;
    /** The action/command ID for the clicked item */
    actionId: string;
    /** The originating DOM event */
    originalEvent: MouseEvent | KeyboardEvent;
}

export interface CreatedEventArgs {
    readonly name: 'created';
}

export interface DestroyedEventArgs {
    readonly name: 'destroyed';
}

export interface FormatPainterStateChangeEventArgs {
    readonly name: 'formatPainterStateChange';
    readonly previousMode: 'idle' | 'once' | 'sticky';
    readonly mode: 'idle' | 'once' | 'sticky';
    readonly hasCopiedFormat: boolean;
}

export interface FormatPaintedEventArgs {
    readonly name: 'formatPainted';
    readonly ranges: Array<{ from: number; to: number }>;
    readonly marks: string[];
    readonly blockApplied: boolean;
    readonly mode: 'idle' | 'once' | 'sticky';
}

export interface FocusEventArgs {
    readonly name: 'focus';
    readonly isInteracted: boolean;
    event: FocusEvent
    readonly source:  'Event' | 'Method'
}

export interface BlurEventArgs {
    readonly name: 'blur';
    readonly isInteracted: boolean;
    event: FocusEvent
    readonly source:  'Event' | 'Method'
}

/**
 * Live selection notification forwarded from the headless editor.
 * @public
 */
export interface SelectionChangedEventArgs {
    /** Event identifier. */
    readonly name: 'selectionChanged';
    /** Start in flat document offsets; meaningful for text selections. */
    readonly from: number;
    /** End in flat document offsets; meaningful for text selections. */
    readonly to: number;
    /** Whether the range is collapsed. */
    readonly empty: boolean;
    /** Selected text, or an empty string for a collapsed selection. */
    readonly text: string;
    /** Model selection; inspect type for node, cell, block and all selections. */
    readonly selection: Selection;
    /** Whether the same transaction also changed the document. */
    readonly docChanged: boolean;
}

export interface ChangeEventArgs {
    readonly name: 'change';
    /** Current value in the configured format, identical to editor.value at notification time. */
    readonly value: string | EditorDocument;
    /**
     * Semantic action describing the nature of the change.
     * - `'Insertion'`: Content was added (typing, paste, insert command)
     * - `'Deletion'`: Content was removed (backspace, delete, remove command)
     * - `'Moved'`: Content was relocated (drag-drop, reorder, move command)
     * - `'Replaced'`: Content was swapped (find-replace, transform)
     * - `'Update'`: Attributes or formatting changed without structural change (heading level, text color)
     * - `'Unknown'`: Transaction too complex to categorize, examine `affectedNodes` for details
     */
    action: DocumentChangeAction;
    /**
     * All Headless Editor nodes touched by this transaction.
     * Populated based on action:
     * - `'Insertion'`: Newly inserted nodes and their ancestors
     * - `'Deletion'`: Nodes that existed before deletion (for archival/undo preview)
     * - `'Moved'`: Relocated nodes
     * - `'Replaced'`: Both old and new nodes
     * - `'Update'`: Mutated nodes
     * - `'Unknown'`: All nodes with changes (best effort)
     */
    affectedNodes: EditorNode[];
}

/**
 * Event arguments for the updatedToolbarStatus event raised after the toolbar
 * synchronizes its visual state (active buttons, dropdown values, color pickers)
 * with the current editor selection / cursor formatting.
 */
export interface UpdatedToolbarStatusEventArgs {
    readonly name: 'updatedToolbarStatus';
    /** Snapshot of the active marks at the current selection. */
    activeMarks: {
        bold: boolean;
        italic: boolean;
        underline: boolean;
        strikethrough: boolean;
        superscript: boolean;
        subscript: boolean;
        inlineCode: boolean;
    };
    /** Snapshot of block-level formats at the current selection. */
    blockFormats: {
        paragraph: boolean;
        heading: string | null;
        codeBlock: boolean;
        blockQuote: boolean;
        orderedList: boolean;
        bulletList: boolean;
        alignLeft: boolean;
        alignCenter: boolean;
        alignRight: boolean;
        alignJustify: boolean;
        calloutInfo: boolean,
        calloutWarning: boolean;
        calloutError: boolean;
        calloutSuccess: boolean;
        calloutNote: boolean;
        checklist: boolean;
    };
    /** Resolved font / color values at the current selection. */
    styles: {
        fontColor: string | null;
        backgroundColor: string | null;
        fontSize: string | null;
        fontFamily: string | null;
        lineHeight: string | null;
    };
}
/**
 * Custom dropdown item.
 */
export interface CustomFormatListItem {
    /**
     * Text displayed in dropdown.
     */
    text: string;

    /**
     * Custom CSS list-style-type value.
     */
    value: string;
}

/**
 * ValueFormat - the format used by the Rich Text Editor's `value` property,
 * getter methods, and (eventually) form submission.
 *
 * Spec: docs/spec/05.value.md
 */

/**
 * Allowed value formats.
 *  - `'html'`: value is an HTML string.
 *  - `'json'`: value is an `EditorDocument` object.
 *  - `'markdown'`: value is a Markdown string. Requires the
 *    `markdownExtension`.
 */
export type ValueFormat = 'html' | 'json' | 'markdown';


/**
 * Event arguments of `commentChange`. Raised once per editor change that changed comment state,
 * for local and provider changes.
 */
export interface CommentChangeEventArgs {
    /** What changed, such as `threadCreated`, `replyCreated` or `threadResolved`. */
    action: CommentAction;
    /** Thread the change applies to. */
    threadId?: string;
    /** Message the change applies to, for reply changes. */
    messageId?: string;
    /** Every visible thread after the change, newest first. */
    threads: readonly StoredThread[];
    /** Thread selected after the change, or `null`. */
    activeThreadId: string | null;
    /** Every change in the same editor update. */
    changes: readonly CommentChange[];
    /** Name of the event. */
    name?: string;
}

/**
 * Event arguments of `beforeCommentDelete`. Set `cancel` to `true` to keep the thread.
 */
export interface BeforeCommentDeleteEventArgs {
    /** Thread about to be deleted. */
    threadId: string;
    /** Thread record, when it is still in the store. */
    thread?: CommentThread;
    /** `'user'` for a delete action, `'orphanPolicy'` when `orphanPolicy` is `'delete'`. */
    deleteReason: CommentDeleteReason;
    /** Set to `true` to keep the thread. */
    cancel: boolean;
    /** Name of the event. */
    name?: string;
}

/**
 * Event arguments of `commentSyncStateChange`. Raised when the provider starts or finishes
 * loading, or when a provider call fails or recovers.
 */
export interface CommentSyncStateChangeEventArgs {
    /** Current sync status. */
    status: CommentSyncStatus;
    /** Status before the change. */
    previousState: CommentSyncStatus;
    /** Status after the change. */
    currentState: CommentSyncStatus;
    /** Why the status changed. */
    reason: CommentSyncReason;
    /** Thread involved, when the change came from one thread. */
    threadId?: string;
    /** Error message, when a provider call failed. */
    error?: string;
    /** Name of the event. */
    name?: string;
}

/**
 * FullScreenMode - the layout used by the editor while it is in full-screen mode.
 *
 *  - `'fullView'`: the editor occupies the whole viewport and the content uses
 *    the full available width.
 *  - `'document'`: the editor occupies the whole viewport and the content is
 *    shown as a centred document surface.
 *
 * @public
 */
export type FullScreenMode = 'fullView' | 'document';


/**
 * Defines an emoji or special character row.
 *
 * @public
 */
export type EmojiItemModel = EmojiPickerItemModel;

/**
 * Arguments raised before inserting an emoji or special character.
 *
 * @public
 */
export interface EmojiItemSelectEventArgs extends BaseEventArgs {
    /** Selected data item. */
    item: EmojiItemModel;
    /** Set to true to prevent insertion and Recent updates. */
    cancel: boolean;
}
