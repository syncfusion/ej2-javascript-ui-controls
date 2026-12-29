/**
 * Toolbar action handler.
 *
 * Routes toolbar actions, executes commands, and asks the toolbar
 * status updater to re-sync the toolbar after every interaction. All
 * visual-state concerns (active-class management, dropdown launcher text,
 * color picker value, etc.) are owned by {@link ToolbarStatusUpdater}.
 * This handler is intentionally thin: it just runs the command and
 * requests a refresh.
 */

import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { IColorPickerEventArgs } from '../toolbar-interface';
import { EditorCommandExecutor } from './editor-integration';
import { ToolbarRenderer } from './toolbar-renderer';
import { ColorCommand } from '../../controller/interface';
import { RichTextEditorUI } from '../../richtexteditor-ui/index';
import { DialogType } from '../../common/enum';
import * as events from '../../common/constant';
import { BaseQuickToolbar } from './base-quick-toolbar';

/** Items that open a dialog, so the Text quick toolbar closes instead of staying open. */
const DIALOG_OPENING_COMMANDS: readonly string[] = ['image', 'video', 'audio', 'createLink', 'editLink', 'table'];
/** Track Changes menu commands handled by the Track Changes module. */
const TRACK_CHANGES_TOOLBAR_COMMANDS: readonly string[] = [
    'trackChanges', 'acceptAllTrackedChanges', 'rejectAllTrackedChanges', 'acceptSelectedTrackedChanges',
    'rejectSelectedTrackedChanges', 'viewTrackedChanges'
];
/** Version History split button commands handled by the Version History module. */
const VERSION_HISTORY_TOOLBAR_COMMANDS: readonly string[] = ['versionHistory', 'saveVersion', 'openVersionHistory'];
const VIDEO_QUICK_TOOLBAR_COMMANDS: readonly string[] = [
    'captionVideo', 'alignVideo', 'setAlignVideo',
    'displayVideo', 'inlineVideo', 'breakVideo', 'wrapTextVideo',
    'setWrapTextVideo', 'dimensionVideo', 'replaceVideo', 'playbackVideo', 'removeVideo'
];

const AUDIO_QUICK_TOOLBAR_COMMANDS: readonly string[] = [
    'captionAudio', 'alignAudio', 'setAlignAudio',
    'displayAudio', 'inlineAudio', 'breakAudio', 'wrapTextAudio',
    'setWrapTextAudio', 'replaceAudio', 'playbackAudio', 'removeAudio'
];

const IMAGE_QUICK_TOOLBAR_COMMANDS: readonly string[] = [
    'altText', 'caption', 'alignImage', 'setAlignImage',
    'displayImage', 'inlineImage', 'breakImage', 'wrapTextImage',
    'setWrapTextImage', 'dimensionImage', 'replaceImage', 'removeImage'
];


/** Notifies the toolbar to refresh its status. */
export type ToolbarStatusRefresh = () => void;

/**
 * Handles toolbar interactions:
 * - Executes commands
 * - Enforces read-only mode
 * - Syncs editor state
 * - Delegates complex controls
 * - Requests a toolbar status refresh after each interaction
 */
export class ToolbarActionHandler {

    /** Per-item custom handlers for complex controls */
    private handlers: { [itemId: string]: ToolbarItemHandler };

    /** Executes commands on the headless editor */
    private controller: EditorCommandExecutor;

    /** RTE instance for raising events */
    private editorInstance: IRichTextEditorMinimal;

    /** Renderer for applying visual state changes */
    private renderer: ToolbarRenderer;

    /** Optional toolbar status refresh callback. */
    private statusRefresh: ToolbarStatusRefresh | null;

    constructor(
        controller: EditorCommandExecutor,
        editorInstance: IRichTextEditorMinimal,
        renderer: ToolbarRenderer,
        statusRefresh?: ToolbarStatusRefresh
    ) {
        this.controller = controller;
        this.editorInstance = editorInstance;
        this.renderer = renderer;
        this.handlers = {};
        this.statusRefresh = statusRefresh || null;
    }

    /*
     * Sets (or replaces) the toolbar status refresh callback. The host can
     * wire it up after construction if it isn't available at construct time.
     *
     * @param {ToolbarStatusRefresh | null} callback - The refresh callback
     * @returns {void}
     */
    public setStatusRefresh(callback: ToolbarStatusRefresh | null): void {
        this.statusRefresh = callback;
    }

    /*
     * Handles toolbar item clicks.
     *
     * Executes the item's command and refreshes toolbar status.
     *
     * @param itemId - Clicked item ID
     * @param item - Item reference
     * @param originalEvent - Source event
     */
    public handleItemClick(itemId: string, item: ItemRef, originalEvent: Event, parent?: RichTextEditorUI): void {
        const rte: IRichTextEditorMinimal | null | undefined = parent;
        if (!rte || !item || !item.command) {
            return;
        }
        if (item.command === 'print') {
            if (rte.enabled !== false) {
                parent.ui.print();
            }
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'openCommentComposer' || item.command === 'viewComments') {
            // Viewing comments stays available in a read-only editor; the module refuses changes itself.
            if (parent) {
                parent.notify(events.commentToolbarAction, { member: item.id, command: item.command, args: originalEvent });
            }
            this.requestStatusRefresh();
            return;
        }
        if (VERSION_HISTORY_TOOLBAR_COMMANDS.indexOf(item.command) !== -1) {
            // The History panel opens in a read-only editor too; the module refuses changes itself.
            parent.notify(events.versionHistoryToolbarAction, { member: item.id, command: item.command, args: originalEvent });
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'emojiPicker') {
            const event: Event = (originalEvent as Event & { originalEvent?: Event }).originalEvent || originalEvent;
            parent.notify(events.showEmojiPicker, { event: event });
            return;
        }
        if (item.command === 'findReplace') {
            // The dialog opens in a read-only editor too; it disables Replace itself.
            parent.notify(events.findReplaceOpen, { member: item.id, args: originalEvent });
            return;
        }
        if (item.command === 'aiAssist') {
            // Opening the AI Chat sidebar stays available in a read-only editor; inserting a response is refused there.
            parent.notify(events.aiAssistToolbarAction, { member: item.id, command: item.command, args: originalEvent });
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'sourceCode') {
            parent.notify(events.sourceCodeToggle, {
                operation: 'toggle',
                isInteracted: true
            });
            this.requestStatusRefresh();
            return;
        }
        if (rte.enabled === false || rte.readOnly) {
            return;
        }
        const clickTarget: HTMLElement | null = originalEvent && originalEvent.target
            ? originalEvent.target as HTMLElement
            : null;
        const insideOpenDialog: boolean = !!clickTarget && !!clickTarget.closest('.e-popup-open.e-dialog');
        if (parent) {
            this.hideTablePopup(parent, item.command);
        }
        const closedDialogs: { link: boolean; image: boolean; video: boolean; audio: boolean; table: boolean } = parent && !insideOpenDialog
            ? this.closeAllDialogsAndHideQuickToolbars(parent, this.renderer.getToolbarContext())
            : { link: false, image: false, video: false, audio: false, table: false };
        this.hideTextQuickToolbarForDialog(parent, item.command);
        if ((item.command === 'createLink' || item.command === 'editLink') && closedDialogs.link) {
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'image' && closedDialogs.image) {
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'video' && closedDialogs.video) {
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'audio' && closedDialogs.audio) {
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'audio') {
            const audioOpener: (() => void) | null | undefined = (this.editorInstance as unknown as {
                openAudioDialog?: (() => void) | null | undefined;
            }).openAudioDialog;
            if (typeof audioOpener === 'function') {
                audioOpener();
                this.requestStatusRefresh();
                return;
            }
        }
        if (item.command === 'video') {
            const videoOpener: (() => void) | null | undefined = (this.editorInstance as unknown as {
                openVideoDialog?: (() => void) | null | undefined;
            }).openVideoDialog;
            if (typeof videoOpener === 'function') {
                videoOpener();
                this.requestStatusRefresh();
                return;
            }
        }
        if (item.command === 'image') {
            const opener: (() => void) | null | undefined = (this.editorInstance as unknown as {
                openImageDialog?: (() => void) | null | undefined;
            }).openImageDialog;
            if (typeof opener === 'function') {
                opener();
                this.requestStatusRefresh();
                return;
            }
        }
        const selection: Selection = parent.inputElement.ownerDocument.getSelection();
        switch (item.command) {
        case 'createLink':
        case 'editLink':
            if (parent) {
                parent.notify(events.insertLink, {
                    member: 'link',
                    item: item,
                    originalEvent: originalEvent,
                    selection: selection
                });
            }
            this.requestStatusRefresh();
            return;
        case 'copyLink':
        case 'openLink':
        case 'removeLink':
            if (parent) {
                parent.notify(events.linkOperations, {
                    member: 'link',
                    item: item,
                    originalEvent: originalEvent,
                    selection: selection
                });
            }
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'tableCellProperties') {
            parent.notify(events.tableCellProperties, {});
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'tableProperties') {
            parent.notify(events.openTableProperties, {});
            this.requestStatusRefresh();
            return;
        }
        if (item.command && AUDIO_QUICK_TOOLBAR_COMMANDS.indexOf(item.command) !== -1) {
            parent.notify(events.audioOperations, {
                member: 'audio',
                item: item,
                originalEvent: originalEvent,
                selection: selection
            });
            this.requestStatusRefresh();
            return;
        }
        if (item.command && VIDEO_QUICK_TOOLBAR_COMMANDS.indexOf(item.command) !== -1) {
            parent.notify(events.videoOperations, {
                member: 'video',
                item: item,
                originalEvent: originalEvent,
                selection: selection
            });
            this.requestStatusRefresh();
            return;
        }
        if (item.command && IMAGE_QUICK_TOOLBAR_COMMANDS.indexOf(item.command) !== -1) {
            parent.notify(events.imageOperations, {
                member: 'image',
                item: item,
                originalEvent: originalEvent,
                selection: selection
            });
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'importWord' || item.command === 'importHTML' || item.command === 'importMarkdown') {
            if (parent) {
                parent.notify(events.onImport, {
                    member: item.id,
                    command: item.command,
                    args: originalEvent
                });
            }
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'exportWord' || item.command === 'exportPdf' ||
                item.command === 'exportHTML' || item.command === 'exportMarkdown') {
            if (parent) {
                parent.notify(events.onExport, {
                    member: item.id,
                    command: item.command,
                    args: originalEvent
                });
            }
            this.requestStatusRefresh();
            return;
        }
        if (item.command === 'fullScreen') {
            if (parent) {
                parent.notify(events.toggleFullScreen, { member: item.id, args: originalEvent });
            }
            this.requestStatusRefresh();
            return;
        }
        if (this.controller && this.controller.process) {
            const mouseEvent: MouseEvent = originalEvent as MouseEvent;
            this.controller.process(this.editorInstance, item.command, mouseEvent);
        }
        this.requestStatusRefresh();
    }

    /**
     * Handles dropdown and split-button selections.
     *
     * Executes the selected command and refreshes toolbar status.
     *
     * @param {string} itemId - Parent item ID
     * @param {Object} args - Selection arguments (command / value)
     * @param {string} args.command - The command to execute
     * @param {unknown} args.value - The command value
     * @returns {void}
     * @hidden
     */
    public handleSelect(itemId: string, args: { command?: string; value?: unknown }): void {
        const command: string = args && typeof args.command === 'string' ? args.command : '';
        if (!command) {
            return;
        }
        const value: unknown = (args && typeof args !== 'undefined' && 'value' in args) ? args.value : undefined;
        if (command === 'openCommentComposer' || command === 'viewComments') {
            this.editorInstance.notify(events.commentToolbarAction, { member: itemId, command: command, args: undefined });
            this.requestStatusRefresh();
            return;
        }
        if (TRACK_CHANGES_TOOLBAR_COMMANDS.indexOf(command) !== -1) {
            // The module runs the checks (read-only, canResolve, changeResolving); viewing changes stays available read-only.
            this.editorInstance.notify(events.trackChangesToolbarAction, { member: itemId, command: command, args: undefined });
            this.requestStatusRefresh();
            return;
        }
        if (VERSION_HISTORY_TOOLBAR_COMMANDS.indexOf(command) !== -1) {
            this.editorInstance.notify(events.versionHistoryToolbarAction, { member: itemId, command: command, args: undefined });
            this.requestStatusRefresh();
            return;
        }
        if (AUDIO_QUICK_TOOLBAR_COMMANDS.indexOf(command) !== -1) {
            this.editorInstance.notify(events.audioOperations, {
                member: 'audio',
                item: { id: itemId, command: command },
                value: value
            });
            this.requestStatusRefresh();
            return;
        }
        if (VIDEO_QUICK_TOOLBAR_COMMANDS.indexOf(command) !== -1) {
            this.editorInstance.notify(events.videoOperations, {
                member: 'video',
                item: { id: itemId, command: command },
                value: value
            });
            this.requestStatusRefresh();
            return;
        }
        if (IMAGE_QUICK_TOOLBAR_COMMANDS.indexOf(command) !== -1) {
            this.editorInstance.notify(events.imageOperations, {
                member: 'image',
                item: { id: itemId, command: command },
                value: value
            });
            this.requestStatusRefresh();
            return;
        }
        if (command === 'importWord' || command === 'importHTML' || command === 'importMarkdown') {
            this.editorInstance.notify(events.onImport, {
                member: itemId,
                command: command,
                args: undefined
            });
            this.requestStatusRefresh();
            return;
        }
        if (command === 'exportWord' || command === 'exportPdf' ||
                command === 'exportHTML' || command === 'exportMarkdown') {
            this.editorInstance.notify(events.onExport, {
                member: itemId,
                command: command,
                args: undefined
            });
            this.requestStatusRefresh();
            return;
        }
        if (this.controller.process) {
            this.controller.process(this.editorInstance, command, undefined, value);
        }
        this.requestStatusRefresh();
    }

    /**
     * Closes open dialogs and hides quick toolbars that this interaction does not own.
     *
     * @param {RichTextEditorUI} parent - The parent editor instance.
     * @param {'Image' | 'Audio' | 'Video' | 'Table' | 'Link' | 'Text' | null} skipQuickToolbarContext - Quick toolbar to leave open.
     * @returns {Object} Dialogs that were open and are now closed.
     * @hidden
     */
    public closeAllDialogsAndHideQuickToolbars(
        parent: RichTextEditorUI,
        skipQuickToolbarContext?: 'Image' | 'Audio' | 'Video' | 'Table' | 'Link' | 'Text' | null
    ): { link: boolean; image: boolean; video: boolean; audio: boolean; table: boolean } {
        const closed: { link: boolean; image: boolean; video: boolean; audio: boolean; table: boolean } =
            { link: false, image: false, video: false, audio: false, table: false };
        if (!parent) {
            return closed;
        }
        // Hide quick toolbars (skip the one matching the provided context if it's from quick toolbar)
        if (parent.quickToolbarModule) {
            if (skipQuickToolbarContext) {
                // If called from quick toolbar, hide all except the current one
                const toolbarModule: unknown = parent.quickToolbarModule;
                const cast: { quickToolbars?: { [key: string]: unknown } } =
                    toolbarModule as { quickToolbars?: { [key: string]: unknown } };
                const quickToolbars: { [key: string]: unknown } = cast.quickToolbars;
                if (quickToolbars) {
                    for (const type of Object.keys(quickToolbars)) {
                        if (type !== skipQuickToolbarContext) {
                            const toolbar: unknown = quickToolbars[type as string];
                            if (toolbar && (toolbar as { hidePopup?: () => void }).hidePopup) {
                                (toolbar as { hidePopup: () => void }).hidePopup();
                            }
                        }
                    }
                }
            } else {
                parent.quickToolbarModule.hideQuickToolbars();
            }
        }
        // Close dialogs by type
        if (parent.linkModule && (parent.linkModule as unknown as { dialogModel?: unknown }).dialogModel) {
            parent.closeDialog(DialogType.InsertLink);
            closed.link = true;
        }
        if (parent.imageModule && (parent.imageModule as unknown as { dialog?: unknown }).dialog) {
            parent.closeDialog(DialogType.InsertImage);
            closed.image = true;
        }
        if (parent.videoModule && (parent.videoModule as unknown as { hasOpenDialog?: () => boolean }).hasOpenDialog()) {
            parent.closeDialog(DialogType.InsertVideo);
            closed.video = true;
        }
        if (parent.audioModule && (parent.audioModule as unknown as { hasOpenDialog?: () => boolean }).hasOpenDialog()) {
            parent.closeDialog(DialogType.InsertAudio);
            closed.audio = true;
        }
        if (parent.tableModule && ((parent.tableModule as unknown as { tableDialog?: unknown }).tableDialog ||
            parent.tableModule.isPropertiesDialogOpen())) {
            parent.closeDialog(DialogType.InsertTable);
            closed.table = true;
        }
        if (parent.tableModule && (parent.tableModule as unknown as { cellPropertiesDialog?: unknown }).cellPropertiesDialog) {
            parent.notify(events.closeCellPropertiesDialog, {});
        }
        return closed;
    }

    /**
     * The Text quick toolbar stays open after formatting, but closes when the item opens a dialog.
     *
     * @param {RichTextEditorUI} parent - The parent editor instance.
     * @param {string} command - The command of the clicked item.
     * @returns {void}
     * @hidden
     */
    public hideTextQuickToolbarForDialog(parent: RichTextEditorUI, command: string): void {
        if (!parent || !parent.quickToolbarModule || this.renderer.getToolbarContext() !== 'Text' ||
            DIALOG_OPENING_COMMANDS.indexOf(command) === -1) {
            return;
        }
        const textToolbar: BaseQuickToolbar | null = parent.quickToolbarModule.getToolbar('Text');
        if (textToolbar && textToolbar.isRendered) {
            textToolbar.hidePopup();
        }
    }

    /**
     * Closes the table grid popup when another toolbar item is used. The Table button passes `'table'`
     * and is left alone so its own click toggles the grid.
     *
     * @param {RichTextEditorUI} parent - The parent RichTextEditorUI instance.
     * @param {string} command - The command or item id of the toolbar item that was used.
     * @returns {void}
     * @hidden
     */
    public hideTablePopup(parent: RichTextEditorUI, command: string): void {
        const tablePopup: { isVisible?: () => boolean; hide?: () => void } | null =
            parent.tableModule
                ? (parent.tableModule as unknown as { tablePopup?: { isVisible?: () => boolean; hide?: () => void } }).tablePopup
                : null;
        if (tablePopup && tablePopup.isVisible && tablePopup.isVisible() && tablePopup.hide && command !== 'table') {
            tablePopup.hide();
        }
    }

    /*
     * Invoke the host's status-refresh callback if it was wired up.
     *
     * @returns {void}
     * @private
     */
    private requestStatusRefresh(): void {
        if (this.statusRefresh) {
            try {
                this.statusRefresh();
            } catch (e) {
                /* Never let a refresh failure break the click handler. */
            }
        }
    }
    /**
     * Handles a colorPicker value change.
     *
     * Executes the color command and refreshes toolbar status.
     * Closes open dialogs and hides quick toolbars when a color is chosen.
     *
     * @param {string} itemId - The stable item ID of the colorPicker
     * @param {IColorPickerEventArgs} args - The (renderer-enriched) change event arguments
     * @param {RichTextEditorUI} parent - The parent RichTextEditorUI instance
     * @returns {void}
     * @hidden
     */
    public handleChange(itemId: string, args: IColorPickerEventArgs, parent?: RichTextEditorUI): void {
        const command: string = args && typeof args.item.command === 'string' ? args.item.command : '';
        if (!command) {
            return;
        }
        if (parent) {
            this.hideTablePopup(parent, itemId);
            this.closeAllDialogsAndHideQuickToolbars(parent, this.renderer.getToolbarContext());
        }
        if (this.controller.process) {
            const pickedColor: string = !isNullOrUndefined(args) && !isNullOrUndefined(args.item) ? args.item.value : undefined;
            const colorCommand: ColorCommand = { color: pickedColor };
            this.controller.process(this.editorInstance, command, args.event as MouseEvent | KeyboardEvent, colorCommand);
        }
    }

    /*
     * Destroys all registered handlers and cleans up.
     */
    public destroy(): void {
        const keys: string[] = Object.keys(this.handlers);
        for (let i: number = 0; i < keys.length; i++) {
            const handler: ToolbarItemHandler = this.handlers[keys[i as number] as string];
            if (handler.destroy) {
                handler.destroy();
            }
        }
        this.handlers = {};
        this.statusRefresh = null;
    }
}

/** Minimal RichTextEditor surface needed by the action handler */
interface IRichTextEditorMinimal {
    enabled: boolean;
    readOnly: boolean;
    trigger(eventName: string, args: object): void;
    notify(eventName: string, args: object): void;
}

/**
 * Optional per-item handler interface for complex controls that manage
 * their own interactions (e.g., font-name dropdown, color picker).
 */
export interface ToolbarItemHandler {
    /** Called when the item's primary action is triggered */
    onClick?(event: Event): void;
    /** Called when a dropdown/popup is opened */
    onOpen?(args: object): void;
    /** Called when a dropdown/popup is closed */
    onClose?(args: object): void;
    /** Called when a dropdown menu item is selected */
    onSelect?(args: object): void;
    /** Called when a value control (e.g., colorPicker) changes */
    onChange?(args: object): void;
    /** Called when the handler should clean up */
    destroy?(): void;
}

/** Normalized toolbar item shape (mirrors ToolbarItemModel, avoids cross-import) */
export interface ItemRef {
    id: string;
    command?: string;
}
