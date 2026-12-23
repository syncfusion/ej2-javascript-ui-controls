/**
 * Applies history changes to the store and keeps it in step with the version list.
 *
 * - Every change is applied at once and its event raised at once. A collaborative
 *   editor reads the shared version list of the document, so a collaborator's change
 *   is as certain as a local one and needs no confirming read.
 * - `gap`, panel show, window focus and the polling interval run a reconcile pass
 *   that diffs the first page against the store. The list is never cleared. The
 *   module runs the window-focus and polling passes only when the list comes from
 *   the storage (a standalone editor); the shared list needs neither.
 *
 * At most one read is in flight; requests made meanwhile coalesce into one more pass.
 */
import { VersionHistoryChange, VersionHistoryChangedPayload, VersionSnapshotMetadata } from '@syncfusion/ej2-headless-editor';
import { HistoryEntry, HistoryStore, StoreDiff, StorePage } from './history-store';
import { VersionChangeOrigin } from '../interface';

/**
 * Page size of a reconcile pass.
 *
 * @hidden
 */
export const RECONCILE_PAGE: number = 50;

/**
 * A history change that reached the store.
 *
 * @hidden
 */
export interface AppliedChange {
    /** Kind of change. */
    type: 'created' | 'updated' | 'deleted';
    /** Version id. */
    id: string;
    /** Where it came from. */
    origin: VersionChangeOrigin;
    /** Metadata before an update, when it was loaded. */
    before?: VersionSnapshotMetadata;
}

/**
 * Module members the reconciler uses.
 *
 * @hidden
 */
export interface ReconcilerHost {
    /** Reads one page of metadata. Rejects or resolves `null` when the operation went stale. */
    load(limit: number, labeledOnly: boolean): Promise<StorePage | null>;
    /** Shows a store change. */
    render(diff: StoreDiff): void;
    /** Raises the event of an applied change. */
    confirmed(change: AppliedChange): void;
    /** Reports a failed read. */
    failed(error: unknown): void;
    /** Whether the polling interval should read the list now. */
    polls(): boolean;
}

/**
 * @hidden
 */
export class Reconciler {
    private readonly store: HistoryStore;
    private readonly host: ReconcilerHost;
    private pollTimer: number = 0;
    private running: Promise<void> | null = null;
    private again: boolean = false;
    private disposed: boolean = false;
    private retention: { [id: string]: boolean } = {};

    /**
     * @param {HistoryStore} store - Store to keep current.
     * @param {ReconcilerHost} host - Module callbacks.
     */
    constructor(store: HistoryStore, host: ReconcilerHost) {
        this.store = store;
        this.host = host;
    }

    /**
     * Marks ids that a prune pass is about to delete, so their `deleted` event says `retention`.
     *
     * @param {string[]} ids - Ids deleted by retention.
     * @returns {void}
     */
    public markRetention(ids: readonly string[]): void {
        for (let i: number = 0; i < ids.length; i++) {
            this.retention[ids[i as number]] = true;
        }
    }

    /**
     * Whether a deleted id was removed by retention. Reading clears the mark.
     *
     * @param {string} id - Version id.
     * @returns {boolean} `true` for a prune.
     */
    public takeRetention(id: string): boolean {
        const marked: boolean = this.retention[id as string] === true;
        delete this.retention[id as string];
        return marked;
    }

    /**
     * Applies a `versionHistoryChanged` payload.
     *
     * @param {VersionHistoryChangedPayload} payload - Headless payload.
     * @returns {void}
     */
    public apply(payload: VersionHistoryChangedPayload): void {
        if (this.disposed || !payload) {
            return;
        }
        const origin: VersionChangeOrigin = payload.origin;
        const changes: readonly VersionHistoryChange[] = payload.changes || [];
        for (let i: number = 0; i < changes.length; i++) {
            const change: VersionHistoryChange = changes[i as number];
            const entry: HistoryEntry | undefined = this.store.get(change.id);
            const applied: AppliedChange = { type: change.type, id: change.id, origin: origin };
            if (change.type === 'deleted') {
                const known: boolean = !!entry || this.store.hasMore();
                this.host.render(this.store.remove(change.id));
                if (!known) {
                    continue;
                }
            } else if (change.snapshot) {
                applied.before = entry ? entry.meta : undefined;
                this.host.render(this.store.upsert(change.snapshot));
            } else {
                continue;
            }
            this.host.confirmed(applied);
        }
        if (payload.gap) {
            this.request();
        }
    }

    /**
     * Runs a reconcile pass now, or once more after the pass in flight.
     *
     * @returns {Promise<void>} Settles when the pass ends.
     */
    public request(): Promise<void> {
        if (this.disposed) {
            return Promise.resolve();
        }
        if (this.running) {
            this.again = true;
            return this.running;
        }
        const pass: Promise<void> = this.pass().then((): Promise<void> | void => {
            this.running = null;
            if (this.again && !this.disposed) {
                this.again = false;
                return this.request();
            }
            return undefined;
        });
        this.running = pass;
        return pass;
    }

    /**
     * Starts or stops the polling fallback.
     *
     * @param {number} interval - Milliseconds between passes; 0 or less stops polling.
     * @returns {void}
     */
    public setPolling(interval: number): void {
        if (this.pollTimer) {
            window.clearInterval(this.pollTimer);
            this.pollTimer = 0;
        }
        if (!this.disposed && interval > 0) {
            this.pollTimer = window.setInterval((): void => {
                if (document.visibilityState !== 'hidden' && this.host.polls()) {
                    this.request();
                }
            }, interval);
        }
    }

    /**
     * Stops every timer and ignores later results.
     *
     * @returns {void}
     */
    public dispose(): void {
        this.disposed = true;
        this.setPolling(0);
    }

    private pass(): Promise<void> {
        const since: number = this.store.now();
        const limit: number = RECONCILE_PAGE;
        return this.host.load(limit, this.store.namedOnly).then((page: StorePage | null): void => {
            if (page && !this.disposed) {
                this.host.render(this.store.reconcile(page, limit, since));
            }
        }, (error: unknown): void => {
            if (!this.disposed) {
                this.host.failed(error);
            }
        });
    }
}
