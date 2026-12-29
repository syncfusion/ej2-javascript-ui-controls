/**
 * Version History module.
 *
 * Connects the Headless Version History extension to the Rich Text Editor: it
 * routes user and API actions to the Headless API of its own binding, keeps the
 * keyed history view model, renders the History panel, the dialogs and the
 * version view, and raises the `versionHistorySettings` events.
 *
 * It stores no version data of its own and does not persist, schedule, retain,
 * prune, elect writers or retry storage calls: the Headless Editor owns all of it.
 * Every asynchronous operation captures a lifecycle token and changes nothing when
 * its result arrives after a destroy or a re-bind.
 */
import { Internationalization, L10n, createElement, detach, formatUnit, isNullOrUndefined } from '@syncfusion/ej2-base';
import {
    DocumentComparison, DocumentRoot, PruneResult, RestoreSnapshotResult, VersionExport, VersionHistoryApi,
    VersionHistoryChangedPayload, VersionHistoryErrorPayload, VersionSnapshot, VersionSnapshotMetadata, VersionSnapshotPage
} from '@syncfusion/ej2-headless-editor';
import * as events from '../../common/constant';
import { SidebarPanel, SidebarPanelElements } from '../../common/interface';
import { sanitizeHtml } from '../../common/services/html-sanitizer';
import { WorkflowResult } from '../../controller/command-pipeline';
import { CommandExecutedEventArgs } from '../../common/command-catalog';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { VersionHistorySettingsModel } from '../../richtexteditor-ui/model/version-history-settings-model';
import { AuthorResolver } from '../track-changes/view-model/author-resolver';
import {
    VersionAuthor, VersionCreatedEventArgs, VersionDeletedEventArgs, VersionHistoryPermission,
    VersionHistoryPermissionHandler, VersionOperation, VersionOperationFailedEventArgs, VersionPage, VersionQuery,
    VersionRestoreReason, VersionRestoreResult, VersionRestoredEventArgs, VersionRestoringEventArgs, VersionUpdateKind,
    VersionUpdatedEventArgs, VersionView
} from './interface';
import { LifecycleModule, LifecycleToken, VersionHistoryLifecycle } from './lifecycle';
import { HistoryEntry, HistoryStore, StoreDiff, StorePage } from './store/history-store';
import { AppliedChange, Reconciler } from './store/reconciler';
import { sectionOf, untilMidnight } from './store/sections';
import { HistoryPanel, HistoryPanelHost } from './ui/history-panel';
import { OpenDialog, confirmDelete, confirmRestore, openSaveVersionDialog } from './ui/version-dialogs';
import { VersionViewer } from './ui/version-view';
import { formatVersionTime } from './ui/history-row';
import * as cls from './classes';

/**
 * Id of the History panel in the editor sidebar.
 *
 * @hidden
 */
export const VERSION_HISTORY_PANEL_ID: string = 'versionHistory';

/**
 * Toolbar item id.
 *
 * @hidden
 */
export const VERSION_HISTORY_ITEM: string = 'VersionHistory';

/**
 * Popup item ids of the toolbar split button.
 *
 * @hidden
 */
export const VERSION_SAVE_ITEM: string = 'VersionSaveRevision';
export const VERSION_OPEN_ITEM: string = 'VersionOpenHistory';

/** First page size. */
const PAGE_SIZE: number = 50;

/** Most version bodies kept for the version view. */
const BODY_CACHE_SIZE: number = 5;

/** Time a toast stays visible. */
const TOAST_TIME: number = 5000;
/** Delay after midnight before the date sections move, so the new day has surely started. */
const MIDNIGHT_MARGIN: number = 1000;

/** Headless editor members the module uses. */
interface HeadlessEditorLike {
    getHtml(options?: { document?: DocumentRoot }): string;
    compareDocuments(from: DocumentRoot, to: DocumentRoot): DocumentComparison;
    isDestroyed?: boolean;
}

/** Track Changes module members read before a restore. */
interface TrackChangesLike {
    isEnabled(): boolean;
    getChanges(): unknown[];
}

/** Source code module members. */
interface SourceCodeLike {
    isOpen: boolean;
    hide(isInteracted: boolean): void;
}

/** Toolbar members used to find the split button. */
interface ToolbarLike {
    mainToolbar?: { getRenderer(): { getItemElement(id: string): HTMLElement | null } | null };
}

/** A restore in flight. */
/** Headless storage state that tells where the version list comes from (hidden Headless contract). */
interface ListSourceAware {
    listSource?: () => string;
}

interface RestoreOp {
    readonly id: string;
    readonly token: LifecycleToken;
    promise: Promise<VersionRestoreResult>;
}

/** Model change payload. */
interface ModelChange {
    newProp?: {
        readOnly?: boolean; enabled?: boolean; locale?: string; versionHistorySettings?: VersionHistorySettingsModel;
        collaborationSettings?: Object; commentSettings?: Object; mentionSettings?: Object;
    };
}

/** Error raised when an operation is refused. */
const DENIED_ERROR: string = 'VersionHistoryDeniedError';
/** Label the Headless Editor gives a backup when none is passed; shown as the localized backup title instead. */
const HEADLESS_BACKUP_LABEL: RegExp = /^Before restore to: /;
const STALE_ERROR: string = 'VersionHistoryStaleError';

/**
 * @param {string} message - Reason.
 * @returns {Error} Refusal error.
 */
function deniedError(message: string): Error {
    const error: Error = new Error(message);
    error.name = DENIED_ERROR;
    return error;
}

/**
 * @returns {Error} Error for a result that arrived after a destroy or re-bind.
 */
function staleError(): Error {
    const error: Error = new Error('The editor was destroyed or re-bound while the operation ran.');
    error.name = STALE_ERROR;
    return error;
}

/**
 * @param {unknown} error - Error.
 * @returns {boolean} Whether the error marks a stale result.
 */
function isStale(error: unknown): boolean {
    return !!error && (error as Error).name === STALE_ERROR;
}

const STALE: VersionRestoreResult = { applied: false, reason: 'stale' };

/**
 * Version History module. Created by `versionHistoryExtension` once `EditorCore`
 * exists and assigned to `editor.versionHistoryModule`.
 *
 * @hidden
 */
export class VersionHistoryModule implements LifecycleModule {
    /** Owning editor. */
    public parent: RichTextEditorUI;
    /** Keyed view model of the history list. */
    public store: HistoryStore;
    /** Whether the History panel is the visible sidebar panel. */
    public isPanelOpen: boolean = false;
    private disposed: boolean = false;
    private readonly api: VersionHistoryApi | null;
    private readonly lifecycle: VersionHistoryLifecycle;
    private readonly reconciler: Reconciler;
    private l10n: L10n;
    private authors: AuthorResolver;
    private panel: HistoryPanel | null = null;
    private sidebarPanel: SidebarPanel;
    private isPanelRequested: boolean = false;
    private focusOnPanelReady: boolean = false;
    private loadState: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
    private viewer: VersionViewer | null = null;
    private viewedId: string | null = null;
    private selectedId: string | null = null;
    private bodies: Map<string, VersionSnapshot> = new Map();
    private restoreOp: RestoreOp | null = null;
    private dialog: OpenDialog | null = null;
    private toast: HTMLElement | null = null;
    private toastTimer: number = 0;
    private midnightTimer: number = 0;
    private liveRegion: HTMLElement | null = null;
    private interactiveCreates: number = 0;
    private interactive: { [id: string]: boolean } = {};
    private viewToken: LifecycleToken | null = null;
    private loadToken: LifecycleToken | null = null;
    /** Set when Headless refused the configuration, for example a browser-local storage in a collaborative editor. */
    private misconfigured: boolean = false;

    /**
     * @param {RichTextEditorUI} parent - Editor.
     * @param {VersionHistoryApi | null} api - Headless API of this binding, or null when no storage is configured.
     */
    constructor(parent: RichTextEditorUI, api: VersionHistoryApi | null) {
        this.parent = parent;
        this.api = api;
        this.lifecycle = VersionHistoryLifecycle.of(parent as unknown as { isDestroyed: boolean; versionHistoryModule: unknown });
        this.l10n = parent.serviceLocator.getService<L10n>('rteLocale');
        this.authors = new AuthorResolver(parent);
        this.store = new HistoryStore();
        this.store.sectionOf = (createdAt: number, now: number): string => sectionOf(createdAt, now, this.firstDayOfWeek());
        this.reconciler = new Reconciler(this.store, {
            load: (limit: number, labeledOnly: boolean): Promise<StorePage | null> => this.readPage(limit, 0, labeledOnly),
            render: (diff: StoreDiff): void => this.render(diff),
            confirmed: (change: AppliedChange): void => this.onConfirmed(change),
            failed: (error: unknown): void => this.fail('load', error, false),
            polls: (): boolean => this.watchesStorage()
        });
        this.sidebarPanel = {
            id: VERSION_HISTORY_PANEL_ID,
            text: this.l10n.getConstant('versionHistoryPanelTitle'),
            iconCss: 'e-icons e-history',
            render: (elements: SidebarPanelElements): void => this.renderPanel(elements),
            onShow: (): void => this.onPanelShow(),
            onHide: (): void => this.onPanelHide(),
            destroy: (): void => this.destroyPanel()
        };
        parent.rootElement.classList.add(cls.CLS_VH_ENABLED);
        this.addEventListener();
        this.updateToolbarState();
        if (!this.isConfigured()) {
            this.raise('operationFailed', {
                operation: 'init', error: { name: 'VersionHistoryNotConfigured', message: this.l10n.getConstant('versionNotConfigured') },
                willRetry: false
            } as VersionOperationFailedEventArgs);
        }
    }

    /**
     * True after the module released its resources.
     *
     * @returns {boolean} Disposed state.
     */
    public get isDisposed(): boolean {
        return this.disposed;
    }

    // ── Headless callbacks (bound to this module by the extension) ─────

    /**
     * Applies a history change from Headless (local, peer or storage).
     *
     * @param {VersionHistoryChangedPayload} payload - Headless payload.
     * @returns {void}
     */
    public onHistoryChanged(payload: VersionHistoryChangedPayload): void {
        if (this.disposed || !payload) {
            return;
        }
        this.reconciler.apply(payload);
    }

    /**
     * Records ids a prune pass deleted, so their `deleted` event says `retention`.
     *
     * @param {PruneResult} result - Headless prune result.
     * @returns {void}
     */
    public onPruned(result: PruneResult): void {
        if (!this.disposed && result && result.deletedIds) {
            this.reconciler.markRetention(result.deletedIds);
        }
    }

    /**
     * Reports a background failure from Headless.
     *
     * @param {VersionHistoryErrorPayload} payload - Headless payload.
     * @returns {void}
     */
    public onBackgroundError(payload: VersionHistoryErrorPayload): void {
        if (this.disposed || !payload) {
            return;
        }
        this.fail(payload.operation as VersionOperation, payload.error, payload.willRetry);
    }

    // ── Panel ───────────────────────────────────────────────────────────

    /**
     * Opens the History panel.
     *
     * @returns {void}
     */
    public showPanel(): void {
        if (this.disposed) {
            return;
        }
        this.isPanelRequested = true;
        this.parent.notify(events.sidebarPanelRequest, { action: 'open', panel: this.sidebarPanel });
    }

    /**
     * Closes the History panel.
     *
     * @returns {void}
     */
    public hidePanel(): void {
        if (this.disposed || !this.isPanelRequested) {
            return;
        }
        this.parent.notify(events.sidebarPanelRequest, { action: 'close', panelId: VERSION_HISTORY_PANEL_ID });
    }

    /**
     * Opens the panel when it is closed and closes it when it is open.
     *
     * @returns {void}
     */
    public togglePanel(): void {
        if (this.isPanelOpen) {
            this.hidePanel();
        } else {
            this.showPanel();
        }
    }

    /**
     * Opens the panel when needed and moves focus to the selected entry.
     *
     * @returns {void}
     */
    public focusPanel(): void {
        if (this.disposed) {
            return;
        }
        this.focusOnPanelReady = this.isConfigured();
        this.showPanel();
        if (this.panel) {
            this.panel.focusSelected();
            this.focusReadyPanelSelection();
        }
    }

    private renderPanel(elements: SidebarPanelElements): void {
        if (this.panel || this.disposed) {
            return;
        }
        const host: HistoryPanelHost = {
            l10n: this.l10n,
            locale: this.parent.locale,
            enableRtl: !!this.parent.enableRtl,
            editorElement: this.parent.element,
            titleOf: (view: VersionView): string => this.titleOf(view),
            viewOf: (id: string): VersionView => this.toView(this.store.get(id).meta),
            isPending: (id: string): boolean => {
                const entry: HistoryEntry | undefined = this.store.get(id);
                return !!entry && entry.meta.pending === true;
            },
            onSelect: (id: string): void => {
                this.viewVersion(id);
            },
            onRename: (id: string, name: string): Promise<boolean> => this.rename(id, name, true)
                .then((): boolean => true, (): boolean => false),
            onRestore: (id: string): void => {
                this.restore(id, true);
            },
            canDelete: (view: VersionView): boolean => !this.check('delete', undefined, view),
            onDelete: (id: string): void => {
                this.confirmAndDelete(id);
            },
            onLoadMore: (): void => this.loadMore(),
            onFilter: (namedOnly: boolean): void => this.setFilter(namedOnly),
            onRetry: (): void => this.loadFirst(),
            onEscape: (): void => this.parent.focusIn()
        };
        this.panel = new HistoryPanel(elements, host);
        if (this.misconfigured) {
            this.panel.setState('sharedStorageRequired');
        } else if (!this.isConfigured()) {
            this.panel.setState('notConfigured');
        } else if (this.loadState === 'ready') {
            this.panel.renderAll(this.store);
            this.panel.setSelected(this.selectedId);
            this.focusReadyPanelSelection();
        }
    }

    private onPanelShow(): void {
        this.isPanelOpen = true;
        this.updateToolbarState();
        if (!this.isConfigured()) {
            return;
        }
        if (this.loadState === 'idle' || this.loadState === 'error') {
            this.loadFirst();
        } else if (this.loadState === 'ready') {
            this.render(this.store.refresh());
            this.reconciler.request();
        }
        this.reconciler.setPolling(this.refreshInterval());
        this.scheduleMidnight();
    }

    private onPanelHide(): void {
        this.isPanelOpen = false;
        this.focusOnPanelReady = false;
        this.reconciler.setPolling(0);
        this.stopMidnight();
        if (this.panel) {
            this.panel.showBanner(null);
        }
        this.updateToolbarState();
    }

    private destroyPanel(): void {
        if (this.panel) {
            this.panel.destroy();
            this.panel = null;
        }
        this.isPanelOpen = false;
        this.isPanelRequested = false;
        this.focusOnPanelReady = false;
        this.reconciler.setPolling(0);
        this.stopMidnight();
    }

    /**
     * Moves versions to their new date sections at the next local midnight, while the panel is open.
     *
     * @returns {void}
     */
    private scheduleMidnight(): void {
        this.stopMidnight();
        this.midnightTimer = window.setTimeout((): void => {
            this.midnightTimer = 0;
            this.render(this.store.refresh());
            this.scheduleMidnight();
        }, untilMidnight(Date.now()) + MIDNIGHT_MARGIN);
    }

    private stopMidnight(): void {
        if (this.midnightTimer) {
            window.clearTimeout(this.midnightTimer);
            this.midnightTimer = 0;
        }
    }

    /**
     * First day of the week of the editor locale, for the week sections.
     *
     * @returns {number} 0 (Sunday) to 6.
     */
    private firstDayOfWeek(): number {
        try {
            return new Internationalization(this.parent.locale).getFirstDayOfWeek();
        } catch (e) {
            return 0;
        }
    }

    private focusReadyPanelSelection(): void {
        if (!this.focusOnPanelReady || !this.panel || this.loadState !== 'ready') {
            return;
        }
        this.panel.focusSelected();
        this.focusOnPanelReady = false;
    }

    // ── Loading ─────────────────────────────────────────────────────────

    private loadFirst(): void {
        if (!this.api || this.disposed) {
            return;
        }
        const token: LifecycleToken = this.capture();
        this.loadToken = token;
        this.loadState = 'loading';
        if (this.panel) {
            this.panel.setState('loading');
        }
        this.readPage(PAGE_SIZE, 0, this.store.namedOnly).then((page: StorePage | null): void => {
            if (!page || this.loadToken !== token) {
                return;
            }
            try {
                this.store.reset();
                this.store.load(page);
                if (this.panel) {
                    this.panel.renderAll(this.store);
                }
                this.loadState = 'ready';
                if (this.panel) {
                    this.panel.setSelected(this.selectedId);
                    this.focusReadyPanelSelection();
                }
            } catch (error: unknown) {
                this.failFirstLoad(token, error);
            }
        }, (error: unknown): void => this.failFirstLoad(token, error));
    }

    /**
     * Shows the error state of a first load that failed to read or to render.
     *
     * @param {LifecycleToken} token - Token of the failed load.
     * @param {unknown} error - The failure.
     * @returns {void}
     */
    private failFirstLoad(token: LifecycleToken, error: unknown): void {
        if (!this.isCurrent(token) || this.loadToken !== token) {
            return;
        }
        this.loadState = 'error';
        if (this.panel) {
            this.panel.setState('error');
        }
        this.fail('load', error, false);
    }

    private loadMore(): void {
        if (this.loadState !== 'ready' || !this.store.hasMore()) {
            return;
        }
        this.readPage(PAGE_SIZE, this.store.size(), this.store.namedOnly).then((page: StorePage | null): void => {
            if (!page) {
                return;
            }
            try {
                this.render(this.store.load(page));
            } catch (error: unknown) {
                this.fail('load', error, false);
                this.loadFirst();
            }
        }, (error: unknown): void => this.fail('load', error, false));
    }

    private setFilter(namedOnly: boolean): void {
        this.store.namedOnly = namedOnly;
        this.loadFirst();
    }

    /**
     * Reads one page. Resolves `null` when the result went stale.
     *
     * @param {number} limit - Page size.
     * @param {number} offset - Versions to skip.
     * @param {boolean} labeledOnly - Only named versions.
     * @returns {Promise<StorePage | null>} Page.
     */
    private readPage(limit: number, offset: number, labeledOnly: boolean): Promise<StorePage | null> {
        return this.run('load', (api: VersionHistoryApi): Promise<StorePage> => api.whenReady().then(
            (): Promise<VersionSnapshotPage<VersionSnapshotMetadata>> =>
                api.getSnapshots({ limit: limit, offset: offset, labeledOnly: labeledOnly })
        ).then((page: VersionSnapshotPage<VersionSnapshotMetadata>): StorePage => ({ items: page.items.slice(), total: page.total })), true)
            .then((page: StorePage): StorePage => page, (error: unknown): StorePage | null => {
                if (isStale(error)) {
                    return null;
                }
                throw error;
            });
    }

    // ── Store → UI ──────────────────────────────────────────────────────

    private render(diff: StoreDiff): void {
        if (this.panel && this.loadState === 'ready') {
            this.panel.apply(diff, this.store);
        }
        if (this.viewedId && diff.removed.indexOf(this.viewedId) !== -1) {
            this.closeVersionView();
            this.notify(this.l10n.getConstant('versionDeletedNotice'));
        }
    }

    private onConfirmed(change: AppliedChange): void {
        const entry: HistoryEntry | undefined = this.store.get(change.id);
        const interacted: boolean = this.takeInteraction(change);
        if (change.type === 'created' && entry) {
            this.raise('created', { version: this.toView(entry.meta), origin: change.origin, isInteracted: interacted } as VersionCreatedEventArgs);
            if (change.origin === 'peer' && entry.meta.createdBy) {
                this.announce(this.l10n.getConstant('versionNewFrom').replace('{0}', this.authorOf(entry.meta).name));
            }
        } else if (change.type === 'updated' && entry) {
            const changes: VersionUpdateKind[] = [];
            const before: VersionSnapshotMetadata | undefined = change.before;
            if (!before || before.label !== entry.meta.label) {
                changes.push('name');
            }
            if (!before || before.protected !== entry.meta.protected) {
                changes.push('pinned');
            }
            if (changes.length) {
                this.raise('updated', {
                    version: this.toView(entry.meta), changes: changes, origin: change.origin, isInteracted: interacted
                } as VersionUpdatedEventArgs);
            }
        } else if (change.type === 'deleted') {
            const retention: boolean = this.reconciler.takeRetention(change.id);
            this.raise('deleted', {
                ids: [change.id], reason: retention ? 'retention' : 'user', origin: change.origin, isInteracted: interacted
            } as VersionDeletedEventArgs);
        }
    }

    private takeInteraction(change: AppliedChange): boolean {
        if (change.origin !== 'local') {
            return false;
        }
        if (change.type === 'created' && this.interactiveCreates > 0) {
            this.interactiveCreates--;
            return true;
        }
        if (this.interactive[change.id]) {
            delete this.interactive[change.id];
            return true;
        }
        return false;
    }

    // ── Public actions ──────────────────────────────────────────────────

    /**
     * Saves the current document as a version.
     *
     * @param {object} options - Options.
     * @param {string} options.name - Version name. A named version is pinned.
     * @param {boolean} isInteracted - `true` when the user started the action.
     * @returns {Promise<VersionView>} The new version, or the latest one when nothing changed.
     */
    public createVersion(options?: { name?: string }, isInteracted?: boolean): Promise<VersionView> {
        const denied: Error | null = this.check('create');
        if (denied) {
            return this.refuse('create', denied);
        }
        const name: string = options && typeof options.name === 'string' ? options.name.trim() : '';
        const known: { [id: string]: boolean } = {};
        this.store.ids().forEach((id: string): void => {
            known[id as string] = true;
        });
        if (isInteracted) {
            this.interactiveCreates++;
        }
        return this.run('create', (api: VersionHistoryApi): Promise<VersionSnapshot> => api.createSnapshot(name ? { label: name } : {}))
            .then((snapshot: VersionSnapshot): VersionView => {
                if (isInteracted && this.interactiveCreates > 0 && known[snapshot.id]) {
                    this.interactiveCreates--;
                }
                if (known[snapshot.id] && !name) {
                    this.selectedId = snapshot.id;
                    if (this.panel) {
                        this.panel.setSelected(snapshot.id);
                    }
                    this.notify(this.l10n.getConstant('versionNoChanges'));
                }
                return this.toView(toMeta(snapshot));
            }, (error: unknown): never => {
                if (isInteracted && this.interactiveCreates > 0) {
                    this.interactiveCreates--;
                }
                throw error;
            });
    }

    /**
     * Returns a page of versions, newest first. Allowed in a read-only editor.
     *
     * @param {VersionQuery} query - Page and filter.
     * @returns {Promise<VersionPage>} Page.
     */
    public getVersions(query?: VersionQuery): Promise<VersionPage> {
        const q: VersionQuery = query || {};
        return this.run('load', (api: VersionHistoryApi): Promise<VersionSnapshotPage<VersionSnapshotMetadata>> => api.whenReady().then(
            (): Promise<VersionSnapshotPage<VersionSnapshotMetadata>> => api.getSnapshots({
                limit: q.limit, offset: q.offset, labeledOnly: q.namedOnly === true
            })))
            .then((page: VersionSnapshotPage<VersionSnapshotMetadata>): VersionPage => ({
                items: page.items.map((meta: VersionSnapshotMetadata): VersionView => this.toView(meta)), total: page.total
            }));
    }

    /**
     * Returns the HTML of a stored version without changing the live editor.
     *
     * @param {string} id - Version id.
     * @returns {Promise<string | null>} HTML, or null when the version does not exist.
     */
    public getVersionHtml(id: string): Promise<string | null> {
        return this.body(id).then((snapshot: VersionSnapshot | null): string | null => {
            const editor: HeadlessEditorLike | null = this.getEditor();
            return snapshot && editor ? editor.getHtml({ document: snapshot.document }) : null;
        });
    }

    /**
     * Renames a version. A non-empty name pins it.
     *
     * @param {string} id - Version id.
     * @param {string} name - New name.
     * @param {boolean} isInteracted - `true` when the user started the action.
     * @returns {Promise<VersionView>} The version after the change.
     */
    public rename(id: string, name: string, isInteracted?: boolean): Promise<VersionView> {
        const denied: Error | null = this.check('rename', id);
        if (denied) {
            return this.refuse('rename', denied, id);
        }
        if (isInteracted) {
            this.interactive[id as string] = true;
        }
        return this.run('rename', (api: VersionHistoryApi): Promise<VersionSnapshotMetadata> => api.renameSnapshot(id, (name || '').trim()), false, id)
            .then((meta: VersionSnapshotMetadata): VersionView => this.toView(meta));
    }

    /**
     * Pins or unpins a version.
     *
     * @param {string} id - Version id.
     * @param {boolean} pinned - Target state.
     * @returns {Promise<VersionView>} The version after the change.
     */
    public setPinned(id: string, pinned: boolean): Promise<VersionView> {
        const denied: Error | null = this.check('protect', id);
        if (denied) {
            return this.refuse('protect', denied, id);
        }
        return this.run('protect', (api: VersionHistoryApi): Promise<VersionSnapshotMetadata> => api.setProtected(id, pinned), false, id)
            .then((meta: VersionSnapshotMetadata): VersionView => this.toView(meta));
    }

    /**
     * Deletes versions.
     *
     * @param {string[]} ids - Version ids.
     * @returns {Promise<void>} Settles when the versions are deleted.
     */
    public deleteVersions(ids: string[]): Promise<void> {
        const list: string[] = Array.isArray(ids) ? ids.filter((id: string): boolean => typeof id === 'string' && id.length > 0) : [];
        const denied: Error | null = this.check('delete');
        if (denied) {
            return this.refuse('delete', denied);
        }
        if (!list.length) {
            return Promise.resolve();
        }
        return this.run('delete', (api: VersionHistoryApi): Promise<void> => list.length === 1 ? api.deleteSnapshot(list[0]) : api.deleteSnapshots(list));
    }

    /**
     * Deletes one version from the History panel after the user confirms it, then focuses the next entry.
     *
     * @param {string} id - Version id.
     * @returns {Promise<boolean>} `true` when the version was deleted.
     */
    private confirmAndDelete(id: string): Promise<boolean> {
        const entry: HistoryEntry | undefined = this.store.get(id);
        if (!entry) {
            return Promise.resolve(false);
        }
        const view: VersionView = this.toView(entry.meta);
        return confirmDelete(this.parent, this.l10n, view.name, formatVersionTime(view.createdAt, this.parent.locale))
            .then((confirmed: boolean): Promise<boolean> | boolean => {
                if (!confirmed || this.disposed) {
                    return false;
                }
                const denied: Error | null = this.check('delete', id);
                if (denied) {
                    return this.refuse<boolean>('delete', denied, id).catch((): boolean => false);
                }
                const next: string | null = this.isPanelOpen ? this.panel.neighborOf(id) : null;
                this.interactive[id as string] = true;
                return this.run('delete', (api: VersionHistoryApi): Promise<void> => api.deleteSnapshot(id), false, id)
                    .then((): boolean => {
                        this.notify(this.l10n.getConstant('versionDeletedToast'));
                        if (this.isPanelOpen) {
                            this.panel.focusRow(next);
                        }
                        return true;
                    }, (): boolean => {
                        delete this.interactive[id as string];
                        return false;
                    });
            });
    }

    /**
     * Runs one retention pass.
     *
     * @returns {Promise<{ deletedIds: string[] }>} Deleted ids.
     */
    public prune(): Promise<{ deletedIds: string[] }> {
        const denied: Error | null = this.check('delete');
        if (denied) {
            return this.refuse('prune', denied);
        }
        return this.run('prune', (api: VersionHistoryApi): Promise<PruneResult> => api.prune())
            .then((result: PruneResult): { deletedIds: string[] } => ({ deletedIds: result.deletedIds.slice() }));
    }

    /**
     * Exports a version with its document.
     *
     * @param {string} id - Version id.
     * @returns {Promise<VersionExport | null>} Export envelope, or null when the version does not exist.
     */
    public exportVersion(id: string): Promise<VersionExport | null> {
        return this.run('export', (api: VersionHistoryApi): Promise<VersionExport | null> => api.exportSnapshot(id), false, id);
    }

    /**
     * Imports an exported version as a new version.
     *
     * @param {VersionExport} data - Export envelope.
     * @returns {Promise<VersionView>} The imported version.
     */
    public importVersion(data: VersionExport): Promise<VersionView> {
        const denied: Error | null = this.check('import');
        if (denied) {
            return this.refuse('import', denied);
        }
        return this.run('import', (api: VersionHistoryApi): Promise<VersionSnapshot> => api.importSnapshot(data))
            .then((snapshot: VersionSnapshot): VersionView => this.toView(toMeta(snapshot)));
    }

    /**
     * Checks the storage for versions saved elsewhere and updates the list incrementally.
     *
     * @returns {Promise<void>} Settles when the check ends.
     */
    public refresh(): Promise<void> {
        if (!this.isConfigured() || this.loadState !== 'ready') {
            return Promise.resolve();
        }
        return this.reconciler.request();
    }

    /**
     * Opens the "Save current revision" dialog.
     *
     * @returns {void}
     */
    public openSaveDialog(): void {
        if (this.disposed || this.check('create') || this.viewedId || this.restoreOp) {
            return;
        }
        this.closeDialog();
        this.dialog = openSaveVersionDialog(this.parent, this.l10n, (name: string): void => {
            this.dialog = null;
            this.createVersion({ name: name }, true).catch((): void => undefined);
        });
    }

    // ── Version view ────────────────────────────────────────────────────

    /**
     * Shows a version read-only, with its changes against the previous version highlighted.
     *
     * @param {string} id - Version id.
     * @returns {Promise<void>} Settles when the view is shown.
     */
    public viewVersion(id: string): Promise<void> {
        if (this.disposed || !this.api) {
            return Promise.resolve();
        }
        const sourceCode: SourceCodeLike | null = this.parent.sourceCodeModule as SourceCodeLike;
        if (sourceCode && sourceCode.isOpen) {
            sourceCode.hide(false);
        }
        this.selectedId = id;
        if (this.panel) {
            this.panel.setSelected(id);
        }
        const token: LifecycleToken = this.capture();
        this.viewToken = token;
        const older: VersionSnapshotMetadata | null = this.store.olderThan(id);
        return Promise.all([this.body(id), older ? this.body(older.id) : Promise.resolve(null)]).then(
            (bodies: (VersionSnapshot | null)[]): void => {
                if (!this.isCurrent(token) || this.viewToken !== token) {
                    return;
                }
                const current: VersionSnapshot | null = bodies[0];
                if (!current) {
                    this.render(this.store.remove(id));
                    this.notify(this.l10n.getConstant('versionUnavailable'));
                    return;
                }
                this.showView(current, bodies[1]);
            }, (error: unknown): void => {
                if (this.isCurrent(token) && this.viewToken === token) {
                    this.fail('view', error, false, id);
                    this.notifyUnavailable(error);
                }
            });
    }

    /**
     * Leaves the version view and returns to the live editor.
     *
     * @returns {void}
     */
    public closeVersionView(): void {
        this.viewToken = null;
        if (!this.viewer || !this.viewedId) {
            return;
        }
        this.viewer.hide();
        this.viewedId = null;
        this.updateToolbarState();
        this.parent.focusIn();
    }

    /**
     * Id of the version shown in the version view.
     *
     * @returns {string | null} Id, or null when the live editor is shown.
     */
    public getViewedId(): string | null {
        return this.viewedId;
    }

    private showView(current: VersionSnapshot, previous: VersionSnapshot | null): void {
        const editor: HeadlessEditorLike | null = this.getEditor();
        const view: VersionView = this.toView(toMeta(current));
        let html: string = '';
        let notice: string = '';
        try {
            html = previous ? editor.compareDocuments(previous.document, current.document).html
                : editor.getHtml({ document: current.document });
            html = sanitizeHtml(html).html;
        } catch (e) {
            notice = this.l10n.getConstant('versionSchemaMismatch');
        }
        this.ensureViewer();
        this.viewedId = current.id;
        this.viewer.show({
            id: current.id,
            title: this.titleOf(view),
            html: html,
            notice: notice,
            canRestore: view.canRestore,
            tooltip: view.createdBy ? this.l10n.getConstant('versionSavedBy').replace('{0}', view.createdBy.name) : ''
        });
        this.viewer.focus();
        this.updateToolbarState();
    }

    private ensureViewer(): void {
        if (this.viewer) {
            return;
        }
        const root: HTMLElement = this.parent.rootElement;
        const hidden: HTMLElement[] = [];
        const children: HTMLCollection = root.children;
        for (let i: number = 0; i < children.length; i++) {
            const child: HTMLElement = children[i as number] as HTMLElement;
            if (child.classList.contains('e-rte-ui-content-container') || child.classList.contains('e-rte-ui-toolbar') ||
                child.classList.contains('e-toolbar-wrapper')) {
                hidden.push(child);
            }
        }
        this.viewer = new VersionViewer(root, hidden, {
            l10n: this.l10n,
            enableRtl: !!this.parent.enableRtl,
            onBack: (): void => this.closeVersionView(),
            onRestore: (): void => {
                if (this.viewedId) {
                    this.restore(this.viewedId, true);
                }
            },
            onOpenHistory: (): void => this.focusPanel()
        });
    }

    private body(id: string): Promise<VersionSnapshot | null> {
        const cached: VersionSnapshot | undefined = this.bodies.get(id);
        if (cached) {
            this.bodies.delete(id);
            this.bodies.set(id, cached);
            return Promise.resolve(cached);
        }
        return this.run('view', (api: VersionHistoryApi): Promise<VersionSnapshot | null> => api.getSnapshot(id), true, id)
            .then((snapshot: VersionSnapshot | null): VersionSnapshot | null => {
                if (snapshot) {
                    this.bodies.set(id, snapshot);
                    while (this.bodies.size > BODY_CACHE_SIZE) {
                        this.bodies.delete(this.bodies.keys().next().value);
                    }
                }
                return snapshot;
            });
    }

    // ── Restore ─────────────────────────────────────────────────────────

    /**
     * Replaces the document with a version. A backup is saved first when
     * `backupBeforeRestore` is on, and one undo step reverts the restore.
     *
     * Raises `restoring` (cancelable), `beforeCommandExecute`, `commandExecuted` and `restored`.
     * A second request while a restore runs returns the same promise.
     *
     * @param {string} id - Version id.
     * @param {boolean} isInteracted - `true` when the user started the action.
     * @returns {Promise<VersionRestoreResult>} Result.
     */
    public restore(id: string, isInteracted?: boolean): Promise<VersionRestoreResult> {
        if (this.restoreOp) {
            return this.restoreOp.promise;
        }
        const denied: Error | null = this.check('restore', id);
        if (denied) {
            this.fail('restore', denied, false, id);
            return Promise.resolve({ applied: false, reason: 'denied' } as VersionRestoreResult);
        }
        const tracking: TrackChangesLike | null = this.parent.trackChangesModule as TrackChangesLike;
        if (tracking && tracking.isEnabled()) {
            this.notify(this.l10n.getConstant('versionTrackingActive'));
            return Promise.resolve({ applied: false, reason: 'tracking' } as VersionRestoreResult);
        }
        const token: LifecycleToken = this.capture();
        const op: RestoreOp = { id: id, token: token, promise: null };
        this.restoreOp = op;
        const pending: boolean = !!tracking && tracking.getChanges().length > 0;
        const confirmed: Promise<boolean> = pending ? confirmRestore(this.parent, this.l10n) : Promise.resolve(true);
        op.promise = confirmed.then((ok: boolean): Promise<VersionRestoreResult> | VersionRestoreResult => {
            if (!this.lifecycle.isCurrent(token)) {
                return STALE;
            }
            if (!ok) {
                return { applied: false, reason: 'cancelled' };
            }
            return this.runRestore(op, !!isInteracted);
        }).then((result: VersionRestoreResult): VersionRestoreResult => result, (error: unknown): VersionRestoreResult => {
            // A throwing `restoring` handler: report it unless the operation went stale.
            if (!this.lifecycle.isCurrent(token)) {
                return STALE;
            }
            this.fail('restore', error, false, op.id);
            return { applied: false, reason: 'failed' };
        }).then((result: VersionRestoreResult): VersionRestoreResult => {
            if (this.restoreOp === op) {
                this.restoreOp = null;
            }
            return result;
        });
        return op.promise;
    }

    private runRestore(op: RestoreOp, isInteracted: boolean): Promise<VersionRestoreResult> {
        const token: LifecycleToken = op.token;
        const id: string = op.id;
        const api: VersionHistoryApi = this.api;
        const entry: HistoryEntry | undefined = this.store.get(id);
        const target: VersionView | null = entry ? this.toView(entry.meta) : null;
        const args: VersionRestoringEventArgs = {
            id: id, version: target, isInteracted: isInteracted, cancel: false
        };
        this.raise('restoring', args);
        if (args.cancel) {
            return Promise.resolve({ applied: false, reason: 'cancelled' } as VersionRestoreResult);
        }
        if (!this.lifecycle.isCurrent(token)) {
            return Promise.resolve(STALE);
        }
        let restored: RestoreSnapshotResult;
        let error: unknown;
        let failed: boolean = false;
        return this.parent.editorController.run(this.parent, {
            command: 'restoreVersion',
            value: { versionId: id },
            source: isInteracted ? 'sidebar' : 'api',
            handler: {
                run: (): Promise<WorkflowResult> =>
                    api.restoreSnapshot(id, target ? { backupLabel: this.backupLabel(target) } : undefined).then(
                        (value: RestoreSnapshotResult): WorkflowResult => {
                            restored = value;
                            return { documentChanged: this.lifecycle.isCurrent(token) };
                        },
                        (reason: unknown): never => {
                            failed = true;
                            error = reason;
                            throw reason;
                        })
            }
        }).then((result: CommandExecutedEventArgs): VersionRestoreResult => {
            if (result.status === 'cancelled') {
                return { applied: false, reason: 'cancelled' };
            }
            if (!this.lifecycle.isCurrent(token)) {
                return STALE;
            }
            return failed || result.status === 'failed' ? this.onRestoreFailed(id, failed ? error : result.reason)
                : this.onRestoreDone(restored, isInteracted);
        });
    }

    private onRestoreDone(result: RestoreSnapshotResult, isInteracted: boolean): VersionRestoreResult {
        this.closeVersionView();
        const restored: VersionView = this.toView(toMeta(result.restored));
        const backup: VersionView | undefined = result.backup ? this.toView(toMeta(result.backup)) : undefined;
        const args: VersionRestoredEventArgs = { version: restored, isInteracted: isInteracted };
        if (backup) {
            args.backup = backup;
        }
        this.raise('restored', args);
        this.notify(this.l10n.getConstant('versionRestored'), this.l10n.getConstant('versionUndo'), (): void => {
            this.parent.editorController.process(this.parent, 'undo', undefined, undefined, { source: 'sidebar' });
        });
        this.parent.focusIn();
        const value: VersionRestoreResult = { applied: true };
        if (backup) {
            value.backupId = backup.id;
        }
        return value;
    }

    private onRestoreFailed(id: string, error: unknown): VersionRestoreResult {
        const conflict: boolean = !!error && (error as Error).name === 'RestoreConflictError';
        this.fail('restore', error, false, id);
        this.notifyUnavailable(error);
        if (conflict) {
            this.notify(this.l10n.getConstant('versionRestoreConflict'), this.l10n.getConstant('versionRetry'), (): void => {
                this.restore(id, true);
            });
        }
        return { applied: false, reason: (conflict ? 'conflict' : 'failed') as VersionRestoreReason };
    }

    // ── Views and permissions ───────────────────────────────────────────

    /**
     * Maps metadata to the public version view.
     *
     * @param {VersionSnapshotMetadata} meta - Metadata.
     * @returns {VersionView} View.
     */
    public toView(meta: VersionSnapshotMetadata): VersionView {
        const view: VersionView = {
            id: meta.id,
            name: meta.label || '',
            createdAt: meta.createdAt,
            updatedAt: meta.updatedAt,
            source: meta.source,
            pinned: meta.protected === true,
            canRestore: false,
            canRename: false
        };
        if (meta.createdBy && meta.createdBy.id) {
            view.createdBy = this.authorOf(meta);
        }
        if (meta.pending === true) {
            view.pending = true;
        }
        view.canRestore = !this.check('restore', undefined, view);
        view.canRename = !this.check('rename', undefined, view);
        return view;
    }

    private authorOf(meta: VersionSnapshotMetadata): VersionAuthor {
        const resolved: VersionAuthor = this.authors.resolve(meta.createdBy.id) as VersionAuthor;
        const author: VersionAuthor = { id: resolved.id, name: meta.createdBy.name || resolved.name, color: resolved.color };
        if (resolved.avatarUrl) {
            author.avatarUrl = resolved.avatarUrl;
        }
        return author;
    }

    private titleOf(view: VersionView): string {
        if (view.source === 'backup' && (!view.name || HEADLESS_BACKUP_LABEL.test(view.name))) {
            return this.l10n.getConstant('versionRestoredTitle');
        }
        return view.name || formatVersionTime(view.createdAt, this.parent.locale);
    }

    /**
     * Label stored on the backup that a restore saves: names the version being restored.
     *
     * @param {VersionView} target - Version being restored.
     * @returns {string} Backup label.
     */
    private backupLabel(target: VersionView): string {
        return target.name ? this.l10n.getConstant('versionBackupNamed').replace('{0}', target.name)
            : this.l10n.getConstant('versionBackupDated').replace('{0}', formatVersionTime(target.createdAt, this.parent.locale));
    }

    /**
     * Returns an error when an action is refused, else null.
     *
     * @param {VersionHistoryPermission} action - Action.
     * @param {string} id - Version id, when there is one.
     * @param {VersionView} view - Version, when known.
     * @returns {Error | null} Refusal.
     */
    private check(action: VersionHistoryPermission, id?: string, view?: VersionView): Error | null {
        if (this.disposed || !this.api) {
            return deniedError(this.l10n.getConstant('versionNotConfigured'));
        }
        if (this.misconfigured) {
            return deniedError(this.l10n.getConstant('versionSharedStorageRequired'));
        }
        if (this.parent.readOnly || this.parent.enabled === false) {
            return deniedError(this.l10n.getConstant('versionReadOnly'));
        }
        if (action === 'restore' && this.parent.sourceCodeModule && (this.parent.sourceCodeModule as SourceCodeLike).isOpen) {
            return deniedError(this.l10n.getConstant('versionSourceViewActive'));
        }
        const hook: VersionHistoryPermissionHandler | null = this.settings().canPerform || null;
        if (typeof hook === 'function') {
            let version: VersionView | undefined = view;
            if (!version && id) {
                const entry: HistoryEntry | undefined = this.store.get(id);
                version = entry ? this.toView(entry.meta) : undefined;
            }
            if (hook.call(this.parent, action, version) === false) {
                return deniedError(this.l10n.getConstant('versionDenied'));
            }
        }
        return null;
    }

    private refuse<T>(operation: VersionOperation, error: Error, id?: string): Promise<T> {
        this.fail(operation, error, false, id);
        return Promise.reject(error);
    }

    // ── Async plumbing ──────────────────────────────────────────────────

    private capture(): LifecycleToken {
        return this.lifecycle.capture(this);
    }

    private isCurrent(token: LifecycleToken): boolean {
        return this.lifecycle.isCurrent(token);
    }

    /**
     * Runs a Headless call with a lifecycle token. A result or failure that arrives
     * after a destroy or a re-bind rejects with a stale error and touches nothing.
     *
     * @param {VersionOperation} operation - Operation name for `operationFailed`.
     * @param {Function} call - Headless call.
     * @param {boolean} quiet - `true` to leave failure reporting to the caller.
     * @param {string} id - Version id, when there is one.
     * @returns {Promise} Result.
     */
    private run<T>(operation: VersionOperation, call: (api: VersionHistoryApi) => Promise<T>, quiet?: boolean, id?: string): Promise<T> {
        const api: VersionHistoryApi | null = this.api;
        if (!api || this.disposed) {
            return Promise.reject(deniedError(this.l10n.getConstant('versionNotConfigured')));
        }
        if (this.misconfigured) {
            return Promise.reject(deniedError(this.l10n.getConstant('versionSharedStorageRequired')));
        }
        const token: LifecycleToken = this.capture();
        let promise: Promise<T>;
        try {
            promise = Promise.resolve(call(api));
        } catch (e) {
            promise = Promise.reject(e);
        }
        return promise.then((value: T): T => {
            if (!this.isCurrent(token)) {
                throw staleError();
            }
            return value;
        }, (error: unknown): never => {
            if (!this.isCurrent(token)) {
                throw staleError();
            }
            if (!quiet) {
                this.fail(operation, error, false, id);
            }
            throw error;
        });
    }

    private fail(operation: VersionOperation, error: unknown, willRetry: boolean, id?: string): void {
        if (this.disposed) {
            return;
        }
        const value: Error = error instanceof Error ? error : new Error(String(error));
        if (value.name === 'VersionHistoryConfigurationError') {
            this.markMisconfigured();
        }
        const args: VersionOperationFailedEventArgs = {
            operation: operation, error: { name: value.name, message: value.message }, willRetry: !!willRetry
        };
        if (id) {
            args.id = id;
        }
        this.raise('operationFailed', args);
        if (this.misconfigured) {
            return;
        }
        if (this.panel && this.isPanelOpen && (operation === 'autoSnapshot' || operation === 'prune' || operation === 'init' || operation === 'load')) {
            this.panel.showBanner(this.l10n.getConstant('versionBackgroundError'));
        }
    }

    /**
     * Turns Version History off for this editor after Headless refused its configuration: every
     * action is disabled and the panel explains that collaborative history needs shared storage.
     *
     * @returns {void}
     */
    private markMisconfigured(): void {
        if (this.misconfigured) {
            return;
        }
        this.misconfigured = true;
        this.loadToken = null;
        this.loadState = 'idle';
        this.reconciler.setPolling(0);
        this.stopMidnight();
        this.closeVersionView();
        if (this.panel) {
            this.panel.showBanner(null);
            this.panel.setState('sharedStorageRequired');
        }
        this.updateToolbarState();
    }

    private raise(name: string, args: Object): void {
        const handler: Function = (this.settings() as unknown as { [key: string]: Function })[name as string];
        if (typeof handler === 'function') {
            handler.call(this.parent, args);
        }
    }

    // ── Toast and live region ───────────────────────────────────────────

    private notify(message: string, action?: string, onAction?: () => void): void {
        this.hideToast();
        this.toast = createElement('div', { className: cls.CLS_VH_TOAST, attrs: { role: 'status' } });
        const text: HTMLElement = createElement('span', { className: 'e-vh-toast-text' });
        text.textContent = message;
        this.toast.appendChild(text);
        if (action && onAction) {
            const button: HTMLElement = createElement('button', { className: 'e-btn e-flat e-small e-vh-toast-action', attrs: { type: 'button' } });
            button.textContent = action;
            button.addEventListener('click', (): void => {
                this.hideToast();
                onAction();
            });
            this.toast.appendChild(button);
        }
        this.parent.rootElement.appendChild(this.toast);
        this.toastTimer = window.setTimeout((): void => this.hideToast(), TOAST_TIME);
        this.announce(message);
    }

    private hideToast(): void {
        if (this.toastTimer) {
            window.clearTimeout(this.toastTimer);
            this.toastTimer = 0;
        }
        if (this.toast) {
            detach(this.toast);
            this.toast = null;
        }
    }

    private announce(message: string): void {
        if (!this.liveRegion) {
            this.liveRegion = createElement('div', { className: cls.CLS_VH_LIVE, attrs: { 'aria-live': 'polite', role: 'status' } });
            this.liveRegion.style.cssText = 'position:absolute;width:' + formatUnit(1) + ';height:' + formatUnit(1) +
                ';overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;';
            this.parent.rootElement.appendChild(this.liveRegion);
        }
        this.liveRegion.textContent = message;
    }

    // ── Toolbar ─────────────────────────────────────────────────────────

    private getToolbarItem(): HTMLElement | null {
        const toolbar: ToolbarLike = this.parent.toolbarModule as unknown as ToolbarLike;
        const renderer: { getItemElement(id: string): HTMLElement | null } | null =
            toolbar && toolbar.mainToolbar ? toolbar.mainToolbar.getRenderer() : null;
        return renderer ? renderer.getItemElement(VERSION_HISTORY_ITEM) : null;
    }

    private updateToolbarState(): void {
        if (this.viewer) {
            this.viewer.setHistoryOpen(this.isPanelOpen);
        }
        const item: HTMLElement | null = this.getToolbarItem();
        if (!item) {
            return;
        }
        const buttons: NodeListOf<HTMLButtonElement> = item.querySelectorAll('button');
        const configured: boolean = this.isConfigured() && !this.disposed;
        for (let i: number = 0; i < buttons.length; i++) {
            buttons[i as number].disabled = !configured;
            buttons[i as number].classList.toggle('e-disabled', !configured);
        }
        if (buttons.length) {
            buttons[0].classList.toggle('e-active', this.isPanelOpen);
            buttons[0].classList.toggle(cls.CLS_VH_ACTIVE, this.isPanelOpen);
            buttons[0].setAttribute('aria-pressed', String(this.isPanelOpen));
        }
    }

    private onToolbarDropdownOpen(args: { kind?: string; popup?: HTMLElement }): void {
        if (!args || args.kind !== VERSION_HISTORY_ITEM || !args.popup) {
            return;
        }
        const save: HTMLElement | null = args.popup.querySelector('#' + VERSION_SAVE_ITEM);
        const open: HTMLElement | null = args.popup.querySelector('#' + VERSION_OPEN_ITEM);
        const canSave: boolean = !this.check('create') && !this.viewedId && !this.restoreOp;
        if (save) {
            save.classList.toggle('e-disabled', !canSave);
            save.setAttribute('aria-disabled', String(!canSave));
            if (this.viewedId) {
                save.setAttribute('title', this.l10n.getConstant('versionSaveDisabledInView'));
            } else {
                save.removeAttribute('title');
            }
        }
        if (open) {
            const canOpen: boolean = this.isConfigured();
            open.classList.toggle('e-disabled', !canOpen);
            open.setAttribute('aria-disabled', String(!canOpen));
        }
    }

    private onToolbarAction(e: { command?: string }): void {
        if (!e || this.disposed) {
            return;
        }
        switch (e.command) {
        case 'versionHistory':
            if (this.isConfigured()) {
                this.togglePanel();
            }
            break;
        case 'saveVersion':
            this.openSaveDialog();
            break;
        case 'openVersionHistory':
            if (this.isConfigured()) {
                this.focusPanel();
            }
            break;
        }
    }

    // ── Settings ────────────────────────────────────────────────────────

    private onModelChanged(e: ModelChange): void {
        if (!e || !e.newProp || this.disposed) {
            return;
        }
        const props: ModelChange['newProp'] = e.newProp;
        const settings: VersionHistorySettingsModel | undefined = props.versionHistorySettings;
        if (settings && (!isNullOrUndefined(settings.storage) || !isNullOrUndefined(settings.documentId) ||
            !isNullOrUndefined(settings.autoSnapshot) || !isNullOrUndefined(settings.retention) ||
            !isNullOrUndefined(settings.backupBeforeRestore))) {
            this.rebind();
            return;
        }
        if (settings && !isNullOrUndefined(settings.refreshInterval) && this.isPanelOpen) {
            this.reconciler.setPolling(this.refreshInterval());
        }
        if (!isNullOrUndefined(props.locale)) {
            this.l10n = this.parent.serviceLocator.getService<L10n>('rteLocale');
        }
        if ((settings && (!isNullOrUndefined(settings.user) || !isNullOrUndefined(settings.canPerform))) ||
            !isNullOrUndefined(props.readOnly) || !isNullOrUndefined(props.enabled) || !isNullOrUndefined(props.collaborationSettings) ||
            !isNullOrUndefined(props.commentSettings) || !isNullOrUndefined(props.mentionSettings)) {
            this.authors.invalidate();
            if (this.panel) {
                this.panel.refreshRows();
            }
            if (this.viewer && this.viewedId && this.store.get(this.viewedId)) {
                this.viewer.setCanRestore(this.toView(this.store.get(this.viewedId).meta).canRestore);
            }
            this.updateToolbarState();
        }
    }

    /**
     * Re-binds the extension after a storage, document or behaviour change: pending
     * operations of this binding go stale and the editor is rebuilt with its content.
     *
     * @returns {void}
     */
    private rebind(): void {
        this.lifecycle.invalidate();
        this.closeVersionView();
        this.parent.save();
        this.parent.refresh();
    }

    private settings(): VersionHistorySettingsModel {
        return this.parent.versionHistorySettings;
    }

    private isConfigured(): boolean {
        return !!this.api && !this.misconfigured;
    }

    private refreshInterval(): number {
        const value: number = this.settings().refreshInterval;
        return typeof value === 'number' && value > 0 ? value : 0;
    }

    private getEditor(): HeadlessEditorLike | null {
        const core: { editor?: HeadlessEditorLike } | null = this.parent.baseEditorCore as unknown as { editor?: HeadlessEditorLike };
        return core && core.editor && !core.editor.isDestroyed ? core.editor : null;
    }

    private closeDialog(): void {
        if (this.dialog) {
            this.dialog.close();
            this.dialog = null;
        }
    }

    /**
     * Checks for new versions when the window gets focus while the panel is open.
     *
     * @returns {void}
     */
    private readonly onWindowFocus: () => void = (): void => {
        if (this.isPanelOpen && this.watchesStorage()) {
            this.refresh();
        }
    };

    /**
     * True when the list comes from the storage, so changes made elsewhere are found only by
     * reading it again (window focus and `refreshInterval`). A collaborative editor reads the
     * shared version list, which reports every change at once.
     *
     * @returns {boolean} Whether focus and polling passes are needed.
     */
    private watchesStorage(): boolean {
        const api: ListSourceAware | null = this.api as unknown as ListSourceAware;
        return !api || typeof api.listSource !== 'function' || api.listSource() !== 'index';
    }

    /**
     * Tells the user why a version could not be opened or restored when the shared list
     * names it but its content cannot be read.
     *
     * @param {unknown} error - Failure.
     * @returns {void}
     */
    private notifyUnavailable(error: unknown): void {
        const value: { name?: string; reason?: string } = error as { name?: string; reason?: string };
        if (value && value.name === 'VersionUnavailableError') {
            this.notify(this.l10n.getConstant(value.reason === 'pending' ? 'versionPending' : 'versionUnavailable'));
        }
    }

    // ── Lifecycle ───────────────────────────────────────────────────────

    private addEventListener(): void {
        this.parent.on(events.modelChanged, this.onModelChanged, this);
        this.parent.on(events.destroy, this.destroy, this);
        this.parent.on(events.versionHistoryToolbarAction, this.onToolbarAction, this);
        this.parent.on(events.toolbarDropdownOpen, this.onToolbarDropdownOpen, this);
        window.addEventListener('focus', this.onWindowFocus);
    }

    private removeEventListener(): void {
        this.parent.off(events.modelChanged, this.onModelChanged);
        this.parent.off(events.destroy, this.destroy);
        this.parent.off(events.versionHistoryToolbarAction, this.onToolbarAction);
        this.parent.off(events.toolbarDropdownOpen, this.onToolbarDropdownOpen);
        window.removeEventListener('focus', this.onWindowFocus);
    }

    /**
     * Releases the panel, the view, the dialogs and the listeners. Pending operations go stale.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.disposed) {
            return;
        }
        this.lifecycle.invalidate();
        this.removeEventListener();
        this.reconciler.dispose();
        this.closeDialog();
        if (this.viewer) {
            this.viewer.destroy();
            this.viewer = null;
        }
        this.viewedId = null;
        if (this.isPanelRequested) {
            this.parent.notify(events.sidebarPanelRequest, { action: 'remove', panelId: VERSION_HISTORY_PANEL_ID });
        }
        this.destroyPanel();
        this.hideToast();
        if (this.liveRegion) {
            detach(this.liveRegion);
            this.liveRegion = null;
        }
        this.bodies.clear();
        this.store.reset();
        if (this.parent.rootElement) {
            this.parent.rootElement.classList.remove(cls.CLS_VH_ENABLED);
        }
        this.disposed = true;
        if (this.parent.versionHistoryModule === this) {
            this.parent.versionHistoryModule = null;
        }
    }
}

/**
 * @param {VersionSnapshotMetadata} snapshot - Snapshot or metadata.
 * @returns {VersionSnapshotMetadata} Metadata without the document.
 */
function toMeta(snapshot: VersionSnapshotMetadata): VersionSnapshotMetadata {
    const meta: VersionSnapshotMetadata = {
        id: snapshot.id, createdAt: snapshot.createdAt, updatedAt: snapshot.updatedAt, label: snapshot.label,
        source: snapshot.source, protected: snapshot.protected, schemaVersion: snapshot.schemaVersion
    };
    if (snapshot.createdBy) {
        meta.createdBy = { id: snapshot.createdBy.id, name: snapshot.createdBy.name };
    }
    return meta;
}
