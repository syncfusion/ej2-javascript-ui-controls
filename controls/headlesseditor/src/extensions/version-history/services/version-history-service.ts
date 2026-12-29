/**
 * Version history orchestration.
 *
 * Async work stays here. Nothing in this module is registered as a command.
 */

import type { DocumentRoot } from '../../../core/model/editor-node';
import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import type { EventBus } from '../../../core/events/event-bus';
import {
    VERSION_HISTORY_ERROR,
    VERSION_HISTORY_PRUNED,
    VERSION_SNAPSHOT_CREATED,
    VERSION_SNAPSHOT_DELETED,
    VERSION_SNAPSHOT_RESTORED,
    VERSION_SNAPSHOT_UPDATED,
    VERSION_HISTORY_CHANGED
} from '../events';
import type { VersionHistoryChange, VersionHistoryChangedPayload, VersionSnapshotChange } from '../events';
import { cloneChange, isChange, toMetadata } from '../models/metadata';
export { toMetadata } from '../models/metadata';
import type { VersionHistoryOptions } from '../models/options';
import { RestoreConflictError, VersionHistoryConfigurationError, VersionUnavailableError } from '../models/errors';
import type {
    PruneResult,
    RestoreSnapshotResult,
    SnapshotCreateOptions,
    SnapshotImportOptions,
    SnapshotQuery,
    SnapshotRestoreOptions,
    SnapshotSource,
    VersionExport,
    VersionHistoryUser,
    VersionSnapshot,
    VersionSnapshotMetadata,
    VersionSnapshotPage
} from '../models/types';
import type { AutoSnapshotCoordination, DocumentProvider } from '../providers/document-provider';
import type { IDisposable } from '../../../core/events';
import type {
    VersionHistoryDeleteManyResult, VersionHistoryOperationContext, VersionHistorySaveContext, VersionHistoryStorage,
    VersionHistoryWatchHandle
} from '../storage/version-history-storage';
import type { VersionMetadataIndex } from '../providers/metadata-index';
import { pageMetadata } from '../storage/query';
import { LocalDocumentProvider } from '../providers/document-provider';
import { pruneIds } from './retention';
import { AutoSnapshotScheduler } from './auto-snapshot';
import type { AutoSnapshotHost, CaptureResult } from './auto-snapshot';

/** First wait before a failed initialization is retried. */
const INIT_RETRY_INITIAL_MS: number = 1000;
/** Longest wait between initialization retries. */
const INIT_RETRY_MAX_MS: number = 30000;
/** Consecutive failed automatic saves before this client withdraws as writer. */
const WRITER_FAILURE_LIMIT: number = 3;
/** First cooldown after withdrawing as writer. Doubles on each withdrawal. */
const WRITER_COOLDOWN_INITIAL_MS: number = 60000;
/** Longest cooldown after withdrawing as writer. */
const WRITER_COOLDOWN_MAX_MS: number = 15 * 60000;
/** Shortest time between two repair passes of the shared version list. */
const REPAIR_INTERVAL_MS: number = 60000;
/** Storage entries a repair pass compares with the shared version list. */
const REPAIR_PAGE_SIZE: number = 50;

/**
 * Where the version list comes from.
 *
 * - `storage` - the storage adapter (standalone editor, or a browser-local storage).
 * - `index` - the shared list of the collaborative document.
 *
 * @hidden
 */
export type VersionListSource = 'storage' | 'index';

/**
 * Public async API stored on `editor.storage.versionHistory`.
 *
 * @public
 */
export interface VersionHistoryApi {
    /**
     * Resolves when storage init, the document provider and initial content are ready.
     *
     * @returns {Promise<void>}
     */
    whenReady(): Promise<void>;

    /**
     * Captures the current document and stores it.
     *
     * A labeled capture always saves. An unlabeled capture whose body matches
     * the last saved snapshot resolves with that snapshot instead of writing a duplicate.
     *
     * @param {SnapshotCreateOptions} [options] - Label and protection override.
     * @returns {Promise<VersionSnapshot>} Saved snapshot, including the document.
     */
    createSnapshot(options?: SnapshotCreateOptions): Promise<VersionSnapshot>;

    /**
     * Returns a page of snapshot metadata, newest first.
     *
     * @param {SnapshotQuery} [query] - Page and filters.
     * @returns {Promise<VersionSnapshotPage<VersionSnapshotMetadata>>} Metadata page.
     */
    getSnapshots(query?: SnapshotQuery): Promise<VersionSnapshotPage<VersionSnapshotMetadata>>;

    /**
     * Returns one snapshot including its document, or `null` when missing.
     *
     * @param {string} id - Snapshot id.
     * @returns {Promise<VersionSnapshot | null>} Snapshot, or `null`.
     */
    getSnapshot(id: string): Promise<VersionSnapshot | null>;

    /**
     * Applies a stored snapshot.
     *
     * Writes a backup first when backup is enabled. If the backup save fails,
     * the document is not changed.
     *
     * @param {string} id - Snapshot id.
     * @param {SnapshotRestoreOptions} [options] - Backup override.
     * @returns {Promise<RestoreSnapshotResult>} Applied snapshot and optional backup.
     */
    restoreSnapshot(id: string, options?: SnapshotRestoreOptions): Promise<RestoreSnapshotResult>;

    /**
     * Renames a snapshot. A non-empty label pins it. An empty label does not unpin it.
     *
     * @param {string} id - Snapshot id.
     * @param {string} label - New label.
     * @returns {Promise<VersionSnapshotMetadata>} Updated metadata.
     */
    renameSnapshot(id: string, label: string): Promise<VersionSnapshotMetadata>;

    /**
     * Sets whether retention may delete a snapshot.
     *
     * @param {string} id - Snapshot id.
     * @param {boolean} isProtected - True to pin.
     * @returns {Promise<VersionSnapshotMetadata>} Updated metadata.
     */
    setProtected(id: string, isProtected: boolean): Promise<VersionSnapshotMetadata>;

    /**
     * Deletes one snapshot. Rejects when the id is missing.
     *
     * @param {string} id - Snapshot id.
     * @returns {Promise<void>}
     */
    deleteSnapshot(id: string): Promise<void>;

    /**
     * Deletes many snapshots. Stops at the first failure.
     *
     * @param {string[]} ids - Snapshot ids.
     * @returns {Promise<void>}
     */
    deleteSnapshots(ids: readonly string[]): Promise<void>;

    /**
     * Deletes unprotected snapshots outside the retention windows.
     *
     * @param {number} [now] - Current time. Defaults to `Date.now()`.
     * @returns {Promise<PruneResult>} Deleted ids and the first failure, if any.
     */
    prune(now?: number): Promise<PruneResult>;

    /**
     * Returns a JSON envelope for one snapshot, or `null` when missing.
     *
     * @param {string} id - Snapshot id.
     * @returns {Promise<VersionExport | null>} Envelope, or `null`.
     */
    exportSnapshot(id: string): Promise<VersionExport | null>;

    /**
     * Stores an exported snapshot. Assigns a new id unless `keepId` is set.
     *
     * @param {VersionExport} data - Envelope from `exportSnapshot`.
     * @param {SnapshotImportOptions} [options] - Id and protection overrides.
     * @returns {Promise<VersionSnapshot>} Stored snapshot.
     */
    importSnapshot(data: VersionExport, options?: SnapshotImportOptions): Promise<VersionSnapshot>;
}

/**
 * Runtime the extension owns. Not part of the public storage object.
 *
 * @hidden
 */
export interface VersionHistoryRuntime {
    service: VersionHistoryService;
    api: VersionHistoryApi;
}

/**
 * Coordinates storage, capture, restore and retention.
 *
 * @hidden
 */
export class VersionHistoryService implements AutoSnapshotHost {
    private provider: DocumentProvider;
    private readyPromise: Promise<void> = Promise.resolve();
    private ready: boolean = false;
    private destroyed: boolean = false;
    private restoring: boolean = false;
    private connected: boolean = false;
    private connecting: Promise<void> | undefined;
    private generation: number = 0;
    private retryAttempt: number = 0;
    private retryTimer: ReturnType<typeof setTimeout> | undefined;
    private schedulerWanted: boolean = false;
    private wasWriter: boolean = false;
    private writerSubscription: IDisposable | undefined;
    private failedSaves: number = 0;
    private cooldownMs: number = WRITER_COOLDOWN_INITIAL_MS;
    private cooldownTimer: ReturnType<typeof setTimeout> | undefined;
    private inCooldown: boolean = false;
    private lastBody: string | undefined;
    private scheduler: AutoSnapshotScheduler | undefined;
    private index: VersionMetadataIndex | undefined;
    private indexSubscription: IDisposable | undefined;
    private watchHandle: VersionHistoryWatchHandle | undefined;
    private lastRepair: number = 0;
    /** Entries saved to storage whose publication to the shared list failed, by id. */
    private readonly outbox: Map<string, VersionSnapshotMetadata> = new Map();
    /** Pending entries whose body this client holds: listed here only, until shared. */
    private readonly ownPending: Set<string> = new Set<string>();
    /** Pending entries of other clients, not listed here yet. */
    private readonly hiddenPending: Set<string> = new Set<string>();
    private readonly api: VersionHistoryApi;
    /** Storage calls bound to this service's document (HG-4). */
    private readonly store: BoundStorage;
    private readonly editor: HeadlessEditor;
    private readonly options: VersionHistoryOptions;
    private readonly eventBus: EventBus;

    /**
     * @param {HeadlessEditor} editor - Live editor.
     * @param {VersionHistoryOptions} options - Resolved options.
     * @param {EventBus} eventBus - Bus used for option callbacks and `editor.on`.
     */
    public constructor(
        editor: HeadlessEditor,
        options: VersionHistoryOptions,
        eventBus: EventBus
    ) {
        this.editor = editor;
        this.options = options;
        this.eventBus = eventBus;
        this.provider = new LocalDocumentProvider();
        this.store = bindStorage(options.storage, options.documentId ?? 'default');
        this.api = this.createApi();
        if (!options.storage) {
            this.readyPromise = Promise.reject(
                new Error('versionHistory requires a storage adapter. Pass it to versionHistoryExtension.configure({ storage }).')
            );
            this.readyPromise.catch((): void => undefined);
            return;
        }
        this.attachWatch();
        this.startInitialization();
    }

    /**
     * Subscribes to the storage's server push, when it has one. A failure only loses
     * the push; history still works.
     *
     * @returns {void}
     */
    private attachWatch(): void {
        const storage: VersionHistoryStorage = this.options.storage;
        if (typeof storage.watch !== 'function') {
            return;
        }
        try {
            this.watchHandle = storage.watch(
                (changes: readonly VersionHistoryChange[], gap?: boolean): void => this.onWatch(changes, gap),
                { documentId: this.options.documentId ?? 'default' }
            );
        } catch {
            // Server push is optional; the list still loads from storage.
        }
    }

    /**
     * Raises changes pushed by the storage's server. Ignored while the list comes from
     * the collaborative document, which is then the only source of the list.
     *
     * @param {VersionHistoryChange[]} changes - Reported changes.
     * @param {boolean} [gap] - True when changes may have been missed.
     * @returns {void}
     */
    private onWatch(changes: readonly VersionHistoryChange[], gap?: boolean): void {
        if (this.destroyed || this.index) {
            return;
        }
        const valid: VersionHistoryChange[] = Array.isArray(changes) ? changes.filter(isChange).map(cloneChange) : [];
        if (valid.length === 0 && gap !== true) {
            return;
        }
        const payload: VersionHistoryChangedPayload = gap === true
            ? { origin: 'storage', changes: valid, gap: true }
            : { origin: 'storage', changes: valid };
        this.publish(VERSION_HISTORY_CHANGED, payload);
    }

    /**
     * Raises a `versionHistoryChanged` delta for changes made here.
     *
     * @param {VersionHistoryChange[]} changes - Changes made by this editor.
     * @returns {void}
     */
    private changed(changes: VersionHistoryChange[]): void {
        if (!this.destroyed && changes.length > 0) {
            this.publish(VERSION_HISTORY_CHANGED, { origin: 'local', changes: changes.map(cloneChange) });
        }
    }

    /**
     * @returns {VersionListSource} Where the version list comes from now.
     */
    public listSource(): VersionListSource {
        return this.index ? 'index' : 'storage';
    }

    /**
     * @returns {VersionHistoryApi} Public API.
     * @hidden
     */
    public getApi(): VersionHistoryApi {
        return this.api;
    }

    /**
     * @returns {boolean} True while this extension is restoring.
     * @hidden
     */
    public isRestoring(): boolean {
        return this.restoring;
    }

    /**
     * @returns {boolean} True after destroy.
     * @hidden
     */
    public isDestroyed(): boolean {
        return this.destroyed;
    }

    /**
     * @returns {boolean} True after readiness resolved.
     * @hidden
     */
    public isReady(): boolean {
        return this.ready;
    }

    /**
     * Starts the automatic scheduler after initialization succeeds, including
     * collaboration sync. No-op when automatic snapshots are disabled.
     *
     * @returns {void}
     * @hidden
     */
    public startScheduler(): void {
        if (this.options.autoSnapshot?.enable === false || this.options.autoSnapshot?.writer === 'off' || this.destroyed) {
            return;
        }
        this.schedulerWanted = true;
        if (!this.scheduler) {
            this.scheduler = new AutoSnapshotScheduler(this.editor, this, {
                debounceMs: this.options.autoSnapshot?.debounceMs ?? 3000,
                maxIntervalMs: this.options.autoSnapshot?.maxIntervalMs ?? 60000,
                actions: this.options.autoSnapshot?.actions ?? []
            });
        }
        if (this.ready) {
            this.scheduler.start();
        }
    }

    /**
     * Clears every timer and listener. Does not cancel a save already handed to the adapter.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.destroyed = true;
        this.generation++;
        this.clearRetry();
        if (this.scheduler) {
            this.scheduler.stop();
            this.scheduler = undefined;
        }
        this.releaseCoordination();
        if (this.watchHandle) {
            this.watchHandle.dispose();
            this.watchHandle = undefined;
        }
        this.detachIndex();
        this.outbox.clear();
        this.provider.dispose?.();
        const storage: VersionHistoryOptions['storage'] = this.options.storage;
        if (this.connected && storage.disconnect) {
            this.connected = false;
            storage.disconnect().catch((): void => undefined);
        }
    }

    /**
     * @param {'auto' | 'safety'} source - Why the capture is running.
     * @returns {Promise<CaptureResult>} Outcome. Never rejects.
     * @hidden
     */
    public capture(source: 'auto' | 'safety'): Promise<CaptureResult> {
        return this.captureInternal(source);
    }

    /**
     * Replaces the provider. The old provider is disposed and a new initialization
     * generation starts, so the old one can no longer change readiness.
     *
     * @param {DocumentProvider} provider - Replacement provider.
     * @returns {void}
     * @hidden
     */
    public setDocumentProvider(provider: DocumentProvider): void {
        if (this.destroyed || provider === this.provider) {
            return;
        }
        this.releaseCoordination();
        this.detachIndex();
        this.provider.dispose?.();
        this.provider = provider;
        this.attachIndex(provider.metadataIndex);
        this.retryAttempt = 0;
        this.startInitialization();
    }

    /**
     * Uses the provider's shared list: every client of the collaborative document then
     * lists the same versions, whatever the storage.
     *
     * @param {VersionMetadataIndex} [index] - Shared list of the collaborative document.
     * @returns {void}
     */
    private attachIndex(index: VersionMetadataIndex | undefined): void {
        if (!index) {
            return;
        }
        this.index = index;
        this.indexSubscription = index.subscribe((changes: readonly VersionHistoryChange[]): void => {
            if (!this.destroyed && this.ready && index === this.index) {
                const shown: VersionHistoryChange[] = this.peerChanges(changes);
                if (shown.length > 0) {
                    this.publish(VERSION_HISTORY_CHANGED, { origin: 'peer', changes: shown.map(cloneChange) });
                }
            }
        });
    }

    /**
     * Hides the pending entries of other clients: a collaborator's version appears here, as
     * `created`, only once its body is shared.
     *
     * @param {VersionHistoryChange[]} changes - Changes of the shared list made by other clients.
     * @returns {VersionHistoryChange[]} The changes to report.
     */
    private peerChanges(changes: readonly VersionHistoryChange[]): VersionHistoryChange[] {
        const shown: VersionHistoryChange[] = [];
        changes.forEach((change: VersionHistoryChange): void => {
            const id: string = change.id;
            if (change.type === 'deleted') {
                this.ownPending.delete(id);
                this.hiddenPending.delete(id);
                shown.push(change);
                return;
            }
            const snapshot: VersionSnapshotMetadata | undefined = change.snapshot;
            if (snapshot && snapshot.pending && !this.ownPending.has(id)) {
                this.hiddenPending.add(id);
            } else if (this.hiddenPending.delete(id)) {
                shown.push({ type: 'created', id, snapshot: snapshot as VersionSnapshotMetadata });
            } else {
                if (snapshot && !snapshot.pending) {
                    this.ownPending.delete(id);
                }
                shown.push(change);
            }
        });
        return shown;
    }

    /**
     * Entries listed here: available ones, and pending ones whose body this client holds.
     *
     * @param {VersionMetadataIndex} index - Shared list.
     * @returns {VersionSnapshotMetadata[]} Listed entries.
     */
    private visible(index: VersionMetadataIndex): VersionSnapshotMetadata[] {
        return index.list().filter((entry: VersionSnapshotMetadata): boolean => !entry.pending || this.ownPending.has(entry.id));
    }

    /**
     * @returns {boolean} True when the editor is collaborative.
     */
    private isCollaborative(): boolean {
        return !!this.provider.coordination || !!this.provider.metadataIndex;
    }

    private detachIndex(): void {
        if (this.indexSubscription) {
            this.indexSubscription.dispose();
            this.indexSubscription = undefined;
        }
        this.index = undefined;
        this.ownPending.clear();
        this.hiddenPending.clear();
    }

    /**
     * @returns {AutoSnapshotCoordination | undefined} Writer coordination of the provider, if any.
     */
    private coordination(): AutoSnapshotCoordination | undefined {
        return this.provider.coordination;
    }

    private startInitialization(): void {
        this.clearRetry();
        const generation: number = ++this.generation;
        this.ready = false;
        const attempt: Promise<void> = this.initialize(generation);
        this.readyPromise = attempt;
        attempt.then((): void => {
            if (this.isCurrent(generation)) {
                this.retryAttempt = 0;
                if (this.schedulerWanted && this.scheduler) {
                    this.scheduler.start();
                }
                this.joinCoordination();
                this.flushOutbox();
                this.maybeRepair();
            }
        }, (error: unknown): void => {
            if (this.isCurrent(generation)) {
                const state: string | undefined = this.index ? this.index.getState() : undefined;
                const final: boolean = state === 'incompatible' || state === 'error' || isConfigurationError(error);
                this.publish(VERSION_HISTORY_ERROR, { operation: 'init', error, willRetry: !final });
                if (!final) {
                    this.scheduleRetry();
                }
            }
        });
    }

    private usesHostWriter(): boolean {
        return typeof this.options.autoSnapshot?.isWriter === 'function';
    }

    /**
     * True when this client may write automatic snapshots and run automatic pruning.
     *
     * Order: `writer: 'off'`, then the host override, then the provider's election.
     * A standalone editor has no provider coordination and always writes.
     *
     * @returns {boolean} True when this client may write.
     * @private
     */
    private mayWriteAutomatically(): boolean {
        const coordination: AutoSnapshotCoordination | undefined = this.coordination();
        if (this.options.autoSnapshot?.writer === 'off') {
            return false;
        }
        const override: (() => boolean) | undefined = this.options.autoSnapshot?.isWriter;
        if (override) {
            try {
                return override() === true;
            } catch {
                return false;
            }
        }
        return coordination ? coordination.isWriter() : true;
    }

    private usesElection(): boolean {
        const coordination: AutoSnapshotCoordination | undefined = this.coordination();
        return !!coordination && !this.usesHostWriter() && !!this.scheduler;
    }

    private joinCoordination(): void {
        const coordination: AutoSnapshotCoordination | undefined = this.coordination();
        if (!coordination || !this.scheduler) {
            return;
        }
        this.wasWriter = false;
        this.failedSaves = 0;
        if (this.usesElection()) {
            if (coordination.unavailableReason) {
                this.publish(VERSION_HISTORY_ERROR, {
                    operation: 'autoSnapshot',
                    error: new Error(`Automatic snapshots are off: ${coordination.unavailableReason}`),
                    willRetry: false
                });
            }
            this.writerSubscription = coordination.onWriterChange((): void => { this.onWriterChanged(); });
            coordination.setEligible(true);
        }
        this.onWriterChanged();
    }

    private releaseCoordination(): void {
        if (this.writerSubscription) {
            this.writerSubscription.dispose();
            this.writerSubscription = undefined;
        }
        if (this.cooldownTimer) {
            clearTimeout(this.cooldownTimer);
            this.cooldownTimer = undefined;
        }
        this.inCooldown = false;
        this.wasWriter = false;
        this.coordination()?.setEligible(false);
    }

    private onWriterChanged(): void {
        if (this.destroyed || !this.ready || !this.scheduler) {
            return;
        }
        const writer: boolean = this.mayWriteAutomatically();
        if (writer === this.wasWriter) {
            return;
        }
        this.wasWriter = writer;
        if (!writer) {
            this.scheduler.reset();
            return;
        }
        this.maybeRepair();
        if (this.coordination()) {
            void this.handoverBaseline(this.generation, this.scheduler);
        }
    }

    /**
     * A client that becomes the writer schedules a snapshot only when the live
     * document differs from the newest stored snapshot (or, with nothing stored,
     * when it changed while this client was not the writer). A handover therefore
     * does not store the state the previous writer already saved.
     *
     * @param {number} generation - Generation the handover belongs to.
     * @param {AutoSnapshotScheduler} scheduler - Scheduler to mark changed or clean.
     * @returns {Promise<void>} Resolves when the comparison is done.
     * @private
     */
    private async handoverBaseline(generation: number, scheduler: AutoSnapshotScheduler): Promise<void> {
        const changedWhileIdle: boolean = scheduler.isDirty();
        try {
            const latest: VersionSnapshot | null = await this.loadLatest();
            if (!this.isCurrent(generation) || !this.wasWriter) {
                return;
            }
            const body: string = JSON.stringify(this.editor.getDocument());
            if (latest && JSON.stringify(latest.document) === body) {
                this.lastBody = body;
                scheduler.reset();
            } else if (latest || changedWhileIdle) {
                scheduler.markChanged();
            }
        } catch (error) {
            if (this.isCurrent(generation) && this.wasWriter) {
                this.publish(VERSION_HISTORY_ERROR, { operation: 'autoSnapshot', error, willRetry: true });
                scheduler.markChanged();
            }
        }
    }

    private async loadLatest(): Promise<VersionSnapshot | null> {
        const latest: VersionSnapshotMetadata | undefined = await this.newest();
        return latest ? this.store.loadById(latest.id) : null;
    }

    /**
     * @returns {Promise<VersionSnapshotMetadata | undefined>} Newest listed snapshot.
     */
    private async newest(): Promise<VersionSnapshotMetadata | undefined> {
        if (this.index) {
            return pageMetadata(sortedById(this.visible(this.index)), { limit: 1 }).items[0];
        }
        const page: VersionSnapshotPage<VersionSnapshotMetadata> = await this.store.load({ limit: 1, offset: 0 });
        return page.items[0];
    }

    private onAutoSaveSucceeded(): void {
        this.failedSaves = 0;
        this.cooldownMs = WRITER_COOLDOWN_INITIAL_MS;
        this.maybeRepair();
    }

    private onAutoSaveFailed(): void {
        if (!this.usesElection() || this.inCooldown) {
            return;
        }
        this.failedSaves++;
        if (this.failedSaves >= WRITER_FAILURE_LIMIT) {
            this.withdrawWriter();
        }
    }

    /**
     * Stops offering to be the writer after repeated storage failures. The client
     * offers again only after a cooldown and a successful storage probe, so two
     * clients that share an outage do not hand the role back and forth.
     *
     * @returns {void}
     * @private
     */
    private withdrawWriter(): void {
        this.inCooldown = true;
        this.coordination()?.setEligible(false);
        this.onWriterChanged();
        this.cooldownTimer = setTimeout((): void => { this.probeStorage(); }, this.cooldownMs);
    }

    private probeStorage(): void {
        this.cooldownTimer = undefined;
        if (this.destroyed || !this.inCooldown) {
            return;
        }
        this.store.load({ limit: 1, offset: 0 }).then((): void => {
            if (this.destroyed || !this.inCooldown) {
                return;
            }
            this.inCooldown = false;
            this.failedSaves = 0;
            this.coordination()?.setEligible(true);
            this.onWriterChanged();
        }, (): void => {
            if (this.destroyed || !this.inCooldown) {
                return;
            }
            this.cooldownMs = Math.min(this.cooldownMs * 2, WRITER_COOLDOWN_MAX_MS);
            this.cooldownTimer = setTimeout((): void => { this.probeStorage(); }, this.cooldownMs);
        });
    }

    private isCurrent(generation: number): boolean {
        return !this.destroyed && generation === this.generation;
    }

    private scheduleRetry(): void {
        const delay: number = Math.min(INIT_RETRY_INITIAL_MS * Math.pow(2, this.retryAttempt), INIT_RETRY_MAX_MS);
        this.retryAttempt++;
        this.retryTimer = setTimeout((): void => {
            this.retryTimer = undefined;
            if (!this.destroyed) {
                this.startInitialization();
            }
        }, delay);
    }

    private clearRetry(): void {
        if (this.retryTimer) {
            clearTimeout(this.retryTimer);
            this.retryTimer = undefined;
        }
    }

    private connectStorage(): Promise<void> {
        if (this.connected || !this.options.storage.connect) {
            return Promise.resolve();
        }
        if (!this.connecting) {
            this.connecting = this.options.storage.connect({ documentId: this.options.documentId ?? 'default' }).then((): void => {
                this.connected = true;
                this.connecting = undefined;
            }, (error: unknown): never => {
                this.connecting = undefined;
                throw error;
            });
        }
        return this.connecting;
    }

    private async initialize(generation: number): Promise<void> {
        const index: VersionMetadataIndex | undefined = this.index;
        if (this.isCollaborative() && this.options.storage.sharing === 'local') {
            throw new VersionHistoryConfigurationError(
                'Collaborative version history needs a shared storage that every collaborator reads, such as '
                + 'OfflineQueueVersionHistoryStorage over RemoteVersionHistoryStorage. The configured storage keeps '
                + 'versions in this browser only.'
            );
        }
        await this.connectStorage();
        if (!index) {
            await this.store.load({ limit: 1, offset: 0 });
        }
        await this.provider.whenDocumentReady();
        if (index) {
            await index.whenReady();
            await this.hydrate(index);
            await this.adoptPending(index);
        }
        if (this.destroyed) {
            return;
        }
        if (generation !== this.generation) {
            // Superseded: report whatever the current attempt reports.
            return this.readyPromise;
        }
        if (index) {
            this.hiddenPending.clear();
            index.list().forEach((entry: VersionSnapshotMetadata): void => {
                if (entry.pending && !this.ownPending.has(entry.id)) {
                    this.hiddenPending.add(entry.id);
                }
            });
        }
        this.ready = true;
    }

    /**
     * Finds the pending entries whose body this client can read, for example its own saves
     * still queued from an earlier session, so they are listed here and confirmed once shared.
     *
     * @param {VersionMetadataIndex} index - Shared list.
     * @returns {Promise<void>} Resolves once every pending entry was checked.
     */
    private async adoptPending(index: VersionMetadataIndex): Promise<void> {
        const pending: VersionSnapshotMetadata[] = index.list().filter((entry: VersionSnapshotMetadata): boolean =>
            entry.pending === true && !this.ownPending.has(entry.id));
        for (const entry of pending) {
            let body: VersionSnapshot | null = null;
            try {
                body = await this.store.loadById(entry.id);
            } catch {
                body = null;
            }
            if (body && !this.destroyed && index === this.index) {
                this.ownPending.add(entry.id);
                this.trackShared(index, entry.id);
            }
        }
    }

    private createApi(): VersionHistoryApi {
        return {
            whenReady: (): Promise<void> => this.readyPromise,
            createSnapshot: (options?: SnapshotCreateOptions): Promise<VersionSnapshot> => this.createManual(options),
            getSnapshots: (query?: SnapshotQuery): Promise<VersionSnapshotPage<VersionSnapshotMetadata>> =>
                this.list(query),
            getSnapshot: (id: string): Promise<VersionSnapshot | null> => this.read(id),
            restoreSnapshot: (id: string, options?: SnapshotRestoreOptions): Promise<RestoreSnapshotResult> =>
                this.restore(id, options),
            renameSnapshot: (id: string, label: string): Promise<VersionSnapshotMetadata> => this.rename(id, label),
            setProtected: (id: string, isProtected: boolean): Promise<VersionSnapshotMetadata> => this.setProtected(id, isProtected),
            deleteSnapshot: (id: string): Promise<void> => this.deleteOne(id),
            deleteSnapshots: (ids: readonly string[]): Promise<void> => this.deleteMany(ids),
            prune: (now?: number): Promise<PruneResult> => this.prune(now),
            exportSnapshot: (id: string): Promise<VersionExport | null> => this.exportOne(id),
            importSnapshot: (data: VersionExport, options?: SnapshotImportOptions): Promise<VersionSnapshot> =>
                this.importOne(data, options)
        };
    }

    private async createManual(options?: SnapshotCreateOptions): Promise<VersionSnapshot> {
        await this.assertAlive();
        const label: string = (options?.label ?? '').trim();
        const isProtected: boolean = options?.protected ?? label.length > 0;
        return this.saveDocument('manual', label, isProtected, label.length > 0);
    }

    private async captureInternal(source: 'auto' | 'safety'): Promise<CaptureResult> {
        if (this.destroyed || this.restoring || !this.ready || !this.mayWriteAutomatically()) {
            return 'skipped';
        }
        try {
            const document: DocumentRoot = this.editor.getDocument();
            const body: string = JSON.stringify(document);
            if (this.lastBody === body) {
                return 'unchanged';
            }
            const coordination: AutoSnapshotCoordination | undefined = this.coordination();
            const id: string = createId();
            if (coordination) {
                // Another client may have saved this state already.
                const latest: VersionSnapshot | null = await this.loadLatest();
                if (latest && JSON.stringify(latest.document) === body) {
                    this.lastBody = body;
                    return 'unchanged';
                }
                if (!this.claimCapture(body, id)) {
                    // Another writer is saving the same observed state right now.
                    this.lastBody = body;
                    return 'unchanged';
                }
            }
            await this.saveDocument(source, '', false, false, id);
            if (this.destroyed) {
                return 'skipped';
            }
            this.onAutoSaveSucceeded();
            return 'saved';
        } catch (error) {
            if (this.destroyed) {
                // A late failure after destroy changes no state and reports nothing.
                return 'skipped';
            }
            // Background capture: the document stays dirty and the next change or safety tick retries.
            this.publish(VERSION_HISTORY_ERROR, { operation: 'autoSnapshot', error, willRetry: true });
            this.onAutoSaveFailed();
            return 'failed';
        }
    }

    /**
     * Claims the document content for this capture in the shared list, so two writers that
     * capture the same content at once store it once. The key is a hash of the content, not
     * of the Yjs state: the claim itself is a write that changes the Yjs state.
     *
     * @param {string} body - Serialized document.
     * @param {string} id - Id of the snapshot about to be saved.
     * @returns {boolean} False when another capture claimed the same content first.
     */
    private claimCapture(body: string, id: string): boolean {
        const index: VersionMetadataIndex | undefined = this.index;
        return !index || index.claim('doc:' + hashText(body), id) === id;
    }

    /**
     * Creator of a new snapshot. An automatic snapshot in a collaborative editor is credited
     * to the user who made the latest change, which may be a collaborator.
     *
     * @param {SnapshotSource} source - Snapshot source.
     * @returns {object | undefined} Creator, or undefined.
     */
    private creatorOf(source: SnapshotSource): VersionSnapshot['createdBy'] {
        const coordination: AutoSnapshotCoordination | undefined = source === 'auto' || source === 'safety'
            ? this.coordination()
            : undefined;
        const editor: VersionHistoryUser | null | undefined = coordination && coordination.lastEditor
            ? coordination.lastEditor()
            : undefined;
        if (editor && editor.id) {
            return editor.name !== undefined ? { id: editor.id, name: editor.name } : { id: editor.id };
        }
        return this.readUser();
    }

    private async saveDocument(
        source: SnapshotSource,
        label: string,
        isProtected: boolean,
        force: boolean,
        id?: string
    ): Promise<VersionSnapshot> {
        const document: DocumentRoot = this.editor.getDocument();
        const body: string = JSON.stringify(document);
        const idempotencyKey: string | undefined = source === 'auto' || source === 'safety'
            ? this.coordination()?.getDedupeKey?.()
            : undefined;
        if (!force && this.lastBody === body) {
            const latest: VersionSnapshotMetadata | undefined = await this.newest();
            if (latest) {
                const full: VersionSnapshot | null = await this.store.loadById(latest.id);
                if (full && JSON.stringify(full.document) === body) {
                    return full;
                }
            }
        }
        if (this.destroyed) {
            throw new Error('Version history was destroyed before the snapshot was saved.');
        }
        const now: number = Date.now();
        const draft: VersionSnapshot = {
            id: id || createId(),
            createdAt: now,
            updatedAt: now,
            createdBy: this.creatorOf(source),
            label,
            source,
            protected: isProtected,
            schemaVersion: document.schemaVersion,
            document
        };
        const saved: VersionSnapshot = idempotencyKey
            ? await this.store.save(draft, { idempotencyKey: idempotencyKey })
            : await this.store.save(draft);
        if (this.destroyed) {
            return saved;
        }
        this.lastBody = JSON.stringify(saved.document);
        this.announceCreated(saved);
        if (this.options.retention?.enable && this.options.retention.runAfterSnapshot && source !== 'backup' && this.mayWriteAutomatically()) {
            try {
                await this.prune();
            } catch (error) {
                // The snapshot is saved; a failed prune pass must not fail it.
                this.publish(VERSION_HISTORY_ERROR, { operation: 'prune', error, willRetry: false });
            }
        }
        return saved;
    }

    private async restore(id: string, options?: SnapshotRestoreOptions): Promise<RestoreSnapshotResult> {
        await this.assertAlive();
        const snapshot: VersionSnapshot | null = await this.read(id);
        if (!snapshot) {
            throw new Error(`Snapshot "${id}" was not found.`);
        }
        this.assertDocument(snapshot.document);
        const wantBackup: boolean = options?.backup ?? this.options.backupBeforeRestore !== false;
        let backup: VersionSnapshot | undefined;
        let backedUpBody: string | undefined;
        if (wantBackup) {
            // saveDocument reads the document synchronously, so this is the body it stores.
            backedUpBody = JSON.stringify(this.editor.getDocument());
            backup = await this.saveDocument(
                'backup',
                options?.backupLabel ?? `Before restore to: ${id}`,
                false,
                true
            );
        }
        if (this.destroyed) {
            throw new Error('Version history has been destroyed.');
        }
        // No await from here to the apply: nothing can change the document in between.
        if (backedUpBody !== undefined && JSON.stringify(this.editor.getDocument()) !== backedUpBody) {
            throw new RestoreConflictError();
        }
        this.restoring = true;
        this.lastBody = JSON.stringify(snapshot.document);
        try {
            const applied: boolean = this.provider.restore(this.editor, snapshot.document);
            if (!applied) {
                throw new Error('The document was not replaced.');
            }
        } finally {
            // documentChanged is published synchronously by the same dispatch.
            // Defer the flag so that handler still sees the restore in progress.
            setTimeout((): void => {
                this.restoring = false;
            }, 0);
        }
        if (!this.destroyed) {
            this.lastBody = JSON.stringify(snapshot.document);
            this.publish(VERSION_SNAPSHOT_RESTORED, { restored: snapshot, backup });
        }
        return { restored: snapshot, backup };
    }

    private async rename(id: string, label: string): Promise<VersionSnapshotMetadata> {
        const trimmed: string = label.trim();
        await this.assertAlive();
        if (this.index) {
            return this.updateShared(this.index, id, (current: VersionSnapshotMetadata): { label: string; protected: boolean } => ({
                label: trimmed,
                protected: trimmed.length > 0 ? true : current.protected
            }));
        }
        return this.update(id, (current: VersionSnapshot): VersionSnapshot => {
            const next: VersionSnapshot = copySnapshot(current);
            next.label = trimmed;
            next.protected = trimmed.length > 0 ? true : current.protected;
            next.updatedAt = Date.now();
            return next;
        });
    }

    private async setProtected(id: string, isProtected: boolean): Promise<VersionSnapshotMetadata> {
        await this.assertAlive();
        if (this.index) {
            return this.updateShared(this.index, id, (current: VersionSnapshotMetadata): { label: string; protected: boolean } => ({
                label: current.label,
                protected: isProtected
            }));
        }
        return this.update(id, (current: VersionSnapshot): VersionSnapshot => {
            const next: VersionSnapshot = copySnapshot(current);
            next.protected = isProtected;
            next.updatedAt = Date.now();
            return next;
        });
    }

    private async update(
        id: string,
        change: (current: VersionSnapshot) => VersionSnapshot
    ): Promise<VersionSnapshotMetadata> {
        await this.assertAlive();
        const current: VersionSnapshot | null = await this.store.loadById(id);
        if (!current) {
            throw new Error(`Snapshot "${id}" was not found.`);
        }
        const saved: VersionSnapshot = await this.store.save(change(current));
        const metadata: VersionSnapshotMetadata = toMetadata(saved);
        const changes: VersionSnapshotChange[] = [];
        if (saved.label !== current.label) {
            changes.push('label');
        }
        if (saved.protected !== current.protected) {
            changes.push('protected');
        }
        if (changes.length > 0 && !this.destroyed) {
            this.publish(VERSION_SNAPSHOT_UPDATED, { snapshot: metadata, changes });
            this.changed([{ type: 'updated', id: metadata.id, snapshot: metadata }]);
        }
        return metadata;
    }

    private async deleteOne(id: string): Promise<void> {
        await this.assertAlive();
        if (this.index) {
            return this.deleteShared(this.index, [id]);
        }
        await this.store.delete(id);
        if (!this.destroyed) {
            this.publish(VERSION_SNAPSHOT_DELETED, { id });
            this.changed([{ type: 'deleted', id }]);
        }
    }

    private async deleteMany(ids: readonly string[]): Promise<void> {
        await this.assertAlive();
        if (this.index) {
            return this.deleteShared(this.index, ids);
        }
        if (this.store.deleteMany) {
            await this.store.deleteMany(ids);
            if (!this.destroyed) {
                ids.forEach((id: string) => this.publish(VERSION_SNAPSHOT_DELETED, { id }));
                this.changed(ids.map((id: string): VersionHistoryChange => ({ type: 'deleted', id })));
            }
            return;
        }
        for (const id of ids) {
            await this.deleteOne(id);
        }
    }

    private async prune(now?: number): Promise<PruneResult> {
        await this.assertAlive();
        const index: VersionMetadataIndex | undefined = this.index;
        // Pending entries are never pruned: their bodies are still on the way to the storage.
        const items: VersionSnapshotMetadata[] = index
            ? index.list().filter((entry: VersionSnapshotMetadata): boolean => !entry.pending)
            : await this.loadAllMetadata();
        const ids: string[] = pruneIds(items, now ?? Date.now(), {
            maxAgeMs: this.options.retention?.maxAgeMs ?? 30 * 24 * 60 * 60 * 1000,
            maxCount: this.options.retention?.maxCount
        });
        if (index) {
            // The shared list drops them at once; bodies follow and a failed body delete is retried later.
            index.markDeleted(ids, Date.now());
        }
        const { deletedIds, failedId }: PruneResult = index
            ? await this.deleteBodies(index, ids).then((): PruneResult => ({ deletedIds: ids }))
            : await this.deleteForPrune(ids);
        const result: PruneResult = { deletedIds: deletedIds, failedId: failedId };
        if (!this.destroyed) {
            this.publish(VERSION_HISTORY_PRUNED, result);
            this.changed(deletedIds.map((id: string): VersionHistoryChange => ({ type: 'deleted', id })));
        }
        return result;
    }

    /**
     * Deletes ids for a prune pass. An id that is already gone (for example another
     * client pruned it first) counts as deleted, and a partial `deleteMany` is
     * reconciled against what is still stored.
     *
     * @param {string[]} ids - Ids selected for deletion.
     * @returns {Promise<PruneResult>} Ids that are gone and the first one that is not.
     * @private
     */
    private async deleteForPrune(ids: readonly string[]): Promise<PruneResult> {
        const storage: BoundStorage = this.store;
        const deletedIds: string[] = [];
        if (ids.length === 0) {
            return { deletedIds: deletedIds };
        }
        if (storage.deleteMany) {
            try {
                const outcome: void | VersionHistoryDeleteManyResult = await storage.deleteMany(ids);
                const confirmed: readonly string[] = outcome && outcome.deletedIds ? outcome.deletedIds : ids;
                confirmed.forEach((id: string): void => { deletedIds.push(id); });
                return { deletedIds: deletedIds };
            } catch {
                return this.reconcileDeletes(ids);
            }
        }
        for (const id of ids) {
            try {
                await storage.delete(id);
                deletedIds.push(id);
            } catch {
                const gone: boolean = await this.isGone(id);
                if (gone) {
                    deletedIds.push(id);
                } else {
                    return { deletedIds: deletedIds, failedId: id };
                }
            }
        }
        return { deletedIds: deletedIds };
    }

    private async reconcileDeletes(ids: readonly string[]): Promise<PruneResult> {
        const deletedIds: string[] = [];
        let failedId: string | undefined;
        for (const id of ids) {
            if (await this.isGone(id)) {
                deletedIds.push(id);
            } else if (failedId === undefined) {
                failedId = id;
            }
        }
        return { deletedIds: deletedIds, failedId: failedId };
    }

    private async isGone(id: string): Promise<boolean> {
        try {
            return (await this.store.loadById(id)) === null;
        } catch {
            return false;
        }
    }

    private async exportOne(id: string): Promise<VersionExport | null> {
        await this.assertAlive();
        const snapshot: VersionSnapshot | null = await this.read(id);
        if (!snapshot) {
            return null;
        }
        return { format: 'headless-document', version: 1, snapshot };
    }

    private async importOne(data: VersionExport, options?: SnapshotImportOptions): Promise<VersionSnapshot> {
        await this.assertAlive();
        if (!data || data.format !== 'headless-document' || data.version !== 1 || !data.snapshot) {
            throw new Error('The export envelope is not a version 1 headless document.');
        }
        this.assertDocument(data.snapshot.document);
        const keepId: boolean = options?.keepId === true;
        if (keepId) {
            const existing: VersionSnapshot | null = this.index && this.index.get(data.snapshot.id)
                ? data.snapshot
                : await this.store.loadById(data.snapshot.id);
            if (existing) {
                throw new Error(`Snapshot "${data.snapshot.id}" already exists.`);
            }
        }
        const now: number = Date.now();
        const draft: VersionSnapshot = copySnapshot(data.snapshot);
        draft.id = keepId ? data.snapshot.id : createId();
        draft.createdAt = now;
        draft.updatedAt = now;
        draft.source = 'import';
        draft.protected = options?.protected === true;
        draft.label = data.snapshot.label ?? '';
        if (this.destroyed) {
            throw new Error('Version history was destroyed before the snapshot was saved.');
        }
        const saved: VersionSnapshot = await this.store.save(draft);
        if (!this.destroyed) {
            this.announceCreated(saved);
        }
        return saved;
    }

    private async loadAllMetadata(): Promise<VersionSnapshotMetadata[]> {
        const pageSize: number = 100;
        const all: VersionSnapshotMetadata[] = [];
        let offset: number = 0;
        let total: number = 0;
        do {
            const page: VersionSnapshotPage<VersionSnapshotMetadata> = await this.store.load({ limit: pageSize, offset });
            page.items.forEach((item: VersionSnapshotMetadata) => { all.push(item); });
            total = page.total;
            offset += page.items.length;
            if (page.items.length === 0) {
                break;
            }
        } while (offset < total);
        return all;
    }

    /**
     * Lists, publishes to the shared list when there is one, and raises the events of a saved snapshot.
     *
     * @param {VersionSnapshot} saved - Snapshot the storage returned.
     * @returns {void}
     */
    private announceCreated(saved: VersionSnapshot): void {
        let created: VersionSnapshotMetadata = toMetadata(saved);
        const index: VersionMetadataIndex | undefined = this.index;
        if (index) {
            const deferred: boolean = typeof this.options.storage.whenShared === 'function';
            if (deferred) {
                created = markPending(created);
                this.ownPending.add(created.id);
            }
            this.publishShared(index, created);
            if (deferred) {
                this.trackShared(index, created.id);
            }
        }
        this.publish(VERSION_SNAPSHOT_CREATED, { snapshot: created });
        this.changed([{ type: 'created', id: created.id, snapshot: created }]);
    }

    /**
     * Writes an entry to the shared list. A failed write is kept and retried, so the stored
     * body is listed later; the id makes a retry write nothing twice.
     *
     * @param {VersionMetadataIndex} index - Shared list.
     * @param {VersionSnapshotMetadata} entry - Entry to write.
     * @returns {void}
     */
    private publishShared(index: VersionMetadataIndex, entry: VersionSnapshotMetadata): void {
        try {
            index.publish(entry);
            this.outbox.delete(entry.id);
        } catch (error) {
            const first: boolean = !this.outbox.has(entry.id);
            this.outbox.set(entry.id, entry);
            if (first) {
                this.publish(VERSION_HISTORY_ERROR, { operation: 'publish', error, willRetry: true });
                setTimeout((): void => { this.flushOutbox(); }, 0);
            }
        }
    }

    /**
     * Retries the entries whose publication failed.
     *
     * @returns {void}
     */
    private flushOutbox(): void {
        const index: VersionMetadataIndex | undefined = this.index;
        if (this.destroyed || !index || index.getState() !== 'ready') {
            return;
        }
        Array.from(this.outbox.values()).forEach((entry: VersionSnapshotMetadata): void => {
            try {
                index.publish(entry);
                this.outbox.delete(entry.id);
            } catch {
                // Still failing; the next ready state retries.
            }
        });
    }

    /**
     * Marks a pending entry available once the storage has shared its body and the body can be
     * read. When the storage reports the body will never be shared, the entry is removed.
     *
     * @param {VersionMetadataIndex} index - Shared list.
     * @param {string} id - Snapshot id.
     * @returns {void}
     */
    private trackShared(index: VersionMetadataIndex, id: string): void {
        const storage: VersionHistoryStorage = this.options.storage;
        const context: VersionHistoryOperationContext = { documentId: this.options.documentId ?? 'default' };
        const shared: Promise<void> = typeof storage.whenShared === 'function'
            ? storage.whenShared(id, context)
            : Promise.resolve();
        shared.then((): void => {
            this.store.loadById(id).then((body: VersionSnapshot | null): void => {
                if (body && !this.destroyed && index === this.index) {
                    this.confirmShared(index, id);
                }
            }, (): void => {
                // Not readable now: the entry stays pending and a later repair pass checks it again.
            });
        }, (error: unknown): void => this.shareFailed(index, id, error));
    }

    /**
     * Marks an entry available and reports it here: as `updated` when it was listed pending,
     * as `created` when it was hidden.
     *
     * @param {VersionMetadataIndex} index - Shared list.
     * @param {string} id - Snapshot id.
     * @returns {void}
     */
    private confirmShared(index: VersionMetadataIndex, id: string): void {
        const before: VersionSnapshotMetadata | null = index.get(id);
        index.markAvailable(id);
        const after: VersionSnapshotMetadata | null = index.get(id);
        const wasOwn: boolean = this.ownPending.delete(id);
        const wasHidden: boolean = this.hiddenPending.delete(id);
        if (!before || !before.pending || !after || after.pending) {
            return;
        }
        if (wasHidden || !wasOwn) {
            this.changed([{ type: 'created', id, snapshot: toMetadata(after) }]);
        } else {
            this.changed([{ type: 'updated', id, snapshot: toMetadata(after) }]);
        }
    }

    /**
     * Removes a pending entry whose body the storage will never share, so the list holds no
     * version that cannot be opened. The storage copy, if any, is left as it is.
     *
     * @param {VersionMetadataIndex} index - Shared list.
     * @param {string} id - Snapshot id.
     * @param {unknown} error - Why the body is not shared.
     * @returns {void}
     */
    private shareFailed(index: VersionMetadataIndex, id: string, error: unknown): void {
        const wasOwn: boolean = this.ownPending.delete(id);
        this.hiddenPending.delete(id);
        const entry: VersionSnapshotMetadata | null = this.destroyed || index !== this.index ? null : index.get(id);
        if (!entry || !entry.pending) {
            // Deleted meanwhile, or shared after all.
            return;
        }
        try {
            index.markDeleted([id], Date.now());
            index.markBodyGone([id]);
        } catch {
            // The list is not writable now; the entry stays pending and hidden from collaborators.
            return;
        }
        this.publish(VERSION_HISTORY_ERROR, { operation: 'publish', error, willRetry: false });
        if (wasOwn) {
            this.changed([{ type: 'deleted', id }]);
        }
    }

    /**
     * Copies the storage history into an empty shared list, once per collaborative document.
     *
     * @param {VersionMetadataIndex} index - Shared list.
     * @returns {Promise<void>} Resolves when the list is hydrated.
     */
    private async hydrate(index: VersionMetadataIndex): Promise<void> {
        if (index.isHydrated()) {
            return;
        }
        const items: VersionSnapshotMetadata[] = await this.loadAllMetadata();
        if (this.destroyed || index !== this.index || index.isHydrated()) {
            return;
        }
        const deferred: boolean = typeof this.options.storage.whenShared === 'function';
        index.hydrate(items.map((item: VersionSnapshotMetadata): VersionSnapshotMetadata =>
            deferred ? markPending(toMetadata(item)) : toMetadata(item)));
        if (deferred) {
            items.forEach((item: VersionSnapshotMetadata): void => {
                this.ownPending.add(item.id);
                this.trackShared(index, item.id);
            });
        }
    }

    /**
     * Runs a repair pass when this client writes automatic snapshots, at most once a minute:
     * lists stored snapshots missing from the shared list, confirms pending entries, and
     * retries body deletes that failed.
     *
     * @returns {void}
     */
    private maybeRepair(): void {
        const index: VersionMetadataIndex | undefined = this.index;
        const now: number = Date.now();
        if (!index || this.destroyed || !this.ready || !this.mayWriteAutomatically() || now - this.lastRepair < REPAIR_INTERVAL_MS) {
            return;
        }
        this.lastRepair = now;
        void this.repair(index);
    }

    private async repair(index: VersionMetadataIndex): Promise<void> {
        try {
            const page: VersionSnapshotPage<VersionSnapshotMetadata> = await this.store.load({ limit: REPAIR_PAGE_SIZE, offset: 0 });
            if (this.destroyed || index !== this.index) {
                return;
            }
            const deferred: boolean = typeof this.options.storage.whenShared === 'function';
            page.items.forEach((item: VersionSnapshotMetadata): void => {
                if (index.publish(deferred ? markPending(toMetadata(item)) : toMetadata(item)) === 'published' && deferred) {
                    this.ownPending.add(item.id);
                    this.trackShared(index, item.id);
                }
            });
            index.list().forEach((entry: VersionSnapshotMetadata): void => {
                if (entry.pending) {
                    this.trackShared(index, entry.id);
                }
            });
            await this.deleteBodies(index, index.pendingBodyDeletes());
        } catch (error) {
            if (!this.destroyed && index === this.index) {
                this.publish(VERSION_HISTORY_ERROR, { operation: 'publish', error, willRetry: true });
            }
        }
    }

    /**
     * @param {SnapshotQuery} [query] - Page and filters.
     * @returns {Promise<VersionSnapshotPage<VersionSnapshotMetadata>>} Metadata page from the shared list or the storage.
     */
    private async list(query?: SnapshotQuery): Promise<VersionSnapshotPage<VersionSnapshotMetadata>> {
        if (!this.index) {
            return this.store.load(query);
        }
        await this.assertAlive();
        const index: VersionMetadataIndex | undefined = this.index;
        if (!index) {
            return this.store.load(query);
        }
        const page: VersionSnapshotPage<VersionSnapshotMetadata> = pageMetadata(sortedById(this.visible(index)), query);
        return { items: page.items.map(toMetadata), total: page.total };
    }

    /**
     * Reads one snapshot. With a shared list, the entry must be listed and available, and
     * its metadata wins over the copy the storage kept at creation.
     *
     * @param {string} id - Snapshot id.
     * @returns {Promise<VersionSnapshot | null>} Snapshot, or null when not listed.
     */
    private async read(id: string): Promise<VersionSnapshot | null> {
        if (!this.index) {
            return this.store.loadById(id);
        }
        await this.assertAlive();
        const index: VersionMetadataIndex | undefined = this.index;
        if (!index) {
            return this.store.loadById(id);
        }
        const entry: VersionSnapshotMetadata | null = index.get(id);
        if (!entry) {
            return null;
        }
        if (entry.pending && !this.ownPending.has(id)) {
            throw new VersionUnavailableError(id, 'pending');
        }
        const body: VersionSnapshot | null = await this.store.loadById(id);
        if (!body) {
            throw new VersionUnavailableError(id, 'missing');
        }
        const latest: VersionSnapshotMetadata = index.get(id) || entry;
        const snapshot: VersionSnapshot = copySnapshot(body);
        snapshot.label = latest.label;
        snapshot.protected = latest.protected;
        snapshot.updatedAt = latest.updatedAt;
        return snapshot;
    }

    /**
     * Changes label and protection in the shared list only. The storage copy stays as it was at creation.
     *
     * @param {VersionMetadataIndex} index - Shared list.
     * @param {string} id - Snapshot id.
     * @param {Function} next - Computes the new fields from the current entry.
     * @returns {Promise<VersionSnapshotMetadata>} Entry after the change.
     */
    private async updateShared(
        index: VersionMetadataIndex,
        id: string,
        next: (current: VersionSnapshotMetadata) => { label: string; protected: boolean }
    ): Promise<VersionSnapshotMetadata> {
        const current: VersionSnapshotMetadata | null = index.get(id);
        if (!current) {
            throw new Error(`Snapshot "${id}" was not found.`);
        }
        const fields: { label: string; protected: boolean } = next(current);
        const changes: VersionSnapshotChange[] = [];
        if (fields.label !== current.label) {
            changes.push('label');
        }
        if (fields.protected !== current.protected) {
            changes.push('protected');
        }
        if (changes.length === 0) {
            return toMetadata(current);
        }
        const updated: VersionSnapshotMetadata | null = index.update(id, fields, Date.now());
        if (!updated) {
            throw new Error(`Snapshot "${id}" was not found.`);
        }
        const metadata: VersionSnapshotMetadata = toMetadata(updated);
        this.publish(VERSION_SNAPSHOT_UPDATED, { snapshot: metadata, changes });
        this.changed([{ type: 'updated', id: metadata.id, snapshot: metadata }]);
        return metadata;
    }

    /**
     * Removes entries from the shared list first, then deletes their bodies. A failed body
     * delete is retried by a later repair pass; the entries stay removed.
     *
     * @param {VersionMetadataIndex} index - Shared list.
     * @param {string[]} ids - Snapshot ids.
     * @returns {Promise<void>} Resolves once the bodies were deleted or left for a retry.
     */
    private async deleteShared(index: VersionMetadataIndex, ids: readonly string[]): Promise<void> {
        const missing: string | undefined = ids.filter((id: string): boolean => !index.get(id))[0];
        if (missing !== undefined) {
            throw new Error(`Snapshot "${missing}" was not found.`);
        }
        index.markDeleted(ids, Date.now());
        ids.forEach((id: string): void => {
            this.ownPending.delete(id);
            this.publish(VERSION_SNAPSHOT_DELETED, { id });
        });
        this.changed(ids.map((id: string): VersionHistoryChange => ({ type: 'deleted', id })));
        await this.deleteBodies(index, ids);
    }

    /**
     * Deletes bodies and records which are gone in the shared list.
     *
     * @param {VersionMetadataIndex} index - Shared list.
     * @param {string[]} ids - Snapshot ids.
     * @returns {Promise<void>} Never rejects.
     */
    private async deleteBodies(index: VersionMetadataIndex, ids: readonly string[]): Promise<void> {
        if (ids.length === 0) {
            return;
        }
        const result: PruneResult = await this.deleteForPrune(ids);
        if (result.deletedIds.length > 0 && !this.destroyed && index === this.index) {
            index.markBodyGone(result.deletedIds);
        }
    }

    private assertDocument(document: DocumentRoot): void {
        if (!document || document.type !== 'document' || typeof document.schemaVersion !== 'number') {
            throw new Error('The snapshot document is not a DocumentRoot.');
        }
        const live: DocumentRoot = this.editor.getDocument();
        if (document.schemaVersion !== live.schemaVersion) {
            throw new Error(`Snapshot schemaVersion ${document.schemaVersion} does not match the editor schemaVersion ${live.schemaVersion}.`);
        }
    }

    private async assertAlive(): Promise<void> {
        await this.readyPromise;
        if (this.destroyed) {
            throw new Error('Version history has been destroyed.');
        }
    }

    private readUser(): VersionSnapshot['createdBy'] {
        if (!this.options.getCurrentUser) {
            return undefined;
        }
        const user: VersionSnapshot['createdBy'] = this.options.getCurrentUser();
        if (!user || !user.id) {
            return undefined;
        }
        return { id: user.id, name: user.name };
    }


    private publish(type: string, payload: unknown): void {
        if (this.destroyed) {
            return;
        }
        this.eventBus.publish({ type, payload } as never);
    }
}

/**
 * @returns {string} New snapshot id.
 * @private
 */
function createId(): string {
    return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * @param {VersionSnapshotMetadata[]} items - Entries in any order.
 * @returns {VersionSnapshotMetadata[]} Entries ordered by id, newest id first, so entries
 * saved in the same millisecond keep one order on every client after the stable date sort.
 * @private
 */
function sortedById(items: VersionSnapshotMetadata[]): VersionSnapshotMetadata[] {
    return items.sort((a: VersionSnapshotMetadata, b: VersionSnapshotMetadata): number => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
}

/**
 * @param {VersionSnapshotMetadata} meta - Metadata copy.
 * @returns {VersionSnapshotMetadata} The same copy, marked pending.
 * @private
 */
function markPending(meta: VersionSnapshotMetadata): VersionSnapshotMetadata {
    meta.pending = true;
    return meta;
}

/**
 * Copies snapshot
 *
 * @param {VersionSnapshot} snapshot - The snapshot to copy
 * @returns {VersionSnapshot} New snapshot.
 * @private
 */
function copySnapshot(snapshot: VersionSnapshot): VersionSnapshot {
    return {
        id: snapshot.id,
        createdAt: snapshot.createdAt,
        updatedAt: snapshot.updatedAt,
        label: snapshot.label,
        source: snapshot.source,
        protected: snapshot.protected,
        schemaVersion: snapshot.schemaVersion,
        createdBy: snapshot.createdBy,
        document: snapshot.document
    };
}

/**
 * Storage calls with the owning document already attached.
 *
 * @hidden
 */
export interface BoundStorage {
    load: VersionHistoryStorage['load'];
    loadById: VersionHistoryStorage['loadById'];
    save(snapshot: VersionSnapshot, context?: VersionHistorySaveContext): Promise<VersionSnapshot>;
    delete(id: string): Promise<void>;
    deleteMany?: (ids: readonly string[]) => Promise<void | VersionHistoryDeleteManyResult>;
}

/**
 * Wraps a storage so every call carries `documentId`. A call keeps that document
 * even if the storage instance is later connected to another one (HG-4).
 *
 * @param {VersionHistoryStorage} storage - Application storage.
 * @param {string} documentId - Document this service serves.
 * @returns {BoundStorage} Bound calls.
 * @hidden
 */
export function bindStorage(storage: VersionHistoryStorage, documentId: string): BoundStorage {
    const ctx: VersionHistoryOperationContext = { documentId: documentId };
    const bound: BoundStorage = {
        load: (query?: SnapshotQuery): Promise<VersionSnapshotPage<VersionSnapshotMetadata>> => storage.load(query, ctx),
        loadById: (id: string): Promise<VersionSnapshot | null> => storage.loadById(id, ctx),
        save: (snapshot: VersionSnapshot, context?: VersionHistorySaveContext): Promise<VersionSnapshot> =>
            storage.save(snapshot, context && context.idempotencyKey
                ? { documentId: documentId, idempotencyKey: context.idempotencyKey }
                : ctx),
        delete: (id: string): Promise<void> => storage.delete(id, ctx)
    };
    // Looked up on every access: a host may add or remove `deleteMany` after setup.
    Object.defineProperty(bound, 'deleteMany', {
        enumerable: true,
        get: (): BoundStorage['deleteMany'] => {
            if (!storage || typeof storage.deleteMany !== 'function') {
                return undefined;
            }
            return (ids: readonly string[]): Promise<void | VersionHistoryDeleteManyResult> =>
                (storage.deleteMany as NonNullable<VersionHistoryStorage['deleteMany']>)(ids, ctx);
        }
    });
    return bound;
}

/**
 * FNV-1a over the UTF-16 code units, run with two seeds for a 64-bit hex key.
 *
 * @param {string} text - Text to hash.
 * @returns {string} Hex string.
 * @private
 */
function hashText(text: string): string {
    let first: number = 0x811c9dc5;
    let second: number = 0x01000193;
    for (let i: number = 0; i < text.length; i++) {
        const code: number = text.charCodeAt(i);
        first = Math.imul(first ^ code, 0x01000193);
        second = Math.imul(second ^ code, 0x85ebca6b);
    }
    return (first >>> 0).toString(16) + (second >>> 0).toString(16);
}

/**
 * @param {unknown} error - A failed initialization.
 * @returns {boolean} True for a configuration error, which is never retried.
 */
function isConfigurationError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'VersionHistoryConfigurationError';
}
