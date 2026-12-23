import { BeforeOpenEventArgs, BeforeCloseEventArgs } from '@syncfusion/ej2-popups';
import {
    BeforeUploadEventArgs,
    UploadingEventArgs,
    SelectedEventArgs,
    SuccessEventArgs,
    FailureEventArgs
} from '@syncfusion/ej2-inputs';
import { PopupEventArgs } from '@syncfusion/ej2-dropdowns';

export interface ICssClassArgs {
    oldCssClass: string
    cssClass: string
}

/**
 * Editor feature (`source`) carried by every sub-component event argument
 * raised on the editor. The `source` is a plain string set at sub-component
 * initialization (e.g. `'Link'`, `'Image'`, `'Table'`) identifying which
 * feature the dialog, popup, or upload belongs to. A single handler can
 * branch on `args.source` rather than wiring one callback per feature.
 */
export interface EditorComponentEventArgs {
    /**
     * The editor feature the sub-component belongs to. Supplied by the caller
     * when the sub-component is created. Undefined for generic sub-components
     * that are not tied to a specific feature.
     */
    source?: string;
}

/**
 * Event args for {@link RichTextEditor.beforeDialogOpen}. Extends the ej2
 * {@link BeforeOpenEventArgs} with the `source` field that identifies the
 * editor feature (e.g. `'Link'`, `'Image'`, `'Table'`) the dialog belongs to.
 */
export interface BeforeDialogOpenEventArgs extends BeforeOpenEventArgs, EditorComponentEventArgs { }

/**
 * Event args for {@link RichTextEditor.beforeDialogClose}. Extends the ej2
 * {@link BeforeCloseEventArgs} with the `source` field that identifies the
 * editor feature (e.g. `'Link'`, `'Image'`, `'Table'`) the dialog belongs to.
 */
export interface BeforeDialogCloseEventArgs extends BeforeCloseEventArgs, EditorComponentEventArgs { }

/**
 * Event args for {@link RichTextEditor.beforePopupOpen}. Extends the ej2
 * {@link PopupEventArgs} with the `source` field that identifies the editor
 * feature (e.g. `'Link'`, `'Image'`, `'Table'`) the popup belongs to.
 */
export interface BeforePopupOpenEventArgs extends PopupEventArgs, EditorComponentEventArgs { }

/**
 * Event args for {@link RichTextEditor.beforePopupClose}. Extends the ej2
 * {@link BeforeCloseEventArgs} with the `source` field that identifies the
 * editor feature (e.g. `'Link'`, `'Image'`, `'Table'`) the popup belongs to.
 */
export interface BeforePopupCloseEventArgs extends BeforeCloseEventArgs, EditorComponentEventArgs { }

/**
 * Event args for {@link RichTextEditor.beforeFileUpload}. Extends the ej2
 * {@link BeforeUploadEventArgs} with the `source` field that identifies the
 * editor feature the upload is for (e.g. `'Image'`).
 */
export interface BeforeFileUploadEventArgs extends BeforeUploadEventArgs, EditorComponentEventArgs { }

/**
 * Event args for {@link RichTextEditor.fileUploading}. Extends the ej2
 * {@link UploadingEventArgs} with the `source` field that identifies the
 * editor feature the upload is for.
 */
export interface FileUploadingEventArgs extends UploadingEventArgs, EditorComponentEventArgs { }

/**
 * Event args for {@link RichTextEditor.fileSelected}. Extends the ej2
 * {@link SelectedEventArgs} with the `source` field that identifies the
 * editor feature the upload is for.
 */
export interface FileSelectedEventArgs extends SelectedEventArgs, EditorComponentEventArgs { }

/**
 * Event args for {@link RichTextEditor.fileUploadSuccess}. Extends the ej2
 * {@link SuccessEventArgs} with the `source` field that identifies the
 * editor feature the upload is for.
 */
export interface FileUploadSuccessEventArgs extends SuccessEventArgs, EditorComponentEventArgs { }

/**
 * Event args for {@link RichTextEditor.fileUploadFailed}. Extends the ej2
 * {@link FailureEventArgs} with the `source` field that identifies the
 * editor feature the upload is for.
 */
export interface FileUploadFailedEventArgs extends FailureEventArgs, EditorComponentEventArgs { }

/**
 * Event args for {@link RichTextEditor.fileRemoving}. Raised before a
 * previously-uploaded image is removed (client-side `URL.revokeObjectURL`
 * for `saveFormat: 'Blob'`, or before the `removeUrl` POST is sent for
 * server-side removal).
 *
 * Set `args.cancel = true` to keep the image in place; both the `Blob`
 * revocation and the `removeUrl` POST will be skipped.
 */
export interface FileRemovingEventArgs extends EditorComponentEventArgs {
    /**
     * Cancels the removal. Both local `URL.revokeObjectURL` and the
     * `removeUrl` POST will be skipped.
     */
    cancel?: boolean;
    /** Source URL of the image being removed. */
    src?: string;
    /** Literal event name. */
    name: 'fileRemoving';
}

/**
 * Event args for {@link RichTextEditor.beforeFileDrop}. Raised when one or
 * more files are dropped (or pasted) onto the editable area, *before* the
 * image module routes them through the typed command pipeline.
 *
 * Set `args.cancel = true` to keep the document untouched.
 */
export interface BeforeFileDropEventArgs extends EditorComponentEventArgs {
    /** Cancels the drop pipeline. */
    cancel?: boolean;
    /** Files dropped onto or pasted into the editor. */
    files: FileList;
    /** Literal event name. */
    name: 'beforeFileDrop';
}

/** Provides information about the exportingDocument event. */
export interface ExportingEventArgs {
    /** Literal event name. */
    name: 'documentExporting';
    /** Output format requested by the user. */
    exportType: 'Word' | 'PDF';
    /** Optional per-request HTTP headers. */
    currentRequest?: { [key: string]: string }[];
    /** Optional additional form fields merged into the POST body. */
    customFormData?: { [key: string]: Object }[];
}

/**
 * Base event arguments for the resize events.
 */
export interface ResizeEventArgs { // @public
    /** The element being resized. */
    element: HTMLElement;
    /** Current width in pixels. */
    width: number;
    /** Current height in pixels. */
    height: number;
}

/**
 * Event arguments for the `resizeStart` event.
 */
export interface ResizeStartEventArgs extends ResizeEventArgs { // @public
    /** Set to `true` to cancel the resize operation. */
    cancel: boolean;
}

/**
 * Event arguments for the `resizing` event.
 */
export interface ResizingEventArgs extends ResizeEventArgs { // @public
    /** Width when the resize operation started. */
    originalWidth: number;
    /** Height when the resize operation started. */
    originalHeight: number;
}

/**
 * Event arguments for the `resizeStop` event.
 */
export interface ResizeStopEventArgs extends ResizeEventArgs { // @public
    /** Width when the resize operation started. */
    originalWidth: number;
    /** Height when the resize operation started. */
    originalHeight: number;
}

/**
 * Specifies the custom slash command item configuration.
 */
export interface ISlashCommandItem {
    /** Specifies the text to be displayed in the slash command item. */
    text: string;
    /** Specifies the command to execute when the slash command item is clicked. */
    command: string;
    /** Specifies the icon class for the slash command item. */
    iconCss: string;
    /** Specifies the description to be displayed for the slash command item. */
    description?: string;
    /** Specifies the type of the slash command item. Grouping is done based on this value. */
    type: string;
}

/**
 * Provides detailed information about a SlashCommandItemSelect event.
 */
export interface SlashCommandItemSelectArgs {
    /** Returns true if the event is triggered by user interaction; otherwise false. */
    isInteracted: boolean;
    /** Returns the selected list item element of the slash command list. */
    item: HTMLLIElement;
    /** Returns the selected slash command item data. */
    itemData: ISlashCommandItem;
    /** Specifies the original event arguments (MouseEvent, KeyboardEvent, or TouchEvent). */
    originalEvent: MouseEvent | KeyboardEvent | TouchEvent;
    /** Specifies whether to cancel the default action. */
    cancel?: boolean;
}

/**
 * Provides information about an image found in pasted content.
 *
 * @public
 */
export interface PastedImageInfo {
    /**
     * Specifies the image type.
     * * `hosted` - A web image that is kept as is.
     * * `local` - An image whose file data is available in the paste.
     * * `unresolved` - A local image whose file data is missing.
     * * `rejected` - An image that was not allowed.
     */
    kind: 'hosted' | 'local' | 'unresolved' | 'rejected';
    /**
     * Specifies the image source after cleanup.
     */
    src: string;
    /**
     * Specifies what happened to the image: `kept`, `preview`, `uploadQueued`, or `removed`.
     */
    action: 'kept' | 'preview' | 'uploadQueued' | 'removed';
    /**
     * Specifies why the image was removed.
     */
    reason?: string;
}

/**
 * Provides information about a paste cleanup event.
 *
 * @public
 */
export interface PasteCleanupArgs extends EditorComponentEventArgs {
    /**
     * Specifies the pasted content.
     * Before cleanup, this is the clipboard content. After cleanup, this is the content that will be inserted.
     * Assign a new value to replace it.
     */
    value: string;
    /**
     * Specifies where the content was copied from, such as `word`, `excel`, `googleDocs`, `browser`, or `plainText`.
     */
    pasteSource?: string;
    /**
     * Specifies the paste mode: `keepFormat`, `cleanFormat`, or `plainText`.
     */
    mode?: string;
    /**
     * Specifies the images found in the pasted content. Available only in `afterPasteCleanup`.
     */
    images?: PastedImageInfo[];
    /**
     * Specifies the local image files that will be uploaded or saved in the editor. Available only in `afterPasteCleanup`.
     */
    filesData?: File[] | null;
}


/**
 * Sidebar mode reported to panel callbacks and sidebar events:
 * * `'Push'` - Docked beside the content.
 * * `'Over'` - A drawer over the content edge.
 * * `'Floating'` - A card floating over the content area, inset from its edges.
 * * `'Auto'` - The layout is selected responsively from the editor size. The reported mode
 *   remains `'Auto'` while its rendered layout changes.
 *
 * @public
 */
export type SidebarMode = 'Push' | 'Over' | 'Floating' | 'Auto';

/**
 * View the user picks in the sidebar header view menu:
 * * `'Sidebar'` - The layout from `sidebarSettings.type` (docked when the editor is wide enough).
 * * `'Floating'` - A card floating over the content area (`'Floating'` layout).
 *
 * @public
 */
export type SidebarView = 'Sidebar' | 'Floating';

/**
 * Elements the editor creates for a sidebar panel. The panel renders its UI into them.
 *
 * @public
 * @hidden
 */
export interface SidebarPanelElements {
    /**
     * Scrolling area for the panel body, such as a message list, comment threads or versions.
     */
    content: HTMLElement;
    /**
     * Area pinned to the bottom of the sidebar, such as a prompt box or a restore button.
     * It is hidden while it is empty.
     */
    footer: HTMLElement;
    /**
     * Area in the sidebar header, before the view menu and the close button, for panel
     * actions such as a history or filter button. It is visible only while the panel is active.
     */
    actions: HTMLElement;
}

/**
 * A panel hosted in the editor sidebar. Register it with the `sidebarPanelRequest` event.
 *
 * @public
 * @hidden
 */
export interface SidebarPanel {
    /**
     * Unique identifier of the panel, used to show, hide and remove the panel.
     */
    id: string;
    /**
     * Title shown in the sidebar header while the panel is visible.
     */
    text: string;
    /**
     * CSS class of the icon shown before the title in the sidebar header.
     */
    iconCss?: string;
    /**
     * Called once, the first time the panel is shown, to render the panel UI.
     */
    render: (elements: SidebarPanelElements) => void;
    /**
     * Called each time the panel becomes the visible panel.
     */
    onShow?: () => void;
    /**
     * Called each time the panel stops being the visible panel, including when the sidebar closes.
     */
    onHide?: () => void;
    /**
     * Called when the rendered layout changes while the panel is visible. With automatic
     * sidebar settings, `mode` remains `'Auto'` as the rendered layout changes.
     */
    onLayoutChange?: (mode: SidebarMode) => void;
    /**
     * Called when the panel is removed or the editor is destroyed. Release the panel UI here.
     */
    destroy?: () => void;
}

/**
 * Event arguments for the `beforeSidebarOpen` event.
 *
 * @public
 * @hidden
 */
export interface BeforeSidebarOpenEventArgs {
    /**
     * Identifier of the panel that will be shown.
     */
    panelId: string;
    /**
     * Layout the sidebar will open in.
     */
    mode: SidebarMode;
    /**
     * Set to `true` to keep the sidebar closed.
     */
    cancel: boolean;
}

/**
 * Event arguments for the `beforeSidebarClose` event.
 *
 * @public
 * @hidden
 */
export interface BeforeSidebarCloseEventArgs {
    /**
     * Identifier of the panel that is visible.
     */
    panelId: string;
    /**
     * Layout the sidebar is shown in.
     */
    mode: SidebarMode;
    /**
     * Set to `true` to keep the sidebar open.
     */
    cancel: boolean;
}

/**
 * Editor content sent with an AI prompt:
 * * `'Auto'` - The selection when text is selected, otherwise the document.
 * * `'Selection'` - The selected text.
 * * `'Document'` - The whole document.
 * * `'None'` - No editor content.
 */
export type AIPromptContextType = 'Auto' | 'Selection' | 'Document' | 'None';

/**
 * Editor content sent with an AI prompt.
 */
export interface AIPromptContext {
    /**
     * Content that is sent: `'Selection'`, `'Document'` or `'None'`.
     */
    type: 'Selection' | 'Document' | 'None';
    /**
     * Editor content. The selection is plain text; the document is Markdown when the
     * Markdown extension is loaded, otherwise plain text. It can be changed in `beforeAIPromptSend`.
     */
    content: string;
}

/**
 * An action of the AI quick actions dropdown (`'AIQuickActions'` toolbar item).
 * The shape matches a Menu item, so the actions render in the dropdown as they are.
 */
export interface AIQuickAction {
    /**
     * Unique id. Reported in `beforeAIPromptSend` as `quickAction`.
     */
    id?: string;
    /**
     * Text shown in the dropdown.
     */
    text?: string;
    /**
     * CSS classes of the icon shown before the text.
     */
    iconCss?: string;
    /**
     * Prompt sent to the AI. An item without `prompt` and `items` opens AI Chat with the prompt input focused.
     * Ignored when `items` is set.
     */
    prompt?: string;
    /**
     * Editor content sent with the prompt. An item with `'Selection'` is disabled when no text is selected.
     */
    context?: AIPromptContextType;
    /**
     * Id of a skill from `aiAssistSettings.skills` applied to the prompt.
     */
    skill?: string;
    /**
     * Sub-items. An item with `items` opens a submenu instead of sending a prompt.
     */
    items?: AIQuickAction[];
    /**
     * Shows a separator line instead of an item.
     */
    separator?: boolean;
}

/**
 * Event arguments for the `beforeAIPromptSend` event.
 */
export interface AIPromptSendEventArgs {
    /**
     * Prompt text.
     */
    prompt: string;
    /**
     * Editor content sent with the prompt. Change `content` to send other text, or set `type` to `'None'` to send none.
     */
    context: AIPromptContext;
    /**
     * Id of the skill used by the prompt, or an empty string.
     */
    skill: string;
    /**
     * Ids of the connectors that are on for the prompt.
     */
    connectors: string[];
    /**
     * Id of the quick action that sent the prompt, or an empty string when the user typed it.
     */
    quickAction: string;
    /**
     * Set to `true` to keep the prompt from being sent.
     */
    cancel: boolean;
}

/**
 * Event arguments for the `aiResponseError` event.
 */
export interface AIResponseErrorEventArgs {
    /**
     * Id of the response that failed.
     */
    messageId: string;
    /**
     * Prompt the response answers.
     */
    prompt: string;
    /**
     * Error message.
     */
    error: string;
    /**
     * Error code reported by the provider, such as `rate_limited`.
     */
    code: string;
}

/**
 * Event arguments for the `mentionSettings.filtering` event.
 *
 * Raised after a short debounce while the user types a mention query, when the
 * application supplies its own (usually remote) search. Call `updateData` with
 * the matching users. Results for an outdated query are ignored automatically,
 * and `signal` is aborted when a newer query starts, so a slow response can never
 * overwrite newer results.
 */
export interface MentionFilteringEventArgs {
    /** The text typed after the mention character. */
    text: string;
    /** Aborted when a newer query supersedes this one. Pass it to `fetch`. */
    signal: AbortSignal | null;
    /** Supplies the matching items. Ignored when this query is no longer current. */
    updateData: (dataSource: { [key: string]: Object }[]) => void;
    /** Set to `true` to keep the current suggestions without searching. */
    cancel?: boolean;
}

/**
 * Event arguments for the `mentionSettings.mentionSelecting` event.
 *
 * Raised when the user picks a suggestion, before the mention is inserted.
 * The handler can change `id`, `label` or `kind`, or set `cancel` to keep the
 * typed text unchanged.
 */
export interface MentionSelectingEventArgs {
    /** The selected item from the data source. */
    itemData: { [key: string]: Object };
    /** Identity that will be stored (from `fields.value`). */
    id: string;
    /** Display label that will be stored, without the mention character (from `fields.text`). */
    label: string;
    /** Mention kind (from `fields.kind`, default `'user'`). */
    kind: string;
    /** Set to `true` to cancel the insertion. */
    cancel?: boolean;
}

/**
 * Event arguments for `mentionSettings.mentionInserted`.
 *
 * Raised only for a mention the local user inserted from the suggestion popup
 * (`origin: 'user'`) — never for document loading, remote collaboration
 * changes, paste, undo or redo. It is not a notification trigger on its own:
 * the application backend must validate and de-duplicate before notifying.
 */
export interface MentionInsertedEventArgs {
    /** Stored identity. */
    id: string;
    /** Stored label, without the mention character. */
    label: string;
    /** Mention kind. */
    kind: string;
    /** Always `'user'` for this event. */
    origin: 'user';
}

/**
 * Event arguments for `mentionSettings.mentionClick`.
 */
export interface MentionClickEventArgs {
    /** Identity of the clicked mention. */
    id: string;
    /** Label of the clicked mention, without the mention character. */
    label: string;
    /** Mention kind. */
    kind: string;
    /** The rendered mention element (use it to position a profile card). */
    element: HTMLElement;
    /** The original mouse or keyboard event. */
    originalEvent: MouseEvent | KeyboardEvent;
}
