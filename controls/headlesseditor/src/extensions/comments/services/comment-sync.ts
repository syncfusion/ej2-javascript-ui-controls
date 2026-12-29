/**
 * `CommentSync` — the bridge between plugin deltas and the store.
 *
 * `applyCommit(delta)` is the single public entry point. It runs the
 * early-return guard, then in order:
 *  1. push actions into the store
 *  2. move threads across the anchor state machine
 *  3. notify the provider (awaited off the critical path)
 *  4. publish fact events on the EventBus
 *  5. publish the batched `commentThreadsChanged` event once
 *
 * `CommentSync` is PM-free. It receives the PM-free delta built by the
 * plugin, never a raw transaction.
 */

import type { EventBus } from '../../../core/events';
import type { CommentAuthor, CommentMessage, CommentThread } from '../models/thread';
import type { CommentsAnchorSnapshot, CommentCommitDelta, CommentMutation } from '../models';
import type { AnchorSegment, ThreadAnchor } from '../models/anchor';
import type { CommentOrphanPolicy } from '../models/comments-options';
import { COMMENT_THREADS_CHANGED, COMMENT_SYNC_STATE_CHANGED } from '../events/comment-event-names';
import type {
    CommentAction,
    CommentChange,
    CommentSyncReason,
    CommentSyncStatePayload,
    CommentSyncStatus,
    CommentThreadsChangedPayload
} from '../events/comment-event-payloads';
import type { CommentProvider, ProviderChange } from './comment-provider';
import { isCollaborativeProvider } from './collaborative-provider';
import { CommentStore, type StoredThread } from './comment-store';

/**
 * Optional callback fired after every non-empty commit. The panel and
 * the lifecycle wiring use it to schedule a re-render.
 *
 * @hidden
 */
export type CommitAppliedHandler = (snapshot: ReturnType<CommentStore['getSnapshot']>) => void;

/**
 * Owns the optimistic apply, provider calls, and event publication
 *.
 *
 * @hidden
 */
export class CommentSync {
    private readonly store: CommentStore;
    private provider: CommentProvider | undefined;
    private readonly user: CommentAuthor | undefined;
    private eventBus: EditorEventBus | undefined;
    private readonly onApplied: CommitAppliedHandler | undefined;
    /** True once the provider answered (or when there is none): unknown anchors are then `dangling`. */
    private loaded: boolean = false;
    /** Anchors of the last commit, so a thread that arrives from a provider is attached at once. */
    private lastAnchors: ReadonlyMap<string, ThreadAnchor> | undefined;
    private hadSyncError: boolean = false;
    private syncState: CommentSyncStatus = 'idle';
    private readonly orphanPolicy: CommentOrphanPolicy;
    /** Anchor last written for each thread, so an unchanged anchor is not written again. */
    private readonly persistedAnchors: Map<string, string> = new Map<string, string>();
    /** The saved anchor and quote per thread, re-attached to every whole-thread write so none strips them. */
    private readonly savedAnchors: Map<string, { quote?: string; segments: unknown }> =
    new Map<string, { quote?: string; segments: unknown }>();
    private textReader: ((from: number, to: number) => string) | undefined;
    private nodeReader: ((pos: number) => unknown) | undefined;
    private policyRunner: ((threadId: string, policy: 'resolve' | 'delete') => void) | undefined;
    private compensationRunner: ((threadId: string) => void) | undefined;
    /** True while the compensating anchor removal runs. The orphan policy must not act on it. */
    private compensating: boolean = false;

    public constructor(args: {
        readonly store: CommentStore;
        readonly provider?: CommentProvider;
        readonly user?: CommentAuthor;
        readonly eventBus?: EditorEventBus;
        readonly onApplied?: CommitAppliedHandler;
        readonly orphanPolicy?: CommentOrphanPolicy;
    }) {
        this.orphanPolicy = args.orphanPolicy ?? 'keep';
        this.store = args.store;
        this.provider = args.provider;
        this.user = args.user;
        this.eventBus = args.eventBus;
        this.onApplied = args.onApplied;
    }

    /**
     * Installs the provider after construction. Used for the collaborative provider, which exists only
     * once the Collaboration extension is ready.
     *
     * @param {CommentProvider} provider Provider that replaces the current one.
     * @returns {void} Nothing; the next connect and hydrate use the new provider.
     */
    public setProvider(provider: CommentProvider): void {
        this.provider = provider;
        this.loaded = false;
    }

    /**
     * Whether the installed provider is a collaborative one.
     *
     * @returns {boolean} `true` when a collaborative provider is installed.
     */
    public isCollaborative(): boolean {
        return isCollaborativeProvider(this.provider);
    }

    /**
     * Supplies the editor's event bus. The sync is created in `addStorage`,
     * before the editor exists, so the bus is attached from `onReady`.
     *
     * @param {object} eventBus Editor event bus the sync publishes to.
     * @returns {void} Nothing; the new bus replaces the previous one.
     */
    public attachEventBus(eventBus: EditorEventBus): void {
        this.eventBus = eventBus;
    }

    /**
     * Applies one commit delta. Returns `true` when something comment-related
     * changed and the store was updated.
     *
     * @param {CommentCommitDelta} delta Commit delta produced by the plugin.
     * @returns {boolean} `true` when the delta updated the store; `false` when it was empty.
     */
    public applyCommit(delta: CommentCommitDelta): boolean {
        this.lastAnchors = delta.snapshot.anchors;
        if (this.isEmpty(delta)) {
            return false;
        }

        // 1. Actions → store mutations.
        this.store.applyActions(delta.actions);

        // 2. Anchor state transitions. A thread that has replies is never hidden by an
        // undo (others may have answered it): it is orphaned like any lost anchor.
        const hasReplies: (id: string) => boolean = (id: string): boolean => {
            const entry: StoredThread | undefined = this.store.getThread(id);
            return !!entry && entry.thread.messages.length > 1;
        };
        this.store.applyAnchorChanges({
            orphaned: delta.orphaned.concat(delta.undone.filter(hasReplies)),
            reattached: delta.reattached,
            undone: delta.undone.filter((id: string): boolean => !hasReplies(id)),
            restored: delta.restored,
            dangling: delta.dangling
        });

        // 2b. The plugin's live anchors are the truth for what is attached,
        // orphaned (no highlight left) or hidden by an undo.
        // A collaborative provider derives hidden and restored threads from shared data, so the local
        // tombstone restore and the history-driven provider writes below do not run.
        const collaborative: boolean = this.isCollaborative();
        if (!collaborative) {
            this.restoreTombstones(delta);
        }
        // Only a thread created in this session that still has just its root
        // comment is hidden by an undo; one with replies follows the orphan
        // policy, because other people may have answered it.
        const hidden: Set<string> = new Set<string>(delta.undone.filter((id: string): boolean => {
            const entry: StoredThread | undefined = this.store.getThread(id);
            return !!entry && entry.thread.messages.length <= 1;
        }));
        this.store.applyAnchorSnapshot(delta.snapshot.anchors, hidden);
        if (this.provider && !collaborative) {
            hidden.forEach((id: string): void => { void this.provider!.deleteThread(id); });
            delta.restored.concat(delta.reattached).forEach((id: string): void => {
                const entry: StoredThread | undefined = this.store.getThread(id);
                if (entry) {
                    void this.provider!.updateThread(this.withSavedAnchor(entry.thread));
                }
            });
        }

        // 3. Provider. Async, fired-and-forgot.
        void this.dispatchProvider(delta).then((): void => { this.persistAnchors(delta); });

        // 4. Orphan policy.
        this.runOrphanPolicy(delta);

        // 5. Batched change event.
        this.publishChanged(this.describeChanges(delta));

        if (this.onApplied) {
            this.onApplied(this.store.getSnapshot());
        }
        return true;
    }

    /**
     * The thread as it must be written: with the anchor saved for it, so a write never strips the anchor.
     *
     * @param {CommentThread} thread Thread being written to the provider.
     * @returns {CommentThread} The same thread, augmented with the saved quote and anchor segments.
     */
    private withSavedAnchor(thread: CommentThread): CommentThread {
        const saved: { quote?: string; segments: unknown } | undefined = this.savedAnchors.get(thread.id);
        if (!saved) {
            return thread;
        }
        const quote: { quote: string } | {} = saved.quote !== undefined ? { quote: saved.quote } : {};
        const anchor: { anchor: { segments: unknown } } = { anchor: { segments: saved.segments } };
        return { ...thread, ...quote, data: { ...thread.data, ...anchor } };
    }

    /**
     * Supplies the reader used to save the commented text next to each anchor.
     *
     * @param {Function} reader Reader that returns the text covered by an inline range.
     * @returns {void} Nothing; the new reader replaces the previous one.
     */
    public setTextReader(reader: (from: number, to: number) => string): void {
        this.textReader = reader;
    }

    /**
     * Supplies the reader used to save a commented node (image, table, ...) next to its anchor.
     *
     * @param {Function} reader Reader that returns the node at a given position.
     * @returns {void} Nothing; the new reader replaces the previous one.
     */
    public setNodeReader(reader: (pos: number) => unknown): void {
        this.nodeReader = reader;
    }

    /**
     * Saves each attached thread's anchor (positions, commented text, block type) with
     * the thread, so the highlight can be restored on load without persisting the
     * document. A thread is written only when its anchor changed.
     *
     * @param {CommentCommitDelta} delta Commit delta the persisted anchors are derived from.
     * @returns {void} Nothing; the saved anchors and the provider writes happen as a side effect.
     */
    private persistAnchors(delta: CommentCommitDelta): void {
        // The document holds the anchors of a collaborative editor, so nothing is saved next to the thread.
        if (!this.provider || this.isCollaborative() || !this.loaded || delta.origin === 'remote') {
            return;
        }
        const provider: CommentProvider = this.provider;
        this.store.getThreads().forEach((entry: StoredThread): void => {
            const anchor: ThreadAnchor | null = entry.anchor;
            if (!anchor || anchor.state !== 'attached' || anchor.segments.length === 0
                || entry.thread.deletedAt) {
                return;
            }
            const segments: Array<Record<string, unknown>> = anchor.segments.map((s: AnchorSegment) => s.kind === 'inline'
                ? { kind: 'inline', from: s.from, to: s.to, text: this.textReader ? this.textReader(s.from, s.to) : '' }
                : { kind: 'block', pos: s.pos, nodeType: s.nodeType, node: this.nodeReader ? this.nodeReader(s.pos) : undefined });
            const key: string = JSON.stringify(segments);
            if (this.persistedAnchors.get(entry.thread.id) === key) {
                return;
            }
            this.persistedAnchors.set(entry.thread.id, key);
            const quote: string = segments.filter((s: Record<string, unknown>): boolean => s['kind'] === 'inline')
                .map((s: Record<string, unknown>): string => String(s['text'])).join(' ');
            this.savedAnchors.set(entry.thread.id, { quote, segments });
            const thread: CommentThread = this.withSavedAnchor(entry.thread);
            provider.updateThread(thread, thread.version - 1).catch((): void => undefined);
        });
    }

    /**
     * Exposes the store so the lifecycle wiring can publish snapshots.
     *
     * @returns {CommentStore} The store this sync drives.
     */
    public getStore(): CommentStore {
        return this.store;
    }

    /**
     * Empty-delta guard. A transaction that touches no comment can still
     * affect anchors (typing inside a thread); we apply state changes
     * whenever any of those lists is non-empty.
     *
     * @param {CommentCommitDelta} delta Commit delta tested for comment relevance.
     * @returns {boolean} `true` when the delta carries no actions and no anchor changes.
     */
    private isEmpty(delta: CommentCommitDelta): boolean {
        return delta.actions.length === 0
            && delta.anchorsChanged.length === 0
            && delta.orphaned.length === 0
            && delta.reattached.length === 0
            && delta.undone.length === 0
            && delta.restored.length === 0
            && delta.dangling.length === 0;
    }

    /**
     * Dispatches provider calls. Provider failures are surfaced through
     * the diagnostics service; today the sync logs
     * them so the panel can show a status banner.
     *
     * @param {CommentCommitDelta} delta Commit delta whose actions are sent to the provider.
     * @returns {Promise<void>} A promise that resolves once every action was dispatched or the first failure was published.
     */
    private async dispatchProvider(delta: CommentCommitDelta): Promise<void> {
        if (!this.provider) {
            return;
        }
        let current: CommentMutation | undefined;
        try {
            for (const action of delta.actions) {
                current = action;
                await this.dispatchAction(action);
            }
            if (this.hadSyncError) {
                this.hadSyncError = false;
                this.publishSyncState({ status: 'ready', reason: 'providerRecovered' });
            }
        } catch (error: unknown) {
            // A standalone editor keeps its local state and reports the failure so the UI can show a badge.
            // A collaborative editor does the same, and one thing more: a thread that could not be written
            // must not leave its anchor in the shared document. The store is not touched here. The provider
            // has already rebuilt its view of the thread from the shared data before it rejected.
            if (this.isCollaborative() && current && current.type === 'threadCreated' && this.compensationRunner) {
                this.compensating = true;
                try {
                    this.compensationRunner(current.threadId);
                } finally {
                    this.compensating = false;
                }
            }
            this.hadSyncError = true;
            this.publishSyncState({
                status: 'error',
                reason: 'providerError',
                threadId: delta.actions.length > 0 ? delta.actions[0].threadId : undefined,
                error: error instanceof Error ? error.message : String(error)
            });
        }
    }

    /**
     * Persists the whole thread; the fallback for providers without message-level calls.
     *
     * @param {string} threadId Id of the thread whose full record is written.
     * @returns {Promise<void>} A promise that resolves once the thread was written, or immediately when it is unknown or there is no provider.
     */
    private async persistWholeThread(threadId: string): Promise<void> {
        const next: StoredThread | undefined = this.store.getThread(threadId);
        if (next && this.provider) {
            await this.provider.updateThread(this.withSavedAnchor(next.thread), next.thread.version - 1);
        }
    }

    private async dispatchAction(action: CommentMutation): Promise<void> {
        if (!this.provider) {
            return;
        }
        switch (action.type) {
        case 'threadCreated': {
            const thread: CommentThread | undefined = (action.data as { thread?: CommentThread } | undefined)?.thread;
            if (thread) {
                await this.provider.createThread(thread);
            }
            return;
        }
        case 'commentCreated': {
            const message: CommentMessage | undefined = (action.data as { message?: CommentMessage } | undefined)?.message;
            if (message && this.provider.createComment) {
                await this.provider.createComment(action.threadId, message);
                return;
            }
            await this.persistWholeThread(action.threadId);
            return;
        }
        case 'commentUpdated': {
            const messageId: unknown = action.data ? action.data['messageId'] : undefined;
            const message: CommentMessage | undefined = typeof messageId === 'string'
                ? this.store.getThread(action.threadId)?.thread.messages.find((m: CommentMessage): boolean => m.id === messageId)
                : undefined;
            if (message && this.provider.updateComment) {
                await this.provider.updateComment(action.threadId, message.id, message);
                return;
            }
            await this.persistWholeThread(action.threadId);
            return;
        }
        case 'commentDeleted': {
            const messageId: unknown = action.data ? action.data['messageId'] : undefined;
            if (typeof messageId === 'string' && this.provider.deleteComment) {
                await this.provider.deleteComment(action.threadId, messageId);
                return;
            }
            await this.persistWholeThread(action.threadId);
            return;
        }
        case 'threadResolved':
        case 'threadReopened': {
            const next: StoredThread | undefined = this.store.getThread(action.threadId);
            if (next) {
                await this.provider.updateThread(this.withSavedAnchor(next.thread));
            }
            return;
        }
        case 'threadDeleted': {
            await this.provider.deleteThread(action.threadId);
            return;
        }
        case 'threadPurged': {
            await this.provider.purgeThread(action.threadId);
            return;
        }
        case 'threadRestored': {
            const next: StoredThread | undefined = this.store.getThread(action.threadId);
            if (next) {
                await this.provider.updateThread(this.withSavedAnchor(next.thread));
            }
            return;
        }
        default:
            return;
        }
    }

    /**
     * Publishes `commentSyncStateChanged`.
     *
     * @param {object} payload New sync state reported to the panel.
     * @param {string} payload.status One of `idle`, `loading`, `ready`, or `error`.
     * @param {string} payload.reason What caused the change. Defaults to `load`.
     * @param {string} payload.threadId Thread the sync stalled on. Optional.
     * @param {string} payload.error Failure message when the status is `error`. Optional.
     * @returns {void} Nothing; the state event is published on the event bus as a side effect.
     */
    public publishSyncState(
        payload: { status: CommentSyncStatus; reason?: CommentSyncReason; threadId?: string; error?: string }
    ): void {
        const full: CommentSyncStatePayload = {
            status: payload.status,
            previousState: this.syncState,
            currentState: payload.status,
            reason: payload.reason ?? 'load',
            ...(payload.threadId !== undefined ? { threadId: payload.threadId } : {}),
            ...(payload.error !== undefined ? { error: payload.error } : {})
        };
        this.syncState = payload.status;
        if (this.eventBus) {
            this.eventBus.publish({ type: COMMENT_SYNC_STATE_CHANGED, payload: full });
        }
    }

    /**
     * An undo that brings a deleted thread's highlight back restores it from the tombstone.
     *
     * @param {CommentCommitDelta} delta Commit delta checked when it is an undo or redo.
     * @returns {void} Nothing; restored threads are re-created at the provider as a side effect.
     */
    private restoreTombstones(delta: CommentCommitDelta): void {
        if (!delta.isHistory) {
            return;
        }
        delta.snapshot.anchors.forEach((_anchor: ThreadAnchor, id: string): void => {
            if (!this.store.getThread(id) && this.store.getTombstone(id)) {
                this.store.applyActions([{ type: 'threadRestored', threadId: id }]);
                const restored: StoredThread | undefined = this.store.getThread(id);
                if (restored && this.provider) {
                    void this.provider.createThread(this.withSavedAnchor(restored.thread));
                }
            }
        });
    }

    /**
     * Installs the function that removes the anchor of a thread the provider could not create (set by `onReady`).
     *
     * @param {Function} runner Function that removes the anchor of a thread from the document.
     * @returns {void} Nothing; the new runner replaces the previous one.
     */
    public setCompensationRunner(runner: (threadId: string) => void): void {
        this.compensationRunner = runner;
    }

    /**
     * Installs the function that applies a destructive orphan policy (set by `onReady`).
     *
     * @param {Function} runner Function that resolves or deletes an orphaned thread.
     * @returns {void} Nothing; the new runner replaces the previous one.
     */
    public setPolicyRunner(runner: (threadId: string, policy: 'resolve' | 'delete') => void): void {
        this.policyRunner = runner;
    }

    /**
     * `orphanPolicy` `resolve` and `delete` run only for local, non-history
     * commits; remote origin never runs them, and `undone` threads and
     * explicit removals are exempt. They also wait while the collaborative provider
     * says a Version History restore is running.
     *
     * @param {CommentCommitDelta} delta Commit delta whose orphaned threads are evaluated.
     * @returns {void} Nothing; the policy runner is invoked as a side effect.
     */
    private runOrphanPolicy(delta: CommentCommitDelta): void {
        if (this.orphanPolicy === 'keep' || !this.policyRunner || delta.origin !== 'local' || delta.isHistory || this.compensating) {
            return;
        }
        // A Version History restore replaces the document on purpose. The threads it leaves without an anchor
        // must not be resolved or deleted for that reason.
        if (isCollaborativeProvider(this.provider) && this.provider.suspendsOrphanPolicy()) {
            return;
        }
        const explicit: Set<string> = new Set<string>(
            delta.actions.filter((a: CommentMutation): boolean => a.type === 'threadDeleted')
                .map((a: CommentMutation): string => a.threadId)
        );
        delta.orphaned.forEach((id: string): void => {
            const entry: StoredThread | undefined = this.store.getThread(id);
            if (!entry || explicit.has(id) || entry.anchor?.state !== 'orphaned') {
                return;
            }
            if (this.orphanPolicy === 'resolve' && entry.thread.status === 'resolved') {
                return;
            }
            this.policyRunner!(id, this.orphanPolicy as 'resolve' | 'delete');
        });
    }

    /**
     * Names the operations a commit carried. A commit with no action of its own
     * (typing inside a thread, an anchor lost or regained) is a `threadUpdated`.
     *
     * @param {CommentCommitDelta} delta Commit delta to describe.
     * @returns {CommentChange[]} The operations, never empty.
     */
    private describeChanges(delta: CommentCommitDelta): CommentChange[] {
        const names: Record<string, CommentAction> = {
            threadCreated: 'threadCreated',
            threadDeleted: 'threadDeleted',
            threadRestored: 'threadRestored',
            threadResolved: 'threadResolved',
            threadReopened: 'threadReopened',
            threadsLoaded: 'threadsLoaded',
            commentCreated: 'replyCreated',
            commentUpdated: 'replyUpdated',
            commentDeleted: 'replyDeleted'
        };
        const changes: CommentChange[] = [];
        delta.actions.forEach((a: CommentMutation): void => {
            if (Object.prototype.hasOwnProperty.call(names, a.type)) {
                const message: { id?: unknown } | undefined = a.data ? a.data['message'] as { id?: unknown } | undefined : undefined;
                const messageId: unknown = a.data ? (a.data['messageId'] ?? (message ? message.id : undefined)) : undefined;
                changes.push({
                    action: names[`${a.type}`],
                    threadId: a.threadId,
                    ...(typeof messageId === 'string' ? { messageId } : {})
                });
            }
        });
        if (changes.length === 0) {
            const touched: string[] = delta.anchorsChanged
                .concat(delta.orphaned, delta.reattached, delta.undone, delta.restored, delta.dangling);
            changes.push({ action: 'threadUpdated', threadId: touched.length > 0 ? touched[0] : '' });
        }
        return changes;
    }

    /**
     * Publishes the batched `commentThreadsChanged` event.
     *
     * @param {CommentChange[]} changes Operations that caused the event; the first one names the event's `action`.
     * @returns {void} Nothing; the change event is published on the event bus as a side effect.
     */
    private publishChanged(changes: CommentChange[]): void {
        if (!this.eventBus) {
            return;
        }
        // The snapshot is read by the panel from `editor.storage.comments`
        // — we publish only the change signal so the panel re-reads.
        const first: CommentChange = changes[0];
        const payload: CommentThreadsChangedPayload = {
            threads: this.store.getThreads(),
            activeThreadId: this.store.getSnapshot().activeThreadId,
            action: first.action,
            ...(first.threadId.length > 0 ? { threadId: first.threadId } : {}),
            ...(first.messageId !== undefined ? { messageId: first.messageId } : {}),
            changes
        };
        this.eventBus.publish({
            type: COMMENT_THREADS_CHANGED,
            payload
        });
    }

    /**
     * Mirrors the plugin's `activeThreadId` into the store. Called by
     * the lifecycle wiring after every commit.
     *
     * @param {string} id Id of the active thread; `null` clears the selection.
     * @returns {void} Nothing; the store and the event bus are updated as a side effect.
     */
    public setActiveThread(id: string | null): void {
        const before: string | null = this.store.getSnapshot().activeThreadId;
        this.store.setActiveThread(id);
        if (before !== id) {
            // A highlight click is a meta-only commit with an empty delta,
            // so applyCommit returns early. Signal the panel here.
            this.publishChanged([{ action: 'threadSelected', threadId: id ?? '' }]);
        }
    }

    /**
     * Hydrates the store from the provider. Runs once when the editor is
     * ready.
     *
     * @param {string} documentId Document whose threads are loaded from the provider.
     * @returns {CommentThread[]} Threads loaded for the document; empty when the sync has no provider.
     */
    public async hydrate(documentId: string): Promise<readonly CommentThread[]> {
        if (!this.provider) {
            this.loaded = true;
            return [];
        }
        this.publishSyncState({ status: 'loading' });
        const threads: readonly CommentThread[] = await this.provider.loadThreads(documentId);
        this.store.hydrate(threads, new Map());
        threads.forEach((thread: CommentThread): void => {
            const saved: unknown = thread.data ? (thread.data['anchor'] as { segments?: unknown } | undefined)?.segments : undefined;
            if (Array.isArray(saved)) {
                this.persistedAnchors.set(thread.id, JSON.stringify(saved));
                this.savedAnchors.set(thread.id, { quote: thread.quote, segments: saved });
            }
        });
        this.loaded = true;
        if (this.onApplied) {
            this.onApplied(this.store.getSnapshot());
        }
        this.publishSyncState({ status: 'ready' });
        return threads;
    }

    /** Marks the load as finished after a failure, so unknown anchors stop being `pending`. */
    /**
     * Connects the provider and subscribes to changes made elsewhere. A change
     * is handed to `onRemote`, which applies it through a meta-only transaction with
     * origin `remote`. Returns the function that unsubscribes and disconnects.
     *
     * @param {object} context Connect context propagated to the provider.
     * @param {string} context.documentId Document the provider is opened for.
     * @param {object} context.user Signed-in user. Optional.
     * @param {string} context.user.id Id of the signed-in user. Optional.
     * @param {string} context.user.name Display name of the signed-in user. Optional.
     * @param {Function} onRemote Handler invoked with every change reported by the provider.
     * @returns {Function} Function that unsubscribes the handler and disconnects the provider.
     */
    public async connect(
        context: { documentId: string; user?: { id: string; name: string } },
        onRemote: (change: ProviderChange | undefined) => void
    ): Promise<() => void> {
        const provider: CommentProvider | undefined = this.provider;
        if (!provider) {
            return (): void => undefined;
        }
        if (provider.connect) {
            await provider.connect(context);
        }
        const unsubscribe: () => void = provider.subscribe((change?: ProviderChange): void => onRemote(change));
        return (): void => {
            unsubscribe();
            if (provider.disconnect) {
                void provider.disconnect();
            }
        };
    }

    /**
     * Applies a change that came from the provider. The store takes the new data and
     * the panel is told once. Nothing is written back, so a remote change cannot echo.
     *
     * @param {object} change Provider change: an upsert carrying the thread, or a delete carrying the id.
     * @param {string} change.type Kind of provider notification.
     * @param {CommentThread} change.thread Thread payload of a `threadUpserted` notification.
     * @param {string} change.threadId Thread id of a `threadDeleted` notification.
     * @returns {void} Nothing; the store and the event bus are updated as a side effect.
     */
    public applyRemoteChange(change: ProviderChange): void {
        const known: boolean = change.type === 'threadUpserted' && !!this.store.getThread(change.thread.id);
        // Only a collaborative editor adopts the plugin's anchor at once. A standalone provider keeps the old timing.
        this.store.applyRemote(change, this.isCollaborative() ? this.lastAnchors : undefined);
        if (change.type === 'threadDeleted') {
            this.publishChanged([{ action: 'threadDeleted', threadId: change.threadId }]);
        } else {
            const gone: boolean = !!change.thread.deletedAt;
            this.publishChanged([{
                action: gone ? 'threadDeleted' : (known ? 'threadUpdated' : 'threadCreated'),
                threadId: change.thread.id
            }]);
        }
    }

    public markLoadFailed(error: unknown): void {
        this.loaded = true;
        this.publishSyncState({ status: 'error', reason: 'loadFailed', error: error instanceof Error ? error.message : String(error) });
    }
}

/**
 * Narrow the public EventBus type for the sync. We accept the editor's
 * `eventBus` directly; the cross-package types are kept abstract to
 * avoid pulling in the editor from the services folder.
 */
type EditorEventBus = {
    publish(event: { type: string; payload?: unknown; cancel?: boolean }): void;
};
