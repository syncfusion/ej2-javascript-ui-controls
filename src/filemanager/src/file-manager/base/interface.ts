import { Component, EmitType, L10n } from '@syncfusion/ej2-base';
import { Dialog, ButtonPropsModel } from '@syncfusion/ej2-popups';
import { FileManagerModel } from '../base/file-manager-model';
import { ToolbarSettingsModel, AjaxSettingsModel, ToolbarItemModel, UploadSettingsModel } from '../models/index';
import { DetailsViewSettingsModel } from '../models/details-view-settings-model';
import { TreeView, ContextMenu, MenuItemModel, ItemModel } from '@syncfusion/ej2-navigations';
import { DetailsView } from '../layout/details-view';
import { Toolbar } from '../actions/toolbar';
import { Splitter } from '@syncfusion/ej2-layouts';
import { SearchSettingsModel } from '../models/search-settings-model';
import { ContextMenuSettingsModel } from '../models/contextMenu-settings-model';
import { LargeIconsView } from '../layout';
import { NavigationPaneSettingsModel } from '../models/navigation-pane-settings-model';
import { Uploader } from '@syncfusion/ej2-inputs';
import { BreadCrumbBar, Virtualization } from '../actions';
import { PositionModel } from '@syncfusion/ej2-base/src/draggable-model';
import { MoveDialog } from '../pop-up/move-dialog';

/**
 * ValueType is a type that can be a number, string, Date, or boolean.
 */
export type ValueType = number | string | Date | boolean;

/**
 * SortComparer is a function type that takes two ValueType arguments and returns a number.
 * The function is used for comparing two values for sorting purposes.
 */
export type SortComparer = (x: ValueType, y: ValueType) => number;

/**
 * Defines the view type of the FileManager.
 * ```props
 * LargeIcons :- Displays the files and folders as large icons.
 * Details :- Displays the files and folders in a list format.
 * ```
 */
export type ViewType = 'LargeIcons' | 'Details';

/**
 * Defines the files sorting order in FileManager.
 * ```props
 * Ascending :- Indicates that the folders and files are sorted in the ascending order.
 * Descending :- Indicates that the folders and files are sorted in the descending order.
 * None :- Indicates that the folders and files are not sorted.
 * ```
 */
export type SortOrder = 'Ascending' | 'Descending' | 'None';

/**
 * Defines the Toolbar items of the FileManager.
 * ```props
 * NewFolder :- Allows you to quickly create a new folder.
 * Upload :- Allows you to quickly and easily upload files from your local computer.
 * Cut :- Allows you to remove a file or folder from its current location and move it to a different location.
 * Copy :- Allows you to create a duplicate of a file or folder and place it in a different location.
 * Paste :- Allows you to place a previously cut or copied file or folder in a new location.
 * Delete :- Allows you to remove a file or folder permanently.
 * Download :- Allows you to quickly and easily download files to your local computer.
 * Rename :- Allows you to change the name of a file or folder.
 * SortBy :- Allows you to sort files and folder by different criteria such as name, date, size, etc.
 * Refresh :- Allows you to refresh the current folder's content, showing the changes made on the folder.
 * Selection :- Allows you to select one or more files or folders.
 * View :- Allows you to change the way files and folders are displayed.
 * Details :- Allows you to see additional information about the files and folders, such as the size and date modified.
 * ```
 */
export type ToolBarItems = 'NewFolder' | 'Upload' | 'Cut' | 'Copy' | 'Paste' | 'Move' | 'Delete' | 'Download' | 'Rename' | 'SortBy' | 'Refresh' | 'Selection' | 'View' | 'Details';

/**
 * ```props
 * NewFolder :- Allows you to quickly create a new folder
 * Upload :- Allows you to quickly and easily upload files from your local computer.
 * Cut :- Allows you to remove a file or folder from its current location and move it to a different location.
 * Copy :- Allows you to create a duplicate of a file or folder and place it in a different location.
 * Paste :- Allows you to place a previously cut or copied file or folder in a new location.
 * Delete :- Allows you to remove a file or folder permanently.
 * Download :- Allows you to quickly and easily download files to your local computer.
 * Rename :- Allows you to change the name of a file or folder.
 * SortBy :- Allows you to sort files and folder by different criteria such as name, date, size, etc.
 * Refresh :- Allows you to refresh the current folder's content, showing the changes made on the folder.
 * SelectAll :- Allows you to select all the files and folders in the current folder.
 * View :- Allows you to change the way files and folders are displayed.
 * Details :- Allows you to see additional information about the files and folders, such as the size and date modified.
 * Open :- Allows you to open the selected file or folder.
 * ```
 */
export type MenuItems = 'NewFolder' | 'Upload' | 'Cut' | 'Copy' | 'Paste' | 'Move' | 'Delete' | 'Download' | 'Rename' | 'SortBy' | 'Refresh' | 'SelectAll' | 'View' | 'Details' | 'Open';

/**
 * Interfaces for File Manager Toolbar items.
 * Fields:
 * - `template`    Optional HTML/selector for a custom item template.
 * - `tooltipText`  Optional text shown when the user hovers the item.
 */
export interface IToolBarItems {
    template?: string;
    tooltipText?: string;
}
/**
 * @hidden
 * Payload used by the FileManager to notify an injected module that a
 * property of the `FileManagerModel` has changed and that the module should
 * react (e.g. refresh its UI).
 * Fields:
 * - `module`        Name of the target module expected to handle the change.
 * - `newProp`       Snapshot of the `FileManagerModel` after the change.
 * - `oldProp`       Snapshot of the `FileManagerModel` before the change.
 * - `target`        DOM element associated with the change, if any.
 * - `selectedNode`  Identifier of the currently selected tree node, if any.
 */
export interface NotifyArgs {
    module?: string;
    newProp?: FileManagerModel;
    oldProp?: FileManagerModel;
    target?: Element;
    selectedNode?: string;
}
/**
 * @hidden
 * Payload emitted after a `read` request finishes. Carries the current
 * working directory, the file list, optional error info, and the
 * `id` of the request that produced it (so async listeners can correlate
 * with the original request).
 * Fields:
 * - `cwd`                 Current working directory record (key/value).
 * - `files`               Files and folders returned for `cwd`.
 * - `error`               Present when the read failed.
 * - `details`             Optional metadata returned by the server.
 * - `id`                  Correlation id of the originating request.
 * - `isFileOpenPrevent`   Set when an `open` should be suppressed after read.
 */
export interface ReadArgs {
    cwd?: { [key: string]: Object; };
    files?: { [key: string]: Object; }[];
    error?: ErrorArgs;
    details?: Object;
    id?: string;
    isFileOpenPrevent?: boolean;
}

/**
 * @hidden
 * Minimal mouse-event payload. `target` is the DOM element that received the event.
 */
export interface MouseArgs {
    target?: Element;
}
/**
 * @hidden
 * Public type contract for the upload-step result. Not directly consumed
 * by current call sites (the upload callback uses a looser signature),
 * but exported so consumers can type their own upload handlers.
 * Fields:
 * - `files`    Uploaded file records (server-acknowledged) when successful.
 * - `error`    Server-returned error; set when the upload failed.
 * - `details`  Optional metadata returned by the server.
 */
export interface UploadArgs {
    files?: { [key: string]: Object; }[];
    error?: Object[];
    details?: Object;
}
/**
 * @hidden
 * Payload describing a single file that the user has chosen to retry
 * after a failed upload. Consumed by the retry/replace UI flow.
 * Fields:
 * - `action`  Action name to retry (`'upload'` and similar).
 * - `file`    The `FileInfo` describing the file to retry.
 */
export interface RetryArgs {
    action: string;
    file: FileInfo;
}
/**
 * @hidden
 * Error payload returned by the server for a file operation.
 * Fields:
 * - `code`        Optional machine-readable error code.
 * - `message`     Human-readable error message.
 * - `fileExists`  When the error is a duplicate-name collision, the list of
 *                 existing file names that conflicted.
 */
export interface ErrorArgs {
    code?: string;
    message?: string;
    fileExists?: string[];
}
/**
 * @hidden
 * Configuration object for dialogs created via the FileManager dialog
 * utility. Mirrors the subset of `Dialog` options the FileManager actually
 * uses.
 * Fields:
 * - `dialogName`  Action name of the dialog (e.g. `'Upload'`, `'NewFolder'`). Re-emitted as `popupName` in `BeforePopupOpenCloseEventArgs` / `PopupOpenCloseEventArgs` so consumers can branch on dialog type.
 * - `header`      Header text.
 * - `content`     Body content (string or HTML).
 * - `buttons`     Button definitions.
 * - `open`        Event fired after the dialog opens.
 * - `close`       Event fired after the dialog closes.
 */
export interface DialogOptions {
    dialogName?: string;
    header?: string;
    content?: string;
    buttons?: ButtonPropsModel[];
    open?: EmitType<Object>;
    close?: EmitType<Object>;
}
/**
 * @hidden
 * Payload emitted after a `search` request finishes.
 * Fields:
 * - `files`    Matching files/folders.
 * - `error`    Server-returned error; set when the search failed.
 * - `details`  Optional metadata returned by the server.
 */
export interface SearchArgs {
    files?: { [key: string]: Object; }[];
    error?: Object[];
    details?: Object;
}
/**
 * Describes a single file or folder entry as the FileManager exposes it
 * to consumers (e.g. as the payload of selection / drag / open events).
 *
 * Fields:
 * - `created`         ISO date string for the entry's creation time (optional).
 * - `isFile`          `true` if the entry is a file, `false` if it is a folder.
 * - `location`        Absolute server path of the entry.
 * - `modified`        ISO date string for the last modification time.
 * - `name`            Display name of the entry.
 * - `size`            Size in bytes (`0` for folders).
 * - `icon`            Server-supplied icon id; unused in `src/` (icons come from `type`).
 * - `multipleFiles`   `true` when this entry represents a multi-file selection payload.
 * - `permission`      Effective access permission for the entry.
 */
export interface FileDetails {
    created?: string;
    isFile: boolean;
    location: string;
    modified: string;
    name: string;
    size: number;
    icon: string;
    multipleFiles: boolean;
    permission: Object;
}
/**
 * Describes the access permissions that apply to a file or folder.
 *
 * Note: `download` is the only required field; the rest are optional and
 * default to permissive behaviour when omitted.
 */
export interface Permission {
    /**
     * Specifies the access permission to read a file or folder.
     */
    read?: boolean;
    /**
     * Specifies the access permission to write a file or folder.
     */
    write?: boolean;
    /**
     * Specifies the access permission to download a file or folder.
     */
    download: boolean;
    /**
     * Specifies the access permission to write the content of folder.
     */
    writeContents?: boolean;
    /**
     * Specifies the access permission to upload a file or folder.
     */
    upload?: boolean;
    /**
     * Specifies the access permission message.
     */
    message?: string;
    /**
     * Specifies the access permission to copy a file or folder.
     */
    copy?: boolean;
}
/**
 * Describes a file-system entry stored in the in-memory `fileSystemData`
 * array (the local-mode / consumer-supplied fallback used when no
 * `ajaxSettings.url` is provided — not the server response shape).
 */
export interface FileData {
    /**
     * Specifies the modified data for current item.
     */
    dateModified?: Date;
    /**
     * Specifies the created data for current item.
     */
    dateCreated?: Date;
    /**
     * Specifies the filter path representing the traversal path of current item.
     */
    filterPath?: string;
    /**
     * Specifies whether the current folder has child.
     */
    hasChild?: boolean;
    /**
     * Specifies the current item id.
     */
    id?: number | string;
    /**
     * Specifies whether the item is a file or folder.
     */
    isFile?: boolean;
    /**
     * Specifies the item name.
     */
    name?: string;
    /**
     * Specifies the parent id for the item.
     */
    parentId?: number | string;
    /**
     * Specifies the item size.
     */
    size?: number;
    /**
     * Specifies the item type like ‘.png’, ‘.jpg’, etc.
     */
    type?: string;
    /**
     * Specifies the url of the image that must be loaded within File Manager.
     */
    imageUrl?: string;
    /**
     * Specifies the access control permission.
     */
    permission?: object;
}
/**
 * @hidden
 * Public type contract for the result of a download operation. Exported
 * so consumers can type their own download handlers.
 * Fields:
 * - `files`    Downloaded file records (server-acknowledged) when successful.
 * - `error`    Server-returned error; set when the download failed.
 * - `details`  Optional metadata returned by the server.
 */
export interface DownloadArgs {
    files?: { [key: string]: Object; }[];
    error?: Object[];
    details?: Object;
}

/**
 * Payload for the `fileDragStart` / `fileDragging` / `fileDragStop` /
 * `fileDropped` events. Set `cancel` to `true` from a handler to abort
 * the drag/drop operation.
 */
export interface FileDragEventArgs {
    /**
     * Return the current items as an array of JSON object.
     */
    fileDetails?: Object[];
    /**
     * Specifies the actual event.
     */
    event?: MouseEvent & TouchEvent;
    /**
     * Specifies the current drag element.
     */
    element?: HTMLElement;
    /**
     * Specifies the current target element.
     */
    target?: HTMLElement;
    /**
     * If you want to cancel this event then, set cancel to true. Otherwise, false.
     */
    cancel?: boolean;
}
/**
 * Payload for the `beforeSend` event. Fired before any AJAX request is
 * sent to the server. Set `cancel` to `true` to suppress the request.
 */
export interface BeforeSendEventArgs {
    /**
     * Return the name of the AJAX action will be performed.
     */
    action?: string;
    /**
     * Return the AJAX details, which are send to server.
     */
    ajaxSettings?: Object;
    /**
     * If you want to cancel this event then, set cancel to true. Otherwise, false.
     */
    cancel?: boolean;
}
/**
 * Payload for the `beforeDownload` event. Fired before a file/folder is
 * downloaded. Set `cancel` to `true` to abort the download.
 */
export interface BeforeDownloadEventArgs {
    /**
     * Specifies the data to be sent to server.
     */
    data?: Object;
    /**
     * If you want to cancel this event then, set cancel to true. Otherwise, false.
     */
    cancel?: boolean;
    /**
     * Return the AJAX details, which are send to server.
     */
    ajaxSettings?: Object;
    /**
     * Specifies whether the download is performed through the form submit method or using an HTTP client instance.
     */
    useFormPost?: boolean;
}
/**
 * Payload for the `beforeImageLoad` event. Fired before an image
 * request is sent for an image — either a thumbnail or a
 * full-size preview. Consumers can switch to a Blob representation via `useImageAsUrl`.
 */
export interface BeforeImageLoadEventArgs {
    /**
     * Return the current rendering image item as an array of JSON object.
     */
    fileDetails?: Object[];
    /**
     * Specifies the URL along with custom attributes to be sent to server.
     */
    imageUrl?: string;
    /**
     * Returns the AJAX configuration details used when the `ajaxSettings` URL is specified.
     */
    ajaxSettings?: Object;
    /**
     * Specifies whether the image source should be represented as a URL or a Blob object.
     * Set this property to <c>false</c> to render the image source as a Blob (e.g., via `URL.createObjectURL(file)`), which is useful in scenarios.
     * where the File Manager must authenticate requests to access the images.
     */
    useImageAsUrl?: boolean;
}
/**
 * Payload for the `beforeFolderCreate` and `folderCreate` events. Set
 * `cancel` to `true` in `beforeFolderCreate` to abort the request.
 * `parentFolder` is supplied by the FileManager (input to the
 * operation), not produced by the handler.
 */
export interface FolderCreateEventArgs {
    /**
     * Defines whether to cancel the creation of new folder.
     */
    cancel?: boolean;
    /**
     * Defines the newly created folder name.
     */
    folderName?: string;
    /**
     * The parent folder data where the new folder will be created (input).
     */
    parentFolder?: { [key: string]: Object }[];
    /**
     * Specifies the current folder path.
     */
    path?: string;
}
/**
 * Payload for the `beforeDelete` and `delete` events. Set `cancel` to
 * `true` in `beforeDelete` to abort the operation. `itemData` is
 * supplied by the FileManager.
 */
export interface DeleteEventArgs {
    /**
     * Defines whether to cancel the delete action of file or folder.
     */
    cancel?: boolean;
    /**
     * The data of the items selected for deletion (input).
     */
    itemData?: { [key: string]: Object }[];
    /**
     * Specifies the current folder path.
     */
    path?: string;
}
/**
 * Payload for the `beforeRename` and `rename` events. Set `cancel` to
 * `true` in `beforeRename` to abort the operation. `itemData` is
 * supplied by the FileManager; `newName` is the proposed name (a
 * handler may override it).
 */
export interface RenameEventArgs {
    /**
     * Defines whether to cancel the rename operation.
     */
    cancel?: boolean;
    /**
     * Return the new name to be set for the item.
     */
    newName?: string;
    /**
     * The data of the items to be renamed (input).
     */
    itemData?: { [key: string]: Object }[];
    /**
     * Specifies the current folder path.
     */
    path?: string;
}
/**
 * Payload for the `beforeMove` / `move` events. The same payload is used
 * for both move and copy operations — `isCopy` distinguishes them.
 * Set `cancel` to `true` to abort. `itemData` is supplied by the
 * FileManager; `targetData` describes the destination.
 */
export interface MoveEventArgs {
    /**
     * Defines whether to cancel the moving of folder from current path.
     */
    cancel?: boolean;
    /**
     * Defines whether the current action is `copy`.
     */
    isCopy?: boolean;
    /**
     * The data of the items to be moved/copied (input).
     */
    itemData?: { [key: string]: Object }[];
    /**
     * Specifies the current folder path.
     */
    path?: string;
    /**
     * The data of the target folder (input).
     */
    targetData?: { [key: string]: Object };
    /**
     * Specifies the target folder path to which the item is pasted.
     */
    targetPath?: string;
}
/**
 * Payload for the `search` event. Fires after a server-side search
 * completes; carries the matching entries and the search parameters
 * that were used.
 */
export interface SearchEventArgs {
    /**
     * Return the search results which matches the entered search character.
     */
    searchResults?: { [key: string]: Object }[];
    /**
     * Specifies whether the default search action must be cancel.
     */
    cancel?: boolean;
    /**
     * Specifies the current folder path where the search action takes place.
     */
    path?: string;
    /**
     * Specifies the search text which is entered in the input element.
     */
    searchText?: string;
    /**
     * Specifies the searching of file or folder is case sensitive or not.
     */
    caseSensitive?: boolean;
    /**
     * Specifies whether the user has permission to view hidden items.
     */
    showHiddenItems?: boolean;
}
/**
 * Payload for the `success` event. Fires after any AJAX file operation
 * completes successfully.
 */
export interface SuccessEventArgs {
    /**
     * Return the name of the AJAX action will be performed.
     */
    action?: string;
    /**
     * Return the AJAX details which are send to server.
     */
    result?: Object;
}
/**
 * Payload for the `failure` event. Fires when an AJAX file operation
 * fails. `error` carries the server's error details.
 */
export interface FailureEventArgs {
    /**
     * Return the name of the AJAX action will be performed.
     */
    action?: string;
    /**
     * Return the AJAX details, which are send to server.
     */
    error?: Object;
}
/**
 * Payload for the `fileLoad` event. Fires for each file/folder element
 * rendered by the current view (`module`).
 */
export interface FileLoadEventArgs {
    /**
     * Return the current rendering item.
     */
    element?: HTMLElement;
    /**
     * Return the current rendering item as JSON object.
     */
    fileDetails?: Object;
    /**
     * Return the name of the rendering module in File Manager.
     */
    module?: string;
}
/**
 * Defines the values for the action that triggers the `fileOpen` event in the File Manager.
 * ```props
 * DoubleClick :- The `fileOpen` event is triggered when a file or folder is opened through a mouse double-click or touch double-tap action.
 * KeyboardEnter :- The `fileOpen` event is triggered when a file or folder is opened through the Enter key press.
 * ContextMenu :- The `fileOpen` event is triggered when the Open action is performed through the context menu.
 * DragAndDrop :- The `fileOpen` event is triggered when folder navigation occurs as part of a drag-and-drop operation.
 * ```
 */
export enum FileOpenAction {
    /**
     * Specifies that the `fileOpen` event is triggered through a mouse double-click or touch double-tap action.
     */
    DoubleClick = 'DoubleClick',
    /**
     * Specifies that the `fileOpen` event is triggered through the Enter key press.
     */
    KeyboardEnter = 'KeyboardEnter',
    /**
     * Specifies that the `fileOpen` event is triggered through the Open option in the context menu.
     */
    ContextMenu = 'ContextMenu',
    /**
     * Specifies that the `fileOpen` event is triggered through a drag-and-drop folder navigation action.
     */
    DragAndDrop = 'DragAndDrop'
}
/**
 * Payload for the `fileOpen` event. Fires when a file or folder is
 * opened (via double-click, Enter, context menu, or drag-and-drop nav).
 * Set `cancel` to `true` to abort the open.
 */
export interface FileOpenEventArgs {
    /**
     * If you want to cancel this event then, set cancel to true. Otherwise, false.
     */
    cancel?: boolean;
    /**
     * Return the currently selected item as JSON object.
     */
    fileDetails?: Object;
    /**
     * Returns the name of the target module in file manager.
     */
    module?: string;
    /**
     * Defines the action that triggered the `fileOpen` event.
     * The available actions are as follows:
     * - `DoubleClick` - The `fileOpen` event is triggered through a mouse double-click or touch double-tap action.
     * - `KeyboardEnter` - The `fileOpen` event is triggered through the Enter key press.
     * - `ContextMenu` - The `fileOpen` event is triggered through the Open option in the context menu.
     * - `DragAndDrop` - The `fileOpen` event is triggered through a drag-and-drop folder navigation action.
     */
    action?: FileOpenAction;
}
/**
 * Payload for the `popupOpen` / `popupClose` events. Fires when a
 * FileManager dialog (alert / confirm / rename / new-folder / upload
 * / details) is opened or closed.
 */
export interface PopupOpenCloseEventArgs {
    /**
     * Returns the current dialog component instance.
     */
    popupModule?: Dialog;
    /**
     * Returns the current dialog element.
     */
    element: HTMLElement;
    /**
     * Returns the current dialog action name.
     */
    popupName: string;
}
/**
 * Payload for the `beforePopupOpen` / `beforePopupClose` events.
 * Set `cancel` to `true` to prevent the dialog from opening or closing.
 */
export interface BeforePopupOpenCloseEventArgs {
    /**
     * Returns the current dialog component instance.
     */
    popupModule: Dialog;
    /**
     * Returns the current dialog action name.
     */
    popupName: string;
    /**
     * Prevents the dialog from opening when it is set to true.
     */
    cancel: boolean;
    /**
     * Returns the current file path.
     */
    currentPath?: string;
}
/**
 * Payload for the `fileSelect` event. Fires after a file/folder
 * selection change in the active view.
 */
export interface FileSelectEventArgs {
    /**
     * Return the name of action like select or unselect.
     */
    action?: string;
    /**
     * Return the currently selected item as JSON object.
     */
    fileDetails?: Object;
    /**
     * Defines whether event is triggered by interaction or not.
     */
    isInteracted?: boolean;
}
/**
 * Payload for the `fileSelection` event. Fires while selection is
 * changing; set `cancel` to `true` to reject the change.
 */
export interface FileSelectionEventArgs {
    /**
     * Return the name of action like select or unselect.
     */
    action?: string;
    /**
     * Defines the cancel selected file or folder.
     */
    cancel?: boolean;
    /**
     * Return the currently selected item as JSON object.
     */
    fileDetails?: Object;
    /**
     * Defines whether event is triggered by interaction or not.
     */
    isInteracted?: boolean;
    /**
     * Specifies the actual target.
     */
    target?: Element;
}
/**
 * Payload for the `toolbarCreate` event. Fires while the toolbar is
 * being constructed; consumers may replace `items` to customise it.
 */
export interface ToolbarCreateEventArgs {
    /**
     * Return an array of items that is used to configure toolbar content.
     */
    items: ItemModel[];
}
/**
 * Payload for the `toolbarClick` event. Fires when a toolbar item is
 * clicked. Set `cancel` to `true` to suppress the default action.
 */
export interface ToolbarClickEventArgs {
    /**
     * If you want to cancel this event then, set cancel to true. Otherwise, false.
     */
    cancel: boolean;
    /**
     * Return the currently selected folder/file items as an array of JSON object.
     */
    fileDetails: Object[];
    /**
     * Return the currently clicked toolbar item as JSON object.
     */
    item: ItemModel;
}
/**
 * Payload for the `menuClick` event. Fires when a context menu item
 * is clicked. Set `cancel` to `true` to suppress the default action.
 */
export interface MenuClickEventArgs {
    /**
     * If you want to cancel this event then, set cancel to true. Otherwise, false.
     */
    cancel?: boolean;
    /**
     * Return the currently clicked context menu item.
     */
    element?: HTMLElement;
    /**
     * Return the currently selected folder/file items as an array of JSON object.
     */
    fileDetails?: Object[];
    /**
     * Return the currently clicked context menu item as JSON object.
     */
    item?: MenuItemModel;
}
/**
 * Payload for the `menuOpen` event. Fires before a context menu opens.
 * Consumers can cancel (`cancel = true`) or replace `items`.
 */
export interface MenuOpenEventArgs {
    /**
     * If you want to cancel this event then, set cancel to true. Otherwise, false.
     */
    cancel?: boolean;
    /**
     * Returns the current context menu element.
     */
    element?: HTMLElement;
    /**
     * Returns the target folder/file item as an array of JSON object.
     */
    fileDetails?: Object[];
    /**
     * Returns the current context menu items as JSON object.
     */
    items?: MenuItemModel[];
    /**
     * Returns the instance of context menu component.
     */
    menuModule?: ContextMenu;
    /**
     * Returns whether the current context menu is sub-menu or not.
     */
    isSubMenu?: boolean;
    /**
     * Returns the target element of context menu.
     */
    target?: Element;
    /**
     * Returns the current context menu type based on current target.
     */
    menuType?: string;
}
/**
 * Payload for the `menuClose` event. Fires when a context menu is
 * closing. Set `cancel` to `true` to keep it open.
 */
export interface MenuCloseEventArgs {
    /**
     * If you want to cancel this event then, set cancel to true. Otherwise, false.
     */
    cancel?: boolean;
    /**
     * Returns the current context menu element.
     */
    element?: HTMLElement;
    /**
     * Specifies the actual event.
     */
    event?: Event;
    /**
     * Returns whether the current context menu is focused or not.
     */
    isFocused?: boolean;
    /**
     * Returns the target folder/file item as an array of JSON object.
     */
    fileDetails?: Object[];
    /**
     * Returns the current context menu items as JSON object.
     */
    items?: MenuItemModel[];
    /**
     * Returns the parent context menu item as JSON object.
     */
    parentItem?: MenuItemModel;
    /**
     * Returns the current context menu type based on current target.
     */
    menuType?: string;
}
/**
 * Payload for the `uploadListCreate` event. Fires for each item as
 * the upload-list row is created, so consumers can customise the row.
 */
export interface UploadListCreateArgs {
    /**
     * Return the current file item element.
     */
    element: HTMLElement;
    /**
     * Return the current rendering file item data as file object.
     */
    fileInfo: FileInfo;
    /**
     * Return the index of the file item in the file list.
     */
    index: number;
    /**
     * Return whether the file is preloaded.
     */
    isPreload: boolean;
}
/**
 * Describes a single file participating in an upload operation.
 *
 * This shape mirrors the Syncfusion Uploader's `FileInfo` (the source of
 * the payload in `uploadListCreate` / `RetryArgs.file`); both `status`
 * and `statusCode` are inherited from there and the exact state tokens
 * are documented per-field below.
 */
export interface FileInfo {
    /**
     * Returns the upload file name.
     */
    name: string;
    /**
     * Returns the details about upload file.
     */
    rawFile: string | Blob;
    /**
     * Returns the size of file in bytes.
     */
    size: number;
    /**
     * Returns the status of the file.
     */
    status: string;
    /**
     * Returns the MIME type of file as a string. Returns empty string if the file's type is not determined.
     */
    type: string;
    /**
     * Returns the list of validation errors (if any).
     */
    validationMessages: ValidationMessages;
    /**
     * Returns the current state of the file such as Failed, Canceled, Selected, Uploaded, or Uploading.
     */
    statusCode: string;
    /**
     * Returns where the file selected from, to upload.
     */
    fileSource?: string;
}
/**
 * Validation error messages produced for an upload `FileInfo`.
 * Each field is populated when the corresponding `UploadSettings`
 * rule is violated (e.g. file too small / too large).
 */
export interface ValidationMessages {
    /**
     * Returns the minimum file size validation message, if selected file size is less than the specified minFileSize property.
     */
    minSize?: string;
    /**
     * Returns the maximum file size validation message, if selected file size is less than specified maxFileSize property.
     */
    maxSize?: string;
}

/**
 * @hidden
 * Internal contract implemented by the main `FileManager` component.
 *
 * Exposes the runtime state shared between the base component and the
 * seven optional feature modules (Toolbar, DetailsView, LargeIconsView,
 * NavigationPane, ContextMenu, BreadCrumbBar, Virtualization). Modules
 * are wired up by extending `Component<HTMLElement>` and reading/writing
 * the fields below.
 *
 * Public configuration is declared on
 * `FileManagerModel` — this interface is the in-memory companion that
 * adds internal-only state, child-module references, and lifecycle flags.
 */
export interface IFileManager extends Component<HTMLElement> {
    hasId: boolean;
    pathNames: string[];
    pathId: string[];
    _savedPath: string;
    _savedPathNames: string[];
    _savedPathId: string[];
    originalPath: string;
    filterPath: string;
    filterId: string;
    expandedId: string;
    itemData: Object[];
    visitedData: Object;
    visitedItem: Element;
    feParent: Object[];
    feFiles: Object[];
    ajaxSettings: AjaxSettingsModel;
    fileSystemData: { [key: string]: Object }[];
    toolbarSettings: ToolbarSettingsModel;
    toolbarItems: ToolbarItemModel[];
    detailsViewSettings: DetailsViewSettingsModel;
    dialogObj: Dialog;
    viewerObj: Dialog;
    extDialogObj: Dialog;
    moveDialogObj: MoveDialog;
    splitterObj: Splitter;
    breadCrumbBarNavigation: HTMLElement;
    breadCrumbNavElement: HTMLElement;
    searchSettings: SearchSettingsModel;
    activeElements: Element[];
    contextMenuSettings: ContextMenuSettingsModel;
    contextmenuModule?: IContextMenu;
    navigationPaneSettings: NavigationPaneSettingsModel;
    targetPath: string;
    activeModule: string;
    selectedNodes: string[];
    previousPath: string[];
    nextPath: string[];
    navigationpaneModule: ITreeView;
    largeiconsviewModule: LargeIconsView;
    breadcrumbbarModule: BreadCrumbBar;
    virtualizationModule: Virtualization;
    toolbarSelection: boolean;
    duplicateItems: string[];
    duplicateRecords: Object[];
    fileAction: string;
    replaceItems: string[];
    createdItem: { [key: string]: Object; };
    renamedItem: { [key: string]: Object; };
    renamedId: string;
    uploadItem: string[];
    fileLength: number;
    detailsviewModule: DetailsView;
    toolbarModule: Toolbar;
    fileView: string;
    isDevice: boolean;
    isMobile: boolean;
    isBigger: boolean;
    isFile: boolean;
    allowMultiSelection: boolean;
    showItemCheckBoxes: boolean;
    selectedItems: string[];
    layoutSelectedItems: string[];
    sortOrder: SortOrder;
    sortBy: string;
    sortComparer: SortComparer | string;
    actionRecords: Object[];
    activeRecords: Object[];
    pasteNodes: string[];
    responseData: { [key: string]: Object; };
    existingFileCount: number;
    isCut: boolean;
    filterData: Object;
    isFiltered: boolean;
    isSortByClicked: boolean;
    isLayoutChange: boolean;
    isSearchCut: boolean;
    isPasteError: boolean;
    isDuplicateHandlingByMove: boolean;
    isSameAction: boolean;
    currentItemText: string;
    renameText: string;
    view: ViewType;
    isPathDrag: boolean;
    enablePaste: boolean;
    showThumbnail: boolean;
    allowDragAndDrop: boolean;
    enableRtl: boolean;
    rootAliasName: string;
    path: string;
    popupTarget: HTMLElement | string;
    folderPath: string;
    showFileExtension: boolean;
    enablePersistence: boolean;
    enableVirtualization: boolean;
    showHiddenItems: boolean;
    persistData: boolean;
    localeObj: L10n;
    uploadObj: Uploader;
    cssClass: string;
    searchedItems: Object[];
    searchWord: string;
    retryFiles: FileInfo[];
    retryArgs: RetryArgs[];
    isApplySame: boolean;
    isRetryOpened: boolean;
    dragData: { [key: string]: Object; }[];
    dragNodes: string[];
    dragPath: string;
    dropPath: string;
    dropData: Object;
    virtualDragElement: HTMLElement;
    isDragDrop: boolean;
    isSearchDrag: boolean;
    targetModule: string;
    treeExpandTimer: number;
    dragCursorPosition: PositionModel;
    isDropEnd: boolean;
    dragCount: number;
    droppedObjects: Object[];
    uploadEventArgs: BeforeSendEventArgs;
    destinationPath: string;
    enableHtmlSanitizer: boolean;
    refreshLayout(): void;
    traverseBackward(): void;
    restoreFocus(): void;
    isMac: boolean;
    oldView: string;
    oldPath: string;
    navigationPaneTemplate: string | Function;
    largeIconsTemplate: string | Function;
    uploadSettings: UploadSettingsModel;
}


/**
 * @hidden
 * Internal contract implemented by the `NavigationPane` module.
 * Exposes the folder-tree view plus a small set of operations used by
 * the rest of the FileManager (node removal, duplicate detection,
 * opening a file via context menu).
 *
 * Note: `Function` is used for callback-typed fields (e.g. `removeNode`,
 * `duplicateFiles`, `openFileOnContextMenuClick`) where the precise
 * signature varies by call site. These are kept as `Function` to avoid
 * breaking implementers; do not change without a coordinated update.
 */
export interface ITreeView extends Component<HTMLElement> {
    treeObj: TreeView;
    removeNode: Function;
    removeNodes: string[];
    duplicateFiles: Function;
    rootID: string;
    activeNode: Element;
    openFileOnContextMenuClick: Function;
    previousSelected: string[];
}

/**
 * @hidden
 * Internal contract implemented by the `ContextMenu` module.
 * Exposes the Syncfusion `ContextMenu` instance plus the FileManager's
 * thin wrapper API (disable / enable / look up items by id or text)
 * and the `beforeOpen` hook used to filter items per target.
 */
export interface IContextMenu extends Component<HTMLElement> {
    disableItem(items: string[]): void;
    enableItems(items: string[], enable?: boolean, isUniqueId?: boolean): void;
    getItemIndex(item: string): number;
    contextMenu: ContextMenu;
    contextMenuBeforeOpen: Function;
    items: MenuItemModel[];
}
