/**
 * Debounced automatic snapshots.
 *
 * Listens to public `documentChanged`. Does not read transaction origin.
 */

import type { DocumentChangeAction, DocumentChangedEventArgs } from '../../../core/events/public-events/document-events';
import type { IDisposable } from '../../../core/events';
import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import { DOCUMENT_CHANGED } from '../../../core/events/event-names';
import type { EventBus } from '../../../core/events/event-bus';

/**
 * Outcome of one capture.
 *
 * `saved` and `unchanged` leave nothing to retry. `failed` and `skipped` keep the
 * scheduler dirty so a later change or the safety timer tries again.
 *
 * @hidden
 */
export type CaptureResult = 'saved' | 'unchanged' | 'failed' | 'skipped';

/**
 * Hooks the scheduler needs from the service.
 *
 * @hidden
 */
export interface AutoSnapshotHost {
    /** True while a restore dispatched by this extension is in progress. */
    isRestoring(): boolean;
    /** True after destroy. */
    isDestroyed(): boolean;
    /** True after `whenReady` has resolved. */
    isReady(): boolean;
    /** Captures with the given source. Must not throw. */
    capture(source: 'auto' | 'safety'): Promise<CaptureResult>;
}

/**
 * Schedules automatic snapshots from `documentChanged`.
 *
 * Dirty state is a change counter, not a flag. A capture records the counter
 * when it starts and marks the document clean only when the counter has not
 * moved by the time the save finishes, so a change made during a save is never
 * lost.
 *
 * @hidden
 */
export class AutoSnapshotScheduler {
    private debounceTimer: ReturnType<typeof setTimeout> | undefined;
    private safetyTimer: ReturnType<typeof setInterval> | undefined;
    private subscription: IDisposable | undefined;
    private changeSeq: number = 0;
    private cleanSeq: number = 0;
    private inFlight: boolean = false;
    private queuedSource: 'auto' | 'safety' | undefined;
    private started: boolean = false;
    private readonly editor: HeadlessEditor;
    private readonly host: AutoSnapshotHost;
    private readonly options: {
        debounceMs: number;
        maxIntervalMs: number;
        actions: readonly DocumentChangeAction[];
    };

    /**
     * @param {HeadlessEditor} editor - Editor whose document changes are observed.
     * @param {AutoSnapshotHost} host - Service hooks.
     * @param {object} options - Timing and action filter.
     * @param {number} options.debounceMs - Quiet period before an auto snapshot.
     * @param {number} options.maxIntervalMs - Safety interval. Zero disables it.
     * @param {DocumentChangeAction[]} options.actions - Actions that schedule a snapshot. Empty matches all.
     */
    public constructor(
        editor: HeadlessEditor,
        host: AutoSnapshotHost,
        options: {
            debounceMs: number;
            maxIntervalMs: number;
            actions: readonly DocumentChangeAction[];
        }
    ) {
        this.editor = editor;
        this.host = host;
        this.options = options;
    }

    /**
     * @returns {boolean} True when a change has not been captured yet.
     * @hidden
     */
    public isDirty(): boolean {
        return this.changeSeq !== this.cleanSeq;
    }

    /**
     * Subscribes and starts the safety timer. Does nothing when already started.
     *
     * @returns {void}
     * @hidden
     */
    public start(): void {
        if (this.started) {
            return;
        }
        this.started = true;
        const bus: EventBus = this.editor.eventBus;
        this.subscription = bus.subscribe(DOCUMENT_CHANGED, (event: { payload: DocumentChangedEventArgs }): void => {
            this.onDocumentChanged(event.payload);
        });
        if (this.options.maxIntervalMs > 0) {
            this.safetyTimer = setInterval((): void => {
                this.onSafety();
            }, this.options.maxIntervalMs);
        }
    }

    /**
     * Clears timers and the subscription. Does not capture.
     *
     * @returns {void}
     * @hidden
     */
    public stop(): void {
        this.started = false;
        this.queuedSource = undefined;
        this.clearDebounce();
        if (this.safetyTimer) {
            clearInterval(this.safetyTimer);
            this.safetyTimer = undefined;
        }
        if (this.subscription) {
            this.subscription.dispose();
            this.subscription = undefined;
        }
    }

    /**
     * Drops a pending debounce and forgets earlier changes. Used when this client
     * stops being the writer and when it becomes one.
     *
     * @returns {void}
     * @hidden
     */
    public reset(): void {
        this.clearDebounce();
        this.queuedSource = undefined;
        this.cleanSeq = this.changeSeq;
    }

    /**
     * Treats the current document as changed and schedules a capture.
     *
     * @returns {void}
     * @hidden
     */
    public markChanged(): void {
        if (!this.started || this.host.isDestroyed()) {
            return;
        }
        this.changeSeq++;
        this.scheduleDebounce();
    }

    private onDocumentChanged(payload: DocumentChangedEventArgs): void {
        if (this.host.isDestroyed() || this.host.isRestoring() || !this.host.isReady()) {
            return;
        }
        if (this.options.actions.length > 0 && this.options.actions.indexOf(payload.action) === -1) {
            return;
        }
        this.changeSeq++;
        this.scheduleDebounce();
    }

    private scheduleDebounce(): void {
        this.clearDebounce();
        this.debounceTimer = setTimeout((): void => {
            this.debounceTimer = undefined;
            if (!this.isDirty() || this.host.isDestroyed() || this.host.isRestoring()) {
                return;
            }
            this.trigger('auto');
        }, this.options.debounceMs);
    }

    private onSafety(): void {
        if (!this.isDirty() || this.host.isDestroyed() || this.host.isRestoring() || !this.host.isReady()) {
            return;
        }
        this.clearDebounce();
        this.trigger('safety');
    }

    private trigger(source: 'auto' | 'safety'): void {
        if (this.inFlight) {
            this.queuedSource = source;
            return;
        }
        this.inFlight = true;
        const seq: number = this.changeSeq;
        this.host.capture(source).then((result: CaptureResult): void => {
            if ((result === 'saved' || result === 'unchanged') && seq === this.changeSeq) {
                this.cleanSeq = seq;
            }
        }, (): void => undefined).then((): void => {
            this.inFlight = false;
            const queued: 'auto' | 'safety' | undefined = this.queuedSource;
            this.queuedSource = undefined;
            if (queued && this.started && this.isDirty() && !this.host.isDestroyed()) {
                this.trigger(queued);
            }
        });
    }

    private clearDebounce(): void {
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
            this.debounceTimer = undefined;
        }
    }
}
