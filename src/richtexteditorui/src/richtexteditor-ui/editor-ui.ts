import { StoredThread, ThreadStatus } from '@syncfusion/ej2-headless-editor';
import { CommentBody } from '../controller/interface';
import { TrackChangeAction, TrackedChangeView, TrackedChangesFilter } from '../extensions/track-changes/interface';
import { VersionPage, VersionQuery, VersionRestoreResult, VersionView } from '../extensions/version-history/interface';
import { VersionExport } from '@syncfusion/ej2-headless-editor';
import { HtmlWithInlineStylesOptions } from '@syncfusion/ej2-headless-editor';

interface CounterStorage { characters(): number; words(): number }

/**
 * Enters, leaves, or toggles full-screen mode.
 * Available only when `fullScreenExtension` is loaded.
 *
 * @public
 */
export class FullScreenAction {
    private editor: { fullScreenModule?: { enter(): void; exit(): void; toggle(): void } };

    /**
     * Creates a full-screen action.
     *
     * @param {any} editor - The editor instance.
     */
    constructor(editor: any) {
        this.editor = editor;
    }

    /**
     * Enters full-screen mode. Does nothing when full screen is already active.
     *
     * @returns {void}
     */
    public enter(): void {
        const module: { enter(): void } = this.editor && this.editor.fullScreenModule;
        if (module) {
            module.enter();
        }
    }

    /**
     * Leaves full-screen mode. Does nothing when full screen is not active.
     *
     * @returns {void}
     */
    public exit(): void {
        const module: { exit(): void } = this.editor && this.editor.fullScreenModule;
        if (module) {
            module.exit();
        }
    }

    /**
     * Enters full-screen mode when it is inactive, or leaves it when it is active.
     *
     * @returns {void}
     */
    public toggle(): void {
        const module: { toggle(): void } = this.editor && this.editor.fullScreenModule;
        if (module) {
            module.toggle();
        }
    }
}

/**
 * Runs the import and export flows.
 * Available only when `importExportExtension` is loaded.
 *
 * @public
 */
export class ImportExportAction {
    private editor: {
        importExportModule?: {
            exportWord(): void;
            exportPDF(): void;
            exportHTML(): void;
            exportMarkdown(): void;
            getStyledHtml(options?: HtmlWithInlineStylesOptions): Promise<string>;
        };
    };

    /**
     * Creates an import and export action.
     *
     * @param {any} editor - The editor instance.
     */
    constructor(editor: any) {
        this.editor = editor;
    }

    /**
     * Serializes the editor content, sends it to `importExportSettings.exportPDF.serviceUrl`,
     * and downloads the returned PDF.
     *
     * @returns {void}
     */
    public exportPdf(): void {
        const module: { exportPDF(): void } = this.editor && this.editor.importExportModule;
        if (module) {
            module.exportPDF();
        }
    }

    /**
     * Serializes the editor content, sends it to `importExportSettings.exportWord.serviceUrl`,
     * and downloads the returned Word document.
     *
     * @returns {void}
     */
    public exportWord(): void {
        const module: { exportWord(): void } = this.editor && this.editor.importExportModule;
        if (module) {
            module.exportWord();
        }
    }

    /**
     * Serializes the editor content into a complete HTML document and downloads it locally.
     *
     * @returns {void}
     */
    public exportHtml(): void {
        const module: { exportHTML(): void } = this.editor && this.editor.importExportModule;
        if (module) {
            module.exportHTML();
        }
    }

    /**
     * Returns the editor content as HTML with the export styles written into the `style`
     * attribute of each element. Nothing is downloaded.
     *
     * @param {HtmlWithInlineStylesOptions} [options] - Call-time `stylesheets` used in place of the configured ones,
     * and `inlineCss` applied after the configured `inlineCss`.
     * @returns {Promise<string>} Styled HTML. Resolves an empty string when the export extension is not loaded.
     * @private
     */
    public getHtmlWithInlineStyles(options?: HtmlWithInlineStylesOptions): Promise<string> {
        const module: { getStyledHtml(options?: HtmlWithInlineStylesOptions): Promise<string> } =
            this.editor && this.editor.importExportModule;
        return module ? module.getStyledHtml(options) : Promise.resolve('');
    }

    /**
     * Serializes the editor content as Markdown and downloads it locally.
     *
     * @returns {void}
     */
    public exportMarkdown(): void {
        const module: { exportMarkdown(): void } = this.editor && this.editor.importExportModule;
        if (module) {
            module.exportMarkdown();
        }
    }
}

/**
 * Provides methods to show, hide, and toggle the source code view.
 *
 * @public
 */
export class SourceCodeViewAction {
    private editor: any;

    /**
     * Creates a source code view action
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any) {
        this.editor = editor;
    }

    /**
     * Shows the source code view
     *
     * @returns {void}
     */
    public show(): void {
        this.run('show');
    }

    /**
     * Hides the source code view
     *
     * @returns {void}
     */
    public hide(): void {
        this.run('hide');
    }

    /**
     * Toggles the source code view
     *
     * @returns {void}
     */
    public toggle(): void {
        this.run('toggle');
    }

    private run(operation: 'show' | 'hide' | 'toggle'): void {
        const editor: { notify(event: string, args?: Object): void } = this.editor;
        if (editor && editor.notify) {
            editor.notify('sourceCodeToggle', { operation: operation, isInteracted: false });
        }
    }
}

/**
 * Track Changes module members used by `TrackChangesAction`.
 *
 * @hidden
 */
interface TrackChangesModuleLike {
    setEnabled(enable: boolean, isInteracted?: boolean): void;
    getChanges(filter?: TrackedChangesFilter): TrackedChangeView[];
    resolve(action: TrackChangeAction, ids: string[], isInteracted?: boolean): void;
    resolveAll(action: TrackChangeAction, isInteracted?: boolean): void;
    resolveSelected(action: TrackChangeAction, isInteracted?: boolean): void;
    showPanel(): void;
    hidePanel(): void;
}

/**
 * Turns Track Changes on and off, lists the pending changes, and accepts or discards them.
 * Available only when `trackChangesExtension` is loaded.
 *
 * Every change goes through `beforeCommandExecute` and `commandExecuted`. Accepting and discarding
 * also raise `trackChangesSettings.changeResolving` and `trackChangesSettings.changeResolved`.
 *
 * @public
 */
export class TrackChangesAction {
    private editor: { trackChangesModule?: TrackChangesModuleLike };

    /**
     * Creates a Track Changes action.
     *
     * @param {any} editor - The editor instance.
     */
    constructor(editor: any) {
        this.editor = editor;
    }

    /**
     * Turns Track Changes on. Does nothing when it is already on.
     *
     * @returns {void}
     */
    public enableTrackChanges(): void {
        this.run((module: TrackChangesModuleLike): void => module.setEnabled(true, false));
    }

    /**
     * Turns Track Changes off. Pending changes are kept and can still be accepted or discarded.
     *
     * @returns {void}
     */
    public disableTrackChanges(): void {
        this.run((module: TrackChangesModuleLike): void => module.setEnabled(false, false));
    }

    /**
     * Returns the pending changes in document order, optionally filtered.
     * The result is a snapshot; read it again after the document changes.
     *
     * @param {TrackedChangesFilter} filter - Optional filter by author id, change type or ids.
     * @returns {TrackedChangeView[]} The pending changes.
     */
    public getTrackedChanges(filter?: TrackedChangesFilter): TrackedChangeView[] {
        const module: TrackChangesModuleLike = this.editor && this.editor.trackChangesModule;
        return module ? module.getChanges(filter) : [];
    }

    /**
     * Accepts the listed changes in one step. Ids that are not pending are ignored.
     *
     * @param {string[]} ids - Change ids.
     * @returns {void}
     */
    public acceptTrackedChanges(ids: string[]): void {
        this.run((module: TrackChangesModuleLike): void => module.resolve('accept', ids, false));
    }

    /**
     * Discards the listed changes in one step. Ids that are not pending are ignored.
     *
     * @param {string[]} ids - Change ids.
     * @returns {void}
     */
    public rejectTrackedChanges(ids: string[]): void {
        this.run((module: TrackChangesModuleLike): void => module.resolve('reject', ids, false));
    }

    /**
     * Accepts every pending change in one step.
     *
     * @returns {void}
     */
    public acceptAllTrackedChanges(): void {
        this.run((module: TrackChangesModuleLike): void => module.resolveAll('accept', false));
    }

    /**
     * Discards every pending change in one step.
     *
     * @returns {void}
     */
    public rejectAllTrackedChanges(): void {
        this.run((module: TrackChangesModuleLike): void => module.resolveAll('reject', false));
    }

    /**
     * Accepts the pending changes that overlap the selection, in one step.
     *
     * @returns {void}
     */
    public acceptSelectedTrackedChanges(): void {
        this.run((module: TrackChangesModuleLike): void => module.resolveSelected('accept', false));
    }

    /**
     * Discards the pending changes that overlap the selection, in one step.
     *
     * @returns {void}
     */
    public rejectSelectedTrackedChanges(): void {
        this.run((module: TrackChangesModuleLike): void => module.resolveSelected('reject', false));
    }

    /**
     * Opens the Changes panel in the editor sidebar.
     *
     * @returns {void}
     */
    public showChangesPanel(): void {
        this.run((module: TrackChangesModuleLike): void => module.showPanel());
    }

    /**
     * Closes the Changes panel.
     *
     * @returns {void}
     */
    public hideChangesPanel(): void {
        this.run((module: TrackChangesModuleLike): void => module.hidePanel());
    }

    private run(fn: (module: TrackChangesModuleLike) => void): void {
        const module: TrackChangesModuleLike = this.editor && this.editor.trackChangesModule;
        if (module) {
            fn(module);
        }
    }
}

/**
 * Version History module members used by `VersionHistoryAction`.
 *
 * @hidden
 */
interface VersionHistoryModuleLike {
    showPanel(): void;
    hidePanel(): void;
    togglePanel(): void;
    createVersion(options?: { name?: string }, isInteracted?: boolean): Promise<VersionView>;
    getVersions(query?: VersionQuery): Promise<VersionPage>;
    viewVersion(id: string): Promise<void>;
    closeVersionView(): void;
    getVersionHtml(id: string): Promise<string | null>;
    restore(id: string, isInteracted?: boolean): Promise<VersionRestoreResult>;
    rename(id: string, name: string, isInteracted?: boolean): Promise<VersionView>;
    setPinned(id: string, pinned: boolean): Promise<VersionView>;
    deleteVersions(ids: string[]): Promise<void>;
    prune(): Promise<{ deletedIds: string[] }>;
    exportVersion(id: string): Promise<VersionExport | null>;
    importVersion(data: VersionExport): Promise<VersionView>;
    refresh(): Promise<void>;
}

/**
 * Saves, lists, shows and restores versions, and opens the History panel.
 * Available only when `versionHistoryExtension` is loaded.
 *
 * Changes are refused in a read-only or disabled editor and when
 * `versionHistorySettings.canPerform` returns `false`; listing and viewing stay available.
 *
 * @public
 */
export class VersionHistoryAction {
    private module: VersionHistoryModuleLike;

    /**
     * Creates a Version History action.
     *
     * @param {object} editor - The editor instance.
     * @param {unknown} editor.versionHistoryModule - Version History module of the editor.
     */
    constructor(editor: { versionHistoryModule?: unknown }) {
        this.module = editor.versionHistoryModule as VersionHistoryModuleLike;
    }

    /**
     * Opens the History panel.
     *
     * @returns {void}
     */
    public showPanel(): void {
        this.module.showPanel();
    }

    /**
     * Closes the History panel.
     *
     * @returns {void}
     */
    public hidePanel(): void {
        this.module.hidePanel();
    }

    /**
     * Opens the History panel when it is closed and closes it when it is open.
     *
     * @returns {void}
     */
    public togglePanel(): void {
        this.module.togglePanel();
    }

    /**
     * Saves the current document as a version. A named version is pinned.
     * When nothing changed since the latest version and no name is given, the latest version is returned.
     *
     * @param {object} options - Options.
     * @param {string} options.name - Version name.
     * @returns {Promise<VersionView>} The version.
     */
    public createVersion(options?: { name?: string }): Promise<VersionView> {
        return this.module.createVersion(options, false);
    }

    /**
     * Returns a page of versions, newest first.
     *
     * @param {VersionQuery} query - Page and filter.
     * @returns {Promise<VersionPage>} The versions and their total.
     */
    public getVersions(query?: VersionQuery): Promise<VersionPage> {
        return this.module.getVersions(query);
    }

    /**
     * Shows a version read-only with its changes highlighted.
     *
     * @param {string} id - Version id.
     * @returns {Promise<void>} Settles when the version is shown.
     */
    public viewVersion(id: string): Promise<void> {
        return this.module.viewVersion(id);
    }

    /**
     * Leaves the version view.
     *
     * @returns {void}
     */
    public closeVersionView(): void {
        this.module.closeVersionView();
    }

    /**
     * Returns the HTML of a version without changing the editor.
     *
     * @param {string} id - Version id.
     * @returns {Promise<string | null>} HTML, or null when the version does not exist.
     */
    public getVersionHtml(id: string): Promise<string | null> {
        return this.module.getVersionHtml(id);
    }

    /**
     * Replaces the document with a version. One undo step reverts it.
     *
     * @param {string} id - Version id.
     * @returns {Promise<VersionRestoreResult>} Whether it applied, and why not.
     */
    public restoreVersion(id: string): Promise<VersionRestoreResult> {
        return this.module.restore(id, false);
    }

    /**
     * Renames a version. A non-empty name pins it.
     *
     * @param {string} id - Version id.
     * @param {string} name - New name.
     * @returns {Promise<VersionView>} The version after the change.
     */
    public renameVersion(id: string, name: string): Promise<VersionView> {
        return this.module.rename(id, name, false);
    }

    /**
     * Pins or unpins a version. Retention never deletes a pinned version.
     *
     * @param {string} id - Version id.
     * @param {boolean} pinned - Target state.
     * @returns {Promise<VersionView>} The version after the change.
     */
    public setVersionPinned(id: string, pinned: boolean): Promise<VersionView> {
        return this.module.setPinned(id, pinned);
    }

    /**
     * Deletes versions.
     *
     * @param {string[]} ids - Version ids.
     * @returns {Promise<void>} Settles when they are deleted.
     */
    public deleteVersions(ids: string[]): Promise<void> {
        return this.module.deleteVersions(ids);
    }

    /**
     * Runs one retention pass.
     *
     * @returns {Promise<object>} Ids of the deleted versions.
     */
    public pruneVersions(): Promise<{ deletedIds: string[] }> {
        return this.module.prune();
    }

    /**
     * Exports a version with its document.
     *
     * @param {string} id - Version id.
     * @returns {Promise<VersionExport | null>} The export, or null when the version does not exist.
     */
    public exportVersion(id: string): Promise<VersionExport | null> {
        return this.module.exportVersion(id);
    }

    /**
     * Imports an exported version as a new version.
     *
     * @param {VersionExport} data - The export.
     * @returns {Promise<VersionView>} The imported version.
     */
    public importVersion(data: VersionExport): Promise<VersionView> {
        return this.module.importVersion(data);
    }

    /**
     * Checks the storage for versions saved elsewhere and updates the History panel.
     *
     * @returns {Promise<void>} Settles when the check ends.
     */
    public refresh(): Promise<void> {
        return this.module.refresh();
    }
}

/**
 * Reads and changes comment threads.
 * Available only when `commentsExtension` is loaded.
 * A change is refused when the editor is read-only or disabled, `commentSettings.user` is not set,
 * or `commentSettings.canPerform` returns `false`.
 *
 * @public
 */
export class CommentsAction {
    private editor: {
        commentsModule?: {
            getThreads(status?: ThreadStatus): StoredThread[];
            addThread(content: CommentBody): void;
            reply(threadId: string, content: CommentBody): void;
            editMessage(threadId: string, messageId: string, content: CommentBody): void;
            deleteMessage(threadId: string, messageId: string): void;
            resolve(threadId: string): void;
            reopen(threadId: string): void;
            selectThread(threadId: string, setSelection: boolean): void;
            unselectThread(): void;
        };
    };

    /**
     * Creates a comment action.
     *
     * @param {any} editor - The editor instance.
     */
    constructor(editor: any) {
        this.editor = editor;
    }

    /**
     * Returns the comment threads of the document, newest first.
     *
     * @param {ThreadStatus} status - `'open'` or `'resolved'` to filter the threads. Omit for every thread.
     * @returns {StoredThread[]} Threads, or an empty array when comments are not loaded.
     */
    public getThreads(status?: ThreadStatus): StoredThread[] {
        const module: { getThreads(status?: ThreadStatus): StoredThread[] } = this.editor && this.editor.commentsModule;
        return module ? module.getThreads(status) : [];
    }

    /**
     * Adds a thread on the current editor selection.
     *
     * @param {CommentBody} content - Body of the first message.
     * @returns {void}
     */
    public addThread(content: CommentBody): void {
        if (this.editor && this.editor.commentsModule) {
            this.editor.commentsModule.addThread(content);
        }
    }

    /**
     * Adds a reply to a thread.
     *
     * @param {string} threadId - Thread to reply to.
     * @param {CommentBody} content - Body of the reply.
     * @returns {void}
     */
    public reply(threadId: string, content: CommentBody): void {
        if (this.editor && this.editor.commentsModule) {
            this.editor.commentsModule.reply(threadId, content);
        }
    }

    /**
     * Edits a message. Only the author of the message can edit it.
     *
     * @param {string} threadId - Thread that holds the message.
     * @param {string} messageId - Message to edit.
     * @param {CommentBody} content - New body.
     * @returns {void}
     */
    public editMessage(threadId: string, messageId: string, content: CommentBody): void {
        if (this.editor && this.editor.commentsModule) {
            this.editor.commentsModule.editMessage(threadId, messageId, content);
        }
    }

    /**
     * Deletes a message. Deleting the first message deletes the thread.
     *
     * @param {string} threadId - Thread that holds the message.
     * @param {string} messageId - Message to delete.
     * @returns {void}
     */
    public deleteMessage(threadId: string, messageId: string): void {
        if (this.editor && this.editor.commentsModule) {
            this.editor.commentsModule.deleteMessage(threadId, messageId);
        }
    }

    /**
     * Resolves an open thread.
     *
     * @param {string} threadId - Thread id.
     * @returns {void}
     */
    public resolve(threadId: string): void {
        if (this.editor && this.editor.commentsModule) {
            this.editor.commentsModule.resolve(threadId);
        }
    }

    /**
     * Reopens a resolved thread.
     *
     * @param {string} threadId - Thread id.
     * @returns {void}
     */
    public reopen(threadId: string): void {
        if (this.editor && this.editor.commentsModule) {
            this.editor.commentsModule.reopen(threadId);
        }
    }

    /**
     * Selects a thread. Works in a read-only editor.
     *
     * @param {string} threadId - Thread id.
     * @param {boolean} setSelection - Moves the editor selection to the thread anchor. Defaults to `true`.
     * @returns {void}
     */
    public selectThread(threadId: string, setSelection: boolean = true): void {
        if (this.editor && this.editor.commentsModule) {
            this.editor.commentsModule.selectThread(threadId, setSelection);
        }
    }

    /**
     * Clears the selected thread.
     *
     * @returns {void}
     */
    public unselectThread(): void {
        if (this.editor && this.editor.commentsModule) {
            this.editor.commentsModule.unselectThread();
        }
    }
}

/**
 * Reads the document character and word counts.
 * Available only when `counterExtension` is loaded.
 *
 * @public
 */
export class CounterAction {
    private editor: any;

    /**
     * Creates a counter action.
     *
     * @param {any} editor - The editor instance.
     */
    constructor(editor: any) {
        this.editor = editor;
    }

    /**
     * Gets the number of characters in the document.
     * Returns `0` when the editor is destroyed or the counter is unavailable.
     *
     * @returns {number} The character count.
     */
    public getCharacterCount(): number {
        const storage: CounterStorage = this.getStorage();
        return storage ? storage.characters() : 0;
    }

    /**
     * Gets the number of words in the document.
     * Returns `0` when the editor is destroyed or the counter is unavailable.
     *
     * @returns {number} The word count.
     */
    public getWordCount(): number {
        const storage: CounterStorage = this.getStorage();
        return storage ? storage.words() : 0;
    }

    private getStorage(): CounterStorage | undefined {
        const core: { editor?: { storage?: { counter?: CounterStorage } } } = this.editor.baseEditorCore;
        return core && core.editor && core.editor.storage ? core.editor.storage.counter : undefined;
    }
}

/**
 * Provides UI actions for the editor.
 *
 * @public
 */
export class EditorUi {
    private editor: any;

    /**
     * Creates the UI actions
     *
     * @param {any} editor - The editor instance
     */
    constructor(editor: any) {
        this.editor = editor;
    }

    /**
     * Prints the current editor content.
     * Requires the Print extension to be loaded.
     * Throws an error if printing is unavailable or already in progress.
     *
     * @returns {void}
     */
    public print(): void {
        const editor: { isDestroyed?: boolean; inputElement?: HTMLElement; notify(event: string, args: Object): void } = this.editor;
        const request: { handled: boolean } = { handled: false };
        if (!editor || editor.isDestroyed || !editor.inputElement) {
            throw new Error('Print requires an initialized editor.');
        }
        editor.notify('printRequest', request);
        if (!request.handled) {
            throw new Error('Print requires the printExtension to be loaded.');
        }
    }

    /**
     * Gets the source code view action.
     * Returns `undefined` when the source code extension is not loaded.
     *
     * @returns {SourceCodeViewAction | undefined} - The source code view action
     */
    public get sourceCode(): SourceCodeViewAction | undefined {
        const editor: { sourceCodeModule?: unknown } = this.editor;
        if (!editor.sourceCodeModule) {
            return undefined;
        }
        return new SourceCodeViewAction(this.editor);
    }

    /**
     * Gets the full-screen action.
     * Returns `undefined` when the full screen extension is not loaded.
     *
     * @returns {FullScreenAction | undefined} The full-screen action.
     */
    public get fullScreen(): FullScreenAction | undefined {
        const editor: { fullScreenModule?: unknown } = this.editor;
        if (!editor || !editor.fullScreenModule) {
            return undefined;
        }
        return new FullScreenAction(this.editor);
    }

    /**
     * Gets the import and export action.
     * Returns `undefined` when the import and export extension is not loaded.
     *
     * @returns {ImportExportAction | undefined} The import and export action.
     */
    public get importExport(): ImportExportAction | undefined {
        const editor: { importExportModule?: unknown } = this.editor;
        if (!editor || !editor.importExportModule) {
            return undefined;
        }
        return new ImportExportAction(this.editor);
    }

    /**
     * Gets the Track Changes action.
     * Returns `undefined` when the Track Changes extension is not loaded.
     *
     * @returns {TrackChangesAction | undefined} The Track Changes action.
     */
    public get trackChanges(): TrackChangesAction | undefined {
        const editor: { trackChangesModule?: unknown } = this.editor;
        if (!editor || !editor.trackChangesModule) {
            return undefined;
        }
        return new TrackChangesAction(this.editor);
    }

    /**
     * Gets the Version History action.
     * Returns `undefined` when the Version History extension is not loaded.
     *
     * @returns {VersionHistoryAction | undefined} The Version History action.
     */
    public get versionHistory(): VersionHistoryAction | undefined {
        const editor: { versionHistoryModule?: unknown } = this.editor;
        if (!editor || !editor.versionHistoryModule) {
            return undefined;
        }
        return new VersionHistoryAction(this.editor);
    }

    /**
     * Gets the comment action.
     * Returns `undefined` when the comments extension is not loaded.
     *
     * @returns {CommentsAction | undefined} The comment action.
     */
    public get comment(): CommentsAction | undefined {
        const editor: { commentsModule?: unknown } = this.editor;
        if (!editor || !editor.commentsModule) {
            return undefined;
        }
        return new CommentsAction(this.editor);
    }

    /**
     * Gets the counter action.
     * Returns `undefined` when the counter extension is not loaded.
     *
     * @returns {CounterAction | undefined} The counter action.
     */
    public get counter(): CounterAction | undefined {
        const editor: { counterModule?: unknown } = this.editor;
        if (!editor || !editor.counterModule) {
            return undefined;
        }
        return new CounterAction(this.editor);
    }
}
