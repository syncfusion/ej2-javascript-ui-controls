/**
 * Comments module.
 *
 * Connects the headless comments engine to the Rich Text Editor. It receives
 * the engine events through the option callbacks set by `commentsExtension`,
 * keeps the `CommentsViewModel` current, raises the public comment events and
 * sends every change through `EditorController.process`, so each change
 * raises `beforeCommandExecute` and `commandExecuted`. It never stores or changes
 * comment state itself.
 */

import { isNullOrUndefined } from '@syncfusion/ej2-base';
import {
    CommentBeforeDeletePayload, CommentSyncStatePayload, CommentThreadsChangedPayload, CommentUser, StoredThread, ThreadStatus
} from '@syncfusion/ej2-headless-editor';
import * as events from '../../common/constant';
import { CommentBody, EditorCommandName } from '../../controller/interface';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import {
    BeforeCommentDeleteEventArgs, CommentChangeEventArgs, CommentSyncStateChangeEventArgs
} from '../../richtexteditor-ui/interface';
import { CommentSettingsModel } from '../../richtexteditor-ui/model/comment-settings-model';
import { CommentThreadView } from './interface';
import { CommentsViewModel, DocLike } from './view-model/comments-view-model';
import { CommentsUI } from './ui/comments-ui';

/** Public storage of the comments engine. */
interface CommentsStorageLike {
    getThreads(): readonly StoredThread[];
    getActiveThreadId(): string | null;
    getCurrentUser(): CommentUser | undefined;
}

/** Headless editor members used by the module. */
interface HeadlessEditorLike {
    storage: { comments?: CommentsStorageLike };
    integration: { getState(): { doc: DocLike }; getView(): unknown };
    commands: {
        selectThread(payload: { id: string; setSelection?: boolean }): boolean;
        unselectThread(): boolean;
    };
    on(event: string, fn: (...args: unknown[]) => void): void;
    off(event: string, fn: (...args: unknown[]) => void): void;
    isDestroyed?: boolean;
}

/** Model change payload. */
interface ModelChange {
    newProp?: { readOnly?: boolean; enabled?: boolean; locale?: string; commentSettings?: Object };
}

/**
 * Comments module. Created by `commentsExtension` once `EditorCore` exists and
 * assigned to `editor.commentsModule`.
 *
 * @hidden
 */
export class CommentsModule {
    public parent: RichTextEditorUI;
    /** Rendered state of the threads. */
    public viewModel: CommentsViewModel;
    /** Whether the comments sidebar is open. */
    public isSidebarOpen: boolean = false;
    /** Provider status. */
    public syncStatus: CommentSyncStateChangeEventArgs['status'] = 'idle';
    /** Last provider error message, or `''`. */
    public syncError: string = '';
    private isDestroyed: boolean = false;
    private ui: CommentsUI = null;
    /**
     * Subscribed to the editor's `documentChanged`. Re-classifies the threads and refreshes the views.
     *
     * @returns {void}
     */
    private readonly onDocumentChanged: () => void = (): void => {
        if (this.isDestroyed) {
            return;
        }
        this.viewModel.refreshAnchors();
        this.refreshViews('document');
    };

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
        this.viewModel = new CommentsViewModel((): DocLike | null => this.getDoc());
        const storage: CommentsStorageLike | null = this.getStorage();
        if (storage) {
            this.viewModel.update(storage.getThreads(), storage.getActiveThreadId());
        }
        this.addEventListener();
        // An editor that loads comments only through a preset, with no user and no
        // threads, gets no comment UI until it is needed.
        if (this.getCurrentUser() || this.viewModel.getAll().length) {
            this.ensureUI();
        }
    }

    private ensureUI(): CommentsUI | null {
        if (!this.ui && !this.isDestroyed && this.parent.inputElement && this.parent.rootElement) {
            this.ui = new CommentsUI(this as unknown as ConstructorParameters<typeof CommentsUI>[0]);
        }
        return this.ui;
    }

    // ── Engine callbacks (set by commentsExtension) ─────────────────────

    /**
     * Handles `commentThreadsChanged`: rebuilds the view model, raises
     * `commentChange` and refreshes the comment views.
     *
     * @param {CommentThreadsChangedPayload} payload - Engine payload.
     * @returns {void}
     */
    public onThreadsChanged(payload: CommentThreadsChangedPayload): void {
        if (this.isDestroyed || !payload) {
            return;
        }
        this.viewModel.update(payload.threads, payload.activeThreadId);
        const args: CommentChangeEventArgs = {
            action: payload.action,
            threadId: payload.threadId,
            messageId: payload.messageId,
            threads: payload.threads,
            activeThreadId: payload.activeThreadId,
            changes: payload.changes
        };
        this.raise('commentChange', args);
        this.refreshViews(payload.action, payload.threadId);
    }

    /**
     * Handles `commentSyncStateChanged`: stores the provider status and raises `commentSyncStateChange`.
     *
     * @param {CommentSyncStatePayload} payload - Engine payload.
     * @returns {void}
     */
    public onSyncStateChanged(payload: CommentSyncStatePayload): void {
        if (this.isDestroyed || !payload) {
            return;
        }
        this.syncStatus = payload.currentState;
        this.syncError = payload.currentState === 'error' ? (payload.error || '') : '';
        const args: CommentSyncStateChangeEventArgs = {
            status: payload.status,
            previousState: payload.previousState,
            currentState: payload.currentState,
            reason: payload.reason,
            threadId: payload.threadId,
            error: payload.error
        };
        this.raise('commentSyncStateChange', args);
        this.refreshViews('sync');
    }

    /**
     * Handles `beforeCommentThreadDelete`: for an orphan-policy delete only, raises the cancelable `beforeCommentDelete`
     * and copies its `cancel` back to the engine event.
     *
     * @param {CommentBeforeDeletePayload} payload - Engine payload.
     * @param {object} event - Engine event; set `cancel` to stop the delete.
     * @param {boolean} event.cancel - Whether the delete is stopped.
     * @returns {void}
     */
    public onBeforeThreadDelete(payload: CommentBeforeDeletePayload, event: { cancel: boolean }): void {
        if (this.isDestroyed || !payload || payload.deleteReason !== 'orphanPolicy') {
            // Explicit deletes are vetoed in beforeCommandExecute only.
            return;
        }
        const args: BeforeCommentDeleteEventArgs = {
            threadId: payload.threadId,
            thread: payload.thread,
            deleteReason: payload.deleteReason,
            cancel: false
        };
        this.raise('beforeCommentDelete', args);
        if (args.cancel && event) {
            event.cancel = true;
        }
    }

    // Comment events live on `commentSettings`; ChildProperty events are invoked directly.
    private raise(name: 'commentChange' | 'beforeCommentDelete' | 'commentSyncStateChange', args: Object): void {
        const settings: CommentSettingsModel = this.parent.commentSettings;
        if (!settings) {
            return;
        }
        let handler: Function;
        if (name === 'commentChange') {
            handler = settings.commentChange;
        } else if (name === 'beforeCommentDelete') {
            handler = settings.beforeCommentDelete;
        } else {
            handler = settings.commentSyncStateChange;
        }
        if (handler) {
            handler.call(this.parent, args);
        }
    }

    // ── Changes ─────────────────────────────────────────────────────────

    /**
     * Adds a thread on the current editor selection.
     *
     * @param {CommentBody} content - Body of the first message.
     * @returns {void}
     */
    public addThread(content: CommentBody): void {
        this.execute('addComment', { content: content });
    }

    /**
     * Adds a reply to a thread.
     *
     * @param {string} threadId - Thread to reply to.
     * @param {CommentBody} content - Body of the reply.
     * @returns {void}
     */
    public reply(threadId: string, content: CommentBody): void {
        this.execute('replyComment', { threadId: threadId, content: content });
    }

    /**
     * Edits a message.
     *
     * @param {string} threadId - Thread that holds the message.
     * @param {string} messageId - Message to edit.
     * @param {CommentBody} content - New body.
     * @returns {void}
     */
    public editMessage(threadId: string, messageId: string, content: CommentBody): void {
        this.execute('editComment', { threadId: threadId, messageId: messageId, content: content });
    }

    /**
     * Deletes a message. Deleting the first message deletes the thread.
     *
     * @param {string} threadId - Thread that holds the message.
     * @param {string} messageId - Message to delete.
     * @returns {void}
     */
    public deleteMessage(threadId: string, messageId: string): void {
        const view: CommentThreadView | null = this.viewModel.get(threadId);
        if (view && view.root && view.root.id === messageId) {
            this.execute('deleteCommentThread', { threadId: threadId });
            return;
        }
        this.execute('deleteComment', { threadId: threadId, messageId: messageId });
    }

    /**
     * Resolves an open thread.
     *
     * @param {string} threadId - Thread id.
     * @returns {void}
     */
    public resolve(threadId: string): void {
        this.execute('resolveComment', { threadId: threadId });
    }

    /**
     * Reopens a resolved thread.
     *
     * @param {string} threadId - Thread id.
     * @returns {void}
     */
    public reopen(threadId: string): void {
        this.execute('reopenComment', { threadId: threadId });
    }

    /**
     * Selects a thread. Works in a read-only editor.
     *
     * @param {string} threadId - Thread id.
     * @param {boolean} setSelection - Moves the editor selection to the thread anchor.
     * @returns {void}
     */
    public selectThread(threadId: string, setSelection: boolean): void {
        const editor: HeadlessEditorLike | null = this.getEditor();
        if (editor) {
            editor.commands.selectThread({ id: threadId, setSelection: setSelection });
        }
    }

    /**
     * Clears the selected thread.
     *
     * @returns {void}
     */
    public unselectThread(): void {
        const editor: HeadlessEditorLike | null = this.getEditor();
        if (editor && this.viewModel.getActiveThreadId()) {
            editor.commands.unselectThread();
        }
    }

    // ── Queries ─────────────────────────────────────────────────────────

    /**
     * Returns the stored threads, optionally filtered by status.
     *
     * @param {ThreadStatus} status - Status to keep. Omit for every thread.
     * @returns {StoredThread[]} Threads, newest first.
     */
    public getThreads(status?: ThreadStatus): StoredThread[] {
        const storage: CommentsStorageLike | null = this.getStorage();
        if (!storage) {
            return [];
        }
        const threads: StoredThread[] = storage.getThreads().slice();
        if (!status) {
            return threads;
        }
        return threads.filter((stored: StoredThread): boolean => stored.thread.status === status);
    }

    /**
     * Returns the configured local user.
     *
     * @returns {CommentUser | null} User, or `null` when `commentSettings.user` is not set.
     */
    public getCurrentUser(): CommentUser | null {
        const user: CommentUser = this.parent.commentSettings ? this.parent.commentSettings.user : null;
        return user && !isNullOrUndefined(user.id) ? user : null;
    }

    /**
     * Whether the local user can change comments: a user is configured and the
     * editor is enabled and not read-only.
     *
     * @returns {boolean} `true` when changes are allowed.
     */
    public canModify(): boolean {
        return !!this.getCurrentUser() && this.parent.enabled !== false && !this.parent.readOnly;
    }

    /**
     * Whether the local user wrote the message.
     *
     * @param {string} authorId - Author id of the message.
     * @returns {boolean} `true` for the local user's messages.
     */
    public isOwnMessage(authorId: string): boolean {
        const user: CommentUser | null = this.getCurrentUser();
        return !!user && user.id === authorId;
    }

    // ── Sidebar state ───────────────────────────────────────────────────

    /**
     * Opens or closes the comments sidebar.
     *
     * @param {boolean} isOpen - Target state.
     * @returns {void}
     * @hidden
     */
    public setSidebarOpen(isOpen: boolean): void {
        if (this.isDestroyed || this.isSidebarOpen === isOpen) {
            return;
        }
        const ui: CommentsUI | null = this.ensureUI();
        if (!ui) {
            return;
        }
        if (isOpen) {
            ui.openSidebar();
        } else {
            ui.closeSidebar();
        }
    }

    /**
     * Synchronizes state when the shared sidebar shows the Comments panel.
     *
     * @returns {void}
     * @hidden
     */
    public onSidebarPanelShow(): void {
        this.updateSidebarState(true);
    }

    /**
     * Synchronizes state when the Comments panel is hidden or another panel opens.
     *
     * @returns {void}
     * @hidden
     */
    public onSidebarPanelHide(): void {
        this.updateSidebarState(false);
    }

    /**
     * Updates the sidebar state.
     *
     * @param {boolean} isOpen - Whether the sidebar is open.
     * @returns {void}
     *
     * @hidden
     */
    private updateSidebarState(isOpen: boolean): void {
        if (this.isDestroyed || this.isSidebarOpen === isOpen) {
            return;
        }
        this.isSidebarOpen = isOpen;
        this.refreshViews('sidebar');
    }

    // ── Views ───────────────────────────────────────────────────────────

    /**
     * Re-renders the comment views from the view model. The sidebar, popups,
     * highlights and gutter indicators hook in here.
     *
     * @param {string} reason - What triggered the refresh: an engine action, `document`, `sync`, `sidebar` or `model`.
     * @param {string} threadId - Thread the refresh is about, if any.
     * @returns {void}
     * @hidden
     */
    public refreshViews(reason: string, threadId?: string): void {
        if (!this.ui && (reason === 'sidebar' || this.viewModel.getAll().length)) {
            this.ensureUI();
        }
        if (this.ui && !this.isDestroyed) {
            this.ui.refresh(reason, threadId);
        }
    }

    /**
     * Opens the new-comment composer for the current selection. Used by the
     * toolbar item and the shortcut.
     *
     * @returns {boolean} `true` when the composer opened.
     */
    public openComposer(): boolean {
        const ui: CommentsUI | null = this.canModify() ? this.ensureUI() : this.ui;
        return ui ? ui.openComposer() : false;
    }

    /**
     * Returns the editing view of the main editor.
     *
     * @returns {object} View, or `null`.
     * @hidden
     */
    public getView(): Object | null {
        const editor: HeadlessEditorLike | null = this.getEditor();
        return editor ? editor.integration.getView() : null;
    }

    // ── Lifecycle ───────────────────────────────────────────────────────

    private addEventListener(): void {
        const editor: HeadlessEditorLike | null = this.getEditor();
        if (editor) {
            editor.on('documentChanged', this.onDocumentChanged);
        }
        this.parent.on(events.modelChanged, this.onModelChanged, this);
        this.parent.on(events.destroy, this.destroy, this);
        this.parent.on(events.editorKeydown, this.onEditorKeyDown, this);
        this.parent.on(events.editorKeyup, this.onCaretMove, this);
        this.parent.on(events.editorMouseup, this.onCaretMove, this);
        this.parent.on(events.windowResize, this.onReposition, this);
        this.parent.on(events.contentscroll, this.onReposition, this);
        this.parent.on(events.parentScroll, this.onReposition, this);
        this.parent.on(events.commentToolbarAction, this.onToolbarAction, this);
    }

    private removeEventListener(): void {
        const editor: HeadlessEditorLike | null = this.getEditor();
        if (editor) {
            editor.off('documentChanged', this.onDocumentChanged);
        }
        this.parent.off(events.modelChanged, this.onModelChanged);
        this.parent.off(events.destroy, this.destroy);
        this.parent.off(events.editorKeydown, this.onEditorKeyDown);
        this.parent.off(events.editorKeyup, this.onCaretMove);
        this.parent.off(events.editorMouseup, this.onCaretMove);
        this.parent.off(events.windowResize, this.onReposition);
        this.parent.off(events.contentscroll, this.onReposition);
        this.parent.off(events.parentScroll, this.onReposition);
        this.parent.off(events.commentToolbarAction, this.onToolbarAction);
    }

    private onEditorKeyDown(e: { originalEvent?: KeyboardEvent; action?: string }): void {
        if (e && e.action === 'comment') {
            if (e.originalEvent) {
                e.originalEvent.preventDefault();
            }
            this.openComposer();
        }
    }

    private onCaretMove(): void {
        if (this.ui) {
            this.ui.onCaretMove();
        }
    }

    private onReposition(): void {
        if (this.ui) {
            this.ui.reposition();
        }
    }

    /**
     * Handles the toolbar items: `openCommentComposer` and `viewComments`.
     *
     * @param {object} e - Toolbar payload.
     * @param {string} e.command - Toolbar command.
     * @returns {void}
     */
    private onToolbarAction(e: { command?: string }): void {
        if (!e) {
            return;
        }
        if (e.command === 'openCommentComposer') {
            this.openComposer();
        } else if (e.command === 'viewComments') {
            this.setSidebarOpen(!this.isSidebarOpen);
        }
    }

    private onModelChanged(e: ModelChange): void {
        if (!e || !e.newProp) {
            return;
        }
        const props: ModelChange['newProp'] = e.newProp;
        if (!isNullOrUndefined(props.readOnly) || !isNullOrUndefined(props.enabled) || !isNullOrUndefined(props.locale) ||
            !isNullOrUndefined(props.commentSettings)) {
            this.refreshViews('model');
        }
    }

    private execute(command: EditorCommandName, value: Object): void {
        if (this.isDestroyed || !this.canModify() || !this.parent.editorController) {
            return;
        }
        let context: Object;
        if (command === 'deleteComment' || command === 'deleteCommentThread') {
            const threadId: string = (value as { threadId: string }).threadId;
            const storage: CommentsStorageLike | null = this.getStorage();
            const stored: StoredThread | undefined = storage
                ? storage.getThreads().filter((item: StoredThread): boolean => item.thread.id === threadId)[0] : undefined;
            context = { thread: stored ? stored.thread : undefined, deleteReason: 'user' };
        }
        this.parent.editorController.process(this.parent, command, undefined, value, { source: 'sidebar', context: context });
    }

    private getEditor(): HeadlessEditorLike | null {
        const core: { editor?: HeadlessEditorLike } | null = this.parent.baseEditorCore as unknown as { editor?: HeadlessEditorLike };
        return core && core.editor && !core.editor.isDestroyed ? core.editor : null;
    }

    private getStorage(): CommentsStorageLike | null {
        const editor: HeadlessEditorLike | null = this.getEditor();
        return editor && editor.storage && editor.storage.comments ? editor.storage.comments : null;
    }

    private getDoc(): DocLike | null {
        const editor: HeadlessEditorLike | null = this.getEditor();
        return editor ? editor.integration.getState().doc : null;
    }

    /**
     * Removes the listeners and clears the module slot.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.removeEventListener();
        if (this.ui) {
            this.ui.destroy();
            this.ui = null;
        }
        this.viewModel.destroy();
        this.isDestroyed = true;
        if (this.parent.commentsModule === this) {
            this.parent.commentsModule = null;
        }
    }
}
