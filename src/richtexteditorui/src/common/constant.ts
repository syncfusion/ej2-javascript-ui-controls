/**
 * @hidden
 */
export const destroy: string = 'destroyed';

/**
 * Raised by the toolbar for the comment items (`openCommentComposer`, `viewComments`).
 * The comments module handles it.
 *
 * @hidden
 */
export const commentToolbarAction: string = 'commentToolbarAction';

/**
 * Raised by the toolbar for the Track Changes menu items (`trackChanges`,
 * `acceptAllTrackedChanges`, `rejectAllTrackedChanges`, `acceptSelectedTrackedChanges`,
 * `rejectSelectedTrackedChanges`, `viewTrackedChanges`).
 * The Track Changes module handles it.
 *
 * @hidden
 */
export const trackChangesToolbarAction: string = 'trackChangesToolbarAction';

/**
 * Raised by the toolbar for the Version History split button: the main segment
 * (`versionHistory`) and the popup items (`saveVersion`, `openVersionHistory`).
 *
 * @hidden
 */
export const versionHistoryToolbarAction: string = 'versionHistoryToolbarAction';

/**
 * Raised by the toolbar for the `AIAssist` item. The AI Assist module handles it.
 *
 * @hidden
 */
export const aiAssistToolbarAction: string = 'aiAssistToolbarAction';

/**
 * @hidden
 */
export const bindCssClass: string = 'bindCssClass';

/**
 * @hidden
 */
export const insertTable: string = 'insertTable';

/**
 * @hidden
 */
export const insertTableBySlash: string = 'insertTableBySlash';
/**
 * @hidden
 */
export const modelChanged: string = 'modelchanged';

/**
 * @hidden
 */
export const updateContent: string = 'updateContent';

/**
 * @hidden
 */
export const beforeCommandExecute: string = 'beforeCommandExecute';

/**
 * @hidden
 */
export const commandExecuted: string = 'commandExecuted';

/**
 * @hidden
 */
export const beforeKeyAction: string = 'beforeKeyAction';

/**
 * @hidden
 */
export const change: string = 'change';

/**
 * @hidden
 */
export const focused: string = 'focus';

/**
 * @hidden
 */
export const blurred: string = 'blur';

/**
 * @hidden
 */
export const executeCommand: string = 'executeCommand';

/**
 * @hidden
 */
export const beforeQuickToolbarOpen: string = 'beforeQuickToolbarOpen';
/**
 * @hidden
 */
export const updateToolbarStatus: string = 'updateToolbarStatus';

/**
 * @hidden
 *
 * Internal observer signal emitted by the RichTextEditor whenever the
 * `updateToolbarStatus` signal arrives from the EditorCore and a toolbar
 * status refresh is required. The ToolbarModule listens for this event and
 * runs the formatting-state refresh on the toolbar UI.
 */
export const refreshToolbarStatus: string = 'refreshToolbarStatus';

/**
 * @hidden
 *
 * Internal observer event emitted by the toolbar module after the toolbar
 * item status (active states, dropdown values, color pickers) has been
 * synchronized with the current editor selection. The RichTextEditor
 * listens for this and raises the public `updatedToolbarStatus` event.
 */
export const updateTbItemsStatus: string = 'updateTbItemsStatus';

/**
 * @hidden
 */
export const editorMouseup: string = 'editor-mouseup';
/**
 * @hidden
 */
export const updatedToolbarStatus: string = 'updatedToolbarStatus';

/**
 * @hidden
 */
export const initialEnd: string = 'initial-end';

/**
 * @hidden
 */
export const toolbarRefresh: string = 'toolbar-refresh';

/**
 * @hidden
 */
export const slashCommandOpening: string = 'slash-command-opening';

/**
 * @hidden
 */
export const sourceCodeToggle: string = 'sourceCodeToggle';

/**
 * @hidden
 */
export const sourceCodeStateChanged: string = 'sourceCodeStateChanged';

/**
 * @private
 */
export const imageModelChanged: string = 'image-model-changed';

/**
 * @private
 */
export const audioModelChanged: string = 'audio-model-changed';

/**
 * @private
 */
export const audioOperations: string = 'audioOperations';

/**
 * @private
 */
export const insertAudio: string = 'insertAudio';

/**
 * @private
 */
export const closeAudioDialog: string = 'closeAudioDialog';

/**
 * @private
 */
export const videoModelChanged: string = 'video-model-changed';

/**
 * @private
 */
export const videoOperations: string = 'videoOperations';

/**
 * @private
 */
export const insertVideo: string = 'insertVideo';

/**
 * @private
 */
export const closeVideoDialog: string = 'closeVideoDialog';

/**
 * Raised when `pasteCleanupSettings` change.
 *
 * @hidden
 */
export const pasteCleanupModelChanged: string = 'paste-cleanup-model-changed';

/**
 * @hidden
 */
export const linkModelChanged: string = 'link-model-changed';

/**
 * @private
 */
export const readOnlyChanged: string = 'readOnlyChanged';

/**
 * @hidden
 */
export const insertLink: string = 'insertLink';

/**
 * @hidden
 */
export const insertImage: string = 'insertImage';

/**
 * @private
 */
export const linkOperations: string = 'linkOperations';

/**
 * @private
 */
export const imageOperations: string = 'imageOperations';

/**
 * @private
 */
export const insertCompleted: string = 'insertCompleted';

/**
 * @hidden
 */
export const quickToolbarClose: string = 'quickToolbarClose';
/**
 * @hidden
 */
export const quickToolbarOpen: string = 'quickToolbarOpen';

/**
 * @hidden
 *
 * Internal observer event raised by the toolbar renderer when a dropdown
 * popup is about to open. The payload carries the toolbar item kind and the
 * popup element so that feature extensions can decorate the popup.
 */
export const toolbarDropdownOpen: string = 'toolbar-dropdown-open';

/**
 * @hidden
 */
export const parentScroll: string = 'parent-scroll';

/**
 * @hidden
 *
 * Internal observer event raised by the RichTextEditor when a `keyup` event fires on the editor input element.
 */
export const editorKeyup: string = 'editor-keyup';
export const editorKeydown: string = 'editor-keydown';
export const linkQuickToolbar: string = 'link-quick-toolbar';

/**
 * @hidden
 *
 * Internal observer event raised by the RichTextEditor when the owner document's `selectionchange` event fires.
 */
export const editorSelectionChange: string = 'editor-selectionchange';

/**
 * @hidden
 *
 * Internal observer event raised by the RichTextEditor when the owner document's `mousedown` event fires.
 */
export const documentMouseDown: string = 'document-mousedown';

/**
 * @hidden
 *
 * Internal observer event raised by the RichTextEditor when the owner document's `mouseup` event fires.
 */
export const documentMouseUp: string = 'document-mouseup';

/**
 * @hidden
 *
 * Internal observer event raised by the RichTextEditor when the owner window's `resize` event fires.
 */
export const windowResize: string = 'window-resize';
/**
 * @hidden
 */
export const selectRange: string = 'selectRange';
/**
 * @hidden
 */
export const contentscroll: string = 'contentscroll';
/**
 * @hidden
 */
export const closeLinkDialog: string = 'closeLinkDialog';

/**
 * @hidden
 */
export const closeImageDialog: string = 'closeImageDialog';
/**
 * @hidden
 */
export const closeTableDialog: string = 'closeTableDialog';

/**
 * @hidden
 */
export const tableCellProperties: string = 'tableCellProperties';

/**
 * @hidden
 */
export const closeCellPropertiesDialog: string = 'closeCellPropertiesDialog';

/**
 * @hidden
 */
export const openTableProperties: string = 'openTableProperties';

/**
 * @hidden
 */
export const onImport: string = 'onImport';

/**
 * @hidden
 */
export const onExport: string = 'onExport';

/**
 * @hidden
 */
export const wordImporting: string = 'wordImporting';

/**
 * @hidden
 */
export const documentExporting: string = 'documentExporting';

/**
 * Raised after the sidebar opens, closes, switches panel or changes layout.
 * Payload: `{ isOpen: boolean, panelId: string | null, mode: SidebarMode | null, view: SidebarView }`.
 *
 * @hidden
 */
export const sidebarStateChanged: string = 'sidebarStateChanged';

/**
 * Internal request from an extension to register, open, close or remove a
 * shared sidebar panel. The payload is handled by `ExtensionManager`.
 *
 * @hidden
 */
export const sidebarPanelRequest: string = 'sidebarPanelRequest';

/**
 * @hidden
 */
export const toggleFullScreen: string = 'toggleFullScreen';

/**
 * @hidden
 */
export const fullScreenStateChanged: string = 'fullScreenStateChanged';

/**
 * Raised by the `FindReplace` toolbar item to open the Find and Replace dialog.
 *
 * @hidden
 */
export const findReplaceOpen: string = 'findReplaceOpen';

/** Opens the emoji palette as a UI action.
 * @hidden
 */
export const showEmojiPicker: string = 'show-emoji-picker';
