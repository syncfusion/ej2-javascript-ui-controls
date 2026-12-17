/**
 * `CollaborationCommentProvider`.
 *
 * The provider the Collaboration extension installs in Comments when `comments: true`. Thread records
 * live in the shared `Y.Map('sf-comments')` and lifecycle flags in `Y.Map('sf-comments-life')`. It
 * writes what Comments asks it to write, and it tells Comments what other peers (and the local undo)
 * changed, through the existing `ProviderChange` vocabulary. Comments stays free of Yjs: it receives this
 * object through `setCollaborativeProvider` and only knows the structural type `RegisteredCommentsProvider`.
 *
 * Write rules: every operation is built from idempotent "ensure" steps and retried once; after a final
 * failure the provider re-reads the thread from the shared data, tells Comments, and rejects. Comments
 * never restores an older copy, because Yjs is the only authority.
 *
 * @hidden
 */
import type { CommentMessage, CommentThread } from '../../comments/models/thread';
import type { ProviderChange, ProviderCapabilities, ProviderConnectContext } from '../../comments/services/comment-provider';
import type { RegisteredCommentsProvider } from '../../comments/services/collaborative-provider';
import type { YjsNamespace } from '../models/collaboration';
import { CommentMaps, DeepEvent, getCommentMaps, readSchemaVersion, SCHEMA_KEY, SUPPORTED_SCHEMA_VERSION, YTransaction } from './comment-records';
import { isThreadRecord, project, StoredThreadRecord, uniqueMessages } from './comment-projection';
import {
    ensureContent, ensureDeleted, ensureMessage, ensureMessageDeleted, ensureState, ensureThread, readRecord, WriteContext, writeError
} from './comment-writes';

/**
 * Where the provider stands. `canWrite()` is true only in `ready`.
 *
 * - `unbound`: the editor is not bound to the shared document, or was destroyed.
 * - `syncing`: waiting for the application's `synced` promise and the first load.
 * - `ready`: synced, schema supported, ids can be generated.
 * - `incompatible`: the data uses a newer layout, or the runtime cannot make safe ids.
 * - `error`: the shared maps are not usable.
 *
 * @hidden
 */
export type CollaborationCommentState = 'unbound' | 'syncing' | 'ready' | 'incompatible' | 'error';

/**
 * Inputs of the provider.
 *
 * @hidden
 */
export interface CollaborationCommentProviderArgs {
    /** The consumer's Yjs namespace. */
    readonly yjs: YjsNamespace;
    /** The `Y.Doc` that holds the fragment. */
    readonly doc: { getMap(name: string): unknown; transact(run: () => void, origin?: unknown): void } | undefined;
    /** Resolves when the application's provider has synced. Absent means already synced. */
    readonly synced?: Promise<void>;
    /** Reports a problem to the developer. Called once per problem. */
    readonly warn: (message: string) => void;
    /** Called before each write step with its name. A test throws from it to cut an operation in the middle. */
    readonly step?: (name: string) => void;
}

type SchemaEvent = { keysChanged: Set<string> };

/**
 * Tells whether the runtime can make cryptographically random ids.
 *
 * @returns {boolean} `true` when `crypto.getRandomValues` exists.
 */
function hasCrypto(): boolean {
    return typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function';
}

/**
 * The provider for collaborative comments.
 *
 * @hidden
 */
export class CollaborationCommentProvider implements RegisteredCommentsProvider {
    /** Identifier used in diagnostics. */
    public readonly id: string = 'collaboration';
    /** Tells Comments this is a collaborative provider. */
    public readonly mode: RegisteredCommentsProvider['mode'] = 'collaborative';
    /** The shared document delivers changes at once and keeps working offline. */
    public readonly capabilities: ProviderCapabilities = { realtime: true, offline: true };

    private state: CollaborationCommentState = 'syncing';
    private failure: string = '';
    private maps: CommentMaps | undefined;
    private observed: boolean = false;
    private documentId: string = 'default';
    private foreign: number = 0;
    private holds: number = 0;
    private readonly args: CollaborationCommentProviderArgs;
    private readonly listeners: Set<(change?: ProviderChange) => void> = new Set<(change?: ProviderChange) => void>();
    private readonly versions: Map<string, { signature: string; count: number }> = new Map<string, { signature: string; count: number }>();
    private readonly emitted: WeakMap<object, Set<string>> = new WeakMap<object, Set<string>>();
    /** Origin of record creation and lifecycle flags. Private to this provider, so a second editor on the same document still sees these writes. */
    private readonly trackedOrigin: object = { provider: 'sf-comments', tracked: true };
    /** Origin of message and status writes. */
    private readonly plainOrigin: object = { provider: 'sf-comments', tracked: false };
    private readonly onSchemaChange: (event: SchemaEvent) => void;
    private readonly onRecordsChange: (events: ReadonlyArray<DeepEvent>, transaction: YTransaction) => void;
    private readonly onLifeChange: (events: ReadonlyArray<DeepEvent>, transaction: YTransaction) => void;

    /**
     * @param {CollaborationCommentProviderArgs} args The Yjs namespace, the document and the callbacks.
     */
    public constructor(args: CollaborationCommentProviderArgs) {
        this.args = args;
        this.onSchemaChange = (event: SchemaEvent): void => {
            if (event.keysChanged.has(SCHEMA_KEY)) {
                this.checkSchema();
            }
        };
        this.onRecordsChange = (events: ReadonlyArray<DeepEvent>, transaction: YTransaction): void => {
            const ids: string[] = [];
            events.forEach((event: DeepEvent): void => {
                if (event.path.length > 0) {
                    ids.push(String(event.path[0]));
                } else if (event.keysChanged) {
                    event.keysChanged.forEach((key: string): void => { ids.push(key); });
                }
            });
            this.changedByOthers(ids.filter((id: string): boolean => id !== SCHEMA_KEY), transaction);
        };
        this.onLifeChange = (events: ReadonlyArray<DeepEvent>, transaction: YTransaction): void => {
            const ids: string[] = [];
            events.forEach((event: DeepEvent): void => {
                if (event.keysChanged) {
                    event.keysChanged.forEach((key: string): void => { ids.push(key.slice(key.indexOf(':') + 1)); });
                }
            });
            this.changedByOthers(ids, transaction);
        };
    }

    /**
     * The current state.
     *
     * @returns {CollaborationCommentState} The state.
     *
     * @hidden
     */
    public getState(): CollaborationCommentState {
        return this.state;
    }

    /**
     * Tells whether comment data may be written now.
     *
     * @returns {boolean} `true` only in `ready`.
     *
     * @hidden
     */
    public canWrite(): boolean {
        return this.state === 'ready';
    }

    /**
     * Tells whether the orphan policy must wait, which it does while a Version History restore is running.
     *
     * @returns {boolean} `true` while at least one hold is active.
     *
     * @hidden
     */
    public suspendsOrphanPolicy(): boolean {
        return this.holds > 0;
    }

    /**
     * Pauses the orphan policy until the returned function is called.
     *
     * @returns {Function} Releases the hold. Calling it twice has no further effect.
     *
     * @hidden
     */
    public holdOrphanPolicy(): () => void {
        this.holds++;
        let released: boolean = false;
        return (): void => {
            if (!released) {
                released = true;
                this.holds--;
            }
        };
    }

    /**
     * Lists the threads whose anchors a restored document may keep: every thread that has a record and is not deleted.
     *
     * @returns {ReadonlySet<string>} The ids, or `undefined` when the shared data is not available.
     *
     * @hidden
     */
    public validAnchorIds(): ReadonlySet<string> | undefined {
        const maps: CommentMaps | undefined = this.state === 'ready' ? this.maps : undefined;
        if (!maps) {
            return undefined;
        }
        const ids: Set<string> = new Set<string>();
        Array.from(maps.records.keys()).forEach((key: string): void => {
            if (key !== SCHEMA_KEY && !maps.life.has('del:' + key)) {
                ids.add(key);
            }
        });
        return ids;
    }

    /**
     * Puts the lifecycle flags under the editor's undo manager, so undoing a thread creation or deletion also
     * reverses its flags. Only this provider's tracked writes are captured.
     *
     * @param {object} manager The Yjs `UndoManager` of the editor.
     * @returns {Function} Stops tracking this provider's writes.
     *
     * @hidden
     */
    public attachUndo(manager: unknown): () => void {
        const maps: CommentMaps | undefined = this.state === 'unbound' ? undefined : this.access();
        const undo: { addToScope(types: unknown[]): void; trackedOrigins: Set<unknown> } | undefined =
            manager as { addToScope(types: unknown[]): void; trackedOrigins: Set<unknown> } | undefined;
        if (!maps || !undo || typeof undo.addToScope !== 'function' || !undo.trackedOrigins) {
            return (): void => { return; };
        }
        undo.addToScope([maps.life]);
        undo.trackedOrigins.add(this.trackedOrigin);
        return (): void => { undo.trackedOrigins.delete(this.trackedOrigin); };
    }

    /**
     * Starts observing the shared maps. Writes nothing.
     *
     * @param {ProviderConnectContext} context The document id and user Comments was configured with.
     * @returns {Promise<void>} Resolves when the observers are attached.
     *
     * @hidden
     */
    public connect(context?: ProviderConnectContext): Promise<void> {
        if (context && context.documentId) {
            this.documentId = context.documentId;
        }
        const maps: CommentMaps | undefined = this.state === 'unbound' ? undefined : this.access();
        if (maps && !this.observed) {
            maps.records.observe(this.onSchemaChange);
            maps.records.observeDeep(this.onRecordsChange);
            maps.life.observeDeep(this.onLifeChange);
            this.observed = true;
        }
        return Promise.resolve();
    }

    /**
     * Stops observing. Safe to call twice.
     *
     * @returns {Promise<void>} Resolves when the observers are removed.
     *
     * @hidden
     */
    public disconnect(): Promise<void> {
        this.detach();
        return Promise.resolve();
    }

    /**
     * Waits for `synced`, checks the structure, and returns every thread that exists for this peer.
     *
     * @returns {Promise<CommentThread[]>} The projected threads. It rejects when the shared data cannot be used.
     *
     * @hidden
     */
    public loadThreads(): Promise<readonly CommentThread[]> {
        const waited: Promise<void> = this.args.synced
            ? this.args.synced.catch((error: unknown): void => {
                this.fail('error', 'the "synced" promise rejected: ' + (error instanceof Error ? error.message : String(error)));
            })
            : Promise.resolve();
        return waited.then((): readonly CommentThread[] => {
            if (this.state === 'unbound') {
                return [];
            }
            if (this.state === 'syncing') {
                this.checkSchema();
                if (this.state === 'syncing') {
                    this.state = 'ready';
                }
            }
            if (this.state === 'incompatible' || this.state === 'error') {
                throw new Error(this.failure);
            }
            const records: CommentMaps['records'] = (this.maps as CommentMaps).records;
            const threads: CommentThread[] = [];
            Array.from(records.keys()).filter((key: string): boolean => key !== SCHEMA_KEY).forEach((id: string): void => {
                const change: ProviderChange | undefined = this.projectThread(id);
                if (change && change.type === 'threadUpserted') {
                    threads.push(change.thread);
                }
            });
            return threads;
        });
    }

    /**
     * Registers a listener for changes made by other peers or by the local undo.
     *
     * @param {Function} listener Called with each projected change.
     * @returns {Function} Removes the listener.
     *
     * @hidden
     */
    public subscribe(listener: (change?: ProviderChange) => void): () => void {
        this.listeners.add(listener);
        return (): void => { this.listeners.delete(listener); };
    }

    /**
     * Writes a new thread: the schema marker, the record with its root message, and the `live:` flag.
     *
     * @param {CommentThread} thread The thread to create.
     * @returns {Promise<CommentThread>} The same thread once it is written.
     *
     * @hidden
     */
    public createThread(thread: CommentThread): Promise<CommentThread> {
        return this.write(thread && thread.id, (context: WriteContext): void => {
            ensureThread(context, thread, this.trackedOrigin);
        }).then((): CommentThread => thread);
    }

    /**
     * Appends a reply to a thread.
     *
     * @param {string} threadId The thread id.
     * @param {CommentMessage} comment The reply.
     * @returns {Promise<CommentMessage>} The reply once it is written.
     *
     * @hidden
     */
    public createComment(threadId: string, comment: CommentMessage): Promise<CommentMessage> {
        return this.write(threadId, (context: WriteContext): void => {
            ensureMessage(context, threadId, comment, this.plainOrigin);
        }).then((): CommentMessage => comment);
    }

    /**
     * Replaces the content of a message.
     *
     * @param {string} threadId The thread id.
     * @param {string} commentId The message id.
     * @param {Partial<CommentMessage>} patch The message with its new content.
     * @returns {Promise<CommentMessage>} The message once it is written.
     *
     * @hidden
     */
    public updateComment(threadId: string, commentId: string, patch: Partial<CommentMessage>): Promise<CommentMessage> {
        const message: CommentMessage = patch as CommentMessage;
        return this.write(threadId, (context: WriteContext): void => {
            ensureContent(context, threadId, message, this.plainOrigin);
        }).then((): CommentMessage => message);
    }

    /**
     * Marks a message as deleted.
     *
     * @param {string} threadId The thread id.
     * @param {string} commentId The message id.
     * @returns {Promise<void>} Resolves when the message is marked.
     *
     * @hidden
     */
    public deleteComment(threadId: string, commentId: string): Promise<void> {
        return this.write(threadId, (context: WriteContext): void => {
            ensureMessageDeleted(context, threadId, commentId, new Date().toISOString(), this.plainOrigin);
        });
    }

    /**
     * Resolve and reopen: replaces the status of the thread. Messages and data in the argument are ignored.
     * `baseVersion` is ignored too: the merge is done by Yjs, not by a version check.
     *
     * @param {CommentThread} thread The thread with its new status.
     * @param {number} _baseVersion Ignored, as described above.
     * @returns {Promise<CommentThread>} The same thread once the status is written.
     *
     * @hidden
     */
    public updateThread(thread: CommentThread, _baseVersion?: number): Promise<CommentThread> {
        return this.write(thread.id, (context: WriteContext): void => {
            ensureState(context, thread, this.plainOrigin);
        }).then((): CommentThread => thread);
    }

    /**
     * Deletes a thread by setting its `del:` flag. The record and its replies stay.
     *
     * @param {string} threadId The thread id.
     * @returns {Promise<void>} Resolves when the flag is set.
     *
     * @hidden
     */
    public deleteThread(threadId: string): Promise<void> {
        return this.write(threadId, (context: WriteContext): void => {
            ensureDeleted(context, threadId, this.trackedOrigin);
        });
    }

    /**
     * Purging is not supported in collaborative mode: records and flags are never removed.
     *
     * @returns {Promise<void>} Never resolves; it rejects.
     *
     * @hidden
     */
    public purgeThread(): Promise<void> {
        return Promise.reject(writeError('purgeThread is not supported in collaborative mode.'));
    }

    /**
     * Cuts the provider off from the document: it can no longer write, and its observers are removed.
     *
     * @returns {void} Nothing.
     *
     * @hidden
     */
    public unbind(): void {
        this.state = 'unbound';
        this.detach();
        this.listeners.clear();
    }

    /**
     * Runs one write operation with a single retry. The steps are idempotent, so repeating the whole
     * operation after a partial run repairs what is missing. After a final failure the thread is read
     * again from the shared data and Comments is told, before the call rejects.
     *
     * @param {string} threadId The thread the write is about.
     * @param {Function} operation Phase 1 and phase 2 of the write.
     * @returns {Promise<void>} Resolves after a successful write.
     */
    private write(threadId: string, operation: (context: WriteContext) => void): Promise<void> {
        let context: WriteContext;
        try {
            if (!this.canWrite()) {
                throw writeError('the provider cannot write now (' + this.state + ').');
            }
            context = this.writeContext();
        } catch (error: unknown) {
            this.reproject(threadId);
            return Promise.reject(error);
        }
        const before: number = this.foreign;
        try {
            try {
                operation(context);
            } catch (first: unknown) {
                operation(context);
            }
        } catch (error: unknown) {
            this.reproject(threadId);
            return Promise.reject(error);
        }
        // Another editor's update reached this store while the write ran, and our own write is not echoed
        // back. Read the thread again, so the store holds both.
        if (this.foreign !== before) {
            this.reproject(threadId);
        }
        return Promise.resolve();
    }

    /**
     * The write context for the shared maps.
     *
     * @returns {WriteContext} The context.
     */
    private writeContext(): WriteContext {
        const doc: WriteContext['doc'] = this.args.doc as WriteContext['doc'];
        return {
            yjs: this.args.yjs as unknown as WriteContext['yjs'],
            doc,
            maps: this.maps as CommentMaps,
            step: this.args.step || ((): void => undefined)
        };
    }

    /**
     * Tells Comments what the shared data says about a thread now.
     *
     * @param {string} threadId The thread id.
     * @returns {void} Nothing.
     */
    private reproject(threadId: string): void {
        const change: ProviderChange | undefined = this.maps && threadId ? this.projectThread(threadId) : undefined;
        if (change) {
            this.listeners.forEach((listener: (change?: ProviderChange) => void): void => { listener(change); });
        }
    }

    /**
     * Handles a change reported by a Yjs observer. Writes of this provider are skipped (Comments already
     * applied them); everything else, including the local undo, is projected once per thread per transaction.
     *
     * @param {string[]} ids Ids of the threads that changed.
     * @param {YTransaction} transaction The Yjs transaction.
     * @returns {void} Nothing.
     */
    private changedByOthers(ids: string[], transaction: YTransaction): void {
        if (transaction.origin === this.trackedOrigin || transaction.origin === this.plainOrigin || this.state === 'unbound') {
            return;
        }
        let done: Set<string> | undefined = this.emitted.get(transaction as unknown as object);
        if (!done) {
            done = new Set<string>();
            this.emitted.set(transaction as unknown as object, done);
        }
        const seen: Set<string> = done;
        ids.filter((id: string): boolean => !seen.has(id)).forEach((id: string): void => {
            seen.add(id);
            this.foreign++;
            this.reproject(id);
        });
    }

    /**
     * Builds the change for a thread from the shared data. A malformed record is skipped with one warning.
     *
     * @param {string} threadId The thread id.
     * @returns {ProviderChange} The change, or `undefined` for a malformed record.
     */
    private projectThread(threadId: string): ProviderChange | undefined {
        const maps: CommentMaps = this.maps as CommentMaps;
        const raw: unknown = readRecord(maps.records, threadId);
        if (raw !== undefined && !isThreadRecord(raw)) {
            this.args.warn('[headless-editor] collaborative comments: the record of thread "' + threadId + '" is malformed and is skipped.');
            return undefined;
        }
        const record: StoredThreadRecord | undefined = raw as StoredThreadRecord | undefined;
        const flags: { live: boolean; deleted: boolean } = { live: maps.life.has('live:' + threadId), deleted: maps.life.has('del:' + threadId) };
        const signature: string = JSON.stringify([record ? uniqueMessages(record.messages) : null, record ? record.state : null, flags]);
        const known: { signature: string; count: number } | undefined = this.versions.get(threadId);
        const count: number = !known ? 1 : (known.signature === signature ? known.count : known.count + 1);
        this.versions.set(threadId, { signature, count });
        return project(threadId, record, flags, this.documentId, count);
    }

    /**
     * Opens the shared maps, once. A failure moves the provider to `error`.
     *
     * @returns {CommentMaps} The maps, or `undefined` after a failure.
     */
    private access(): CommentMaps | undefined {
        if (this.maps) {
            return this.maps;
        }
        try {
            this.maps = getCommentMaps(this.args.yjs, this.args.doc);
        } catch (error: unknown) {
            this.fail('error', (error as Error).message);
        }
        return this.maps;
    }

    /**
     * Checks the runtime and the schema version, and moves to `incompatible` or `error` when they do not fit.
     *
     * @returns {void} Nothing.
     */
    private checkSchema(): void {
        if (this.state === 'error') {
            return;
        }
        if (!hasCrypto()) {
            this.fail('incompatible', 'this runtime has no crypto.getRandomValues, which collaborative comment ids need.');
            return;
        }
        const maps: CommentMaps | undefined = this.access();
        if (!maps) {
            return;
        }
        try {
            const version: number = readSchemaVersion(maps.records);
            if (version > SUPPORTED_SCHEMA_VERSION) {
                this.fail('incompatible', 'the shared comment data uses layout version ' + version
                    + ', this build supports version ' + SUPPORTED_SCHEMA_VERSION + '. Comments are off for this editor.');
            }
        } catch (error: unknown) {
            this.fail('error', (error as Error).message);
        }
    }

    /**
     * Leaves the working states for `incompatible` or `error`, once, and reports the reason.
     *
     * @param {string} state The state to enter.
     * @param {string} message The reason.
     * @returns {void} Nothing.
     */
    private fail(state: 'incompatible' | 'error', message: string): void {
        if (this.state === 'incompatible' || this.state === 'error') {
            return;
        }
        this.state = state;
        this.failure = message;
        this.args.warn(message);
    }

    /**
     * Removes the observers. Safe to call twice.
     *
     * @returns {void} Nothing.
     */
    private detach(): void {
        if (this.observed && this.maps) {
            this.maps.records.unobserve(this.onSchemaChange);
            this.maps.records.unobserveDeep(this.onRecordsChange);
            this.maps.life.unobserveDeep(this.onLifeChange);
        }
        this.observed = false;
    }
}
