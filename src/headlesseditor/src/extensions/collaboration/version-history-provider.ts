/**
 * Registers a version-history document provider when that extension is present.
 *
 * Version history does not import this file. Collaboration does not import
 * version-history internals beyond the public storage slot. The shared version
 * list lives in the collaborative document (`version-index/`).
 */

import type { DocumentRoot } from '../../core/model/editor-node';
import type { HeadlessEditor } from '../../headless-editor/headless-editor';
import type { DocumentProvider } from '../version-history/providers/document-provider';
import type { VersionHistoryStorageState } from '../version-history/version-history';
import type { IDisposable } from '../../core/events';
import type { AutoSnapshotCoordination } from '../version-history/providers/document-provider';
import type { CollaborationAwareness, CollaborationOptions } from './models/collaboration';
import type { VersionMetadataIndex } from '../version-history/providers/metadata-index';
import type { VersionHistoryUser } from '../version-history/models/types';
import { getYUndoState } from './y-prosemirror/yjs-guard';
import { CollaborationVersionIndex } from './version-index/collaboration-version-index';
import { isIndexDoc } from './version-index/index-records';
import { getCollaborationCommentProvider } from './comments/register';

/**
 * Writes a developer warning about collaborative version history to the console.
 *
 * @param {string} message - The text to show.
 * @returns {void}
 * @private
 */
function warnVersionHistory(message: string): void {
    console.warn(message);
}

/**
 * Replaces the local document provider when version history is configured.
 *
 * No-op when version history is absent, so collaboration-only editors are unchanged.
 *
 * @param {HeadlessEditor} editor - Live editor.
 * @param {CollaborationOptions} options - Collaboration options.
 * @returns {void}
 * @hidden
 */
export function registerCollaborationVersionHistory(editor: HeadlessEditor, options: CollaborationOptions): void {
    if (!editor || !editor.storage) {
        return;
    }
    const api: VersionHistoryStorageState | undefined = editor.storage['versionHistory'] as VersionHistoryStorageState | undefined;
    if (!api || typeof api.setDocumentProvider !== 'function') {
        return;
    }
    api.setDocumentProvider(new CollaborationDocumentProvider(editor, options));
}

/**
 * Restore path for a collaborative document.
 *
 * Applies the snapshot through the editor document API so y-sync writes it
 * into the live fragment. Does not apply a historical Yjs state onto the
 * live document.
 *
 * @hidden
 */
class CollaborationDocumentProvider implements DocumentProvider {
    private readonly editor: HeadlessEditor;
    private readonly options: CollaborationOptions;
    public readonly coordination: CollaborationCoordination;
    public readonly metadataIndex: VersionMetadataIndex | undefined;

    /**
     * @param {HeadlessEditor} editor - Live editor.
     * @param {CollaborationOptions} options - Collaboration options.
     * @returns {void}
     */
    public constructor(editor: HeadlessEditor, options: CollaborationOptions) {
        this.editor = editor;
        this.options = options;
        this.coordination = new CollaborationCoordination(options);
        const doc: unknown = (options.fragment as unknown as { doc?: unknown }).doc;
        this.metadataIndex = isIndexDoc(doc)
            ? new CollaborationVersionIndex({ doc, synced: options.synced, warn: warnVersionHistory })
            : undefined;
    }

    /**
     * Withdraws writer eligibility, removes the Awareness listener and releases the shared list.
     *
     * @returns {void}
     */
    public dispose(): void {
        this.coordination.dispose();
        if (this.metadataIndex) {
            this.metadataIndex.dispose();
        }
    }

    /**
     * Resolves when the application's provider reports the document as synced.
     *
     * Without `options.synced` the document is treated as already synced:
     * collaboration `onReady` runs after the fragment has seeded the document,
     * including an empty fragment for a new room.
     *
     * @returns {Promise<void>} Resolves when the shared document can be captured.
     */
    public whenDocumentReady(): Promise<void> {
        return this.options.synced ? this.options.synced : Promise.resolve();
    }

    /**
     * @param {HeadlessEditor} editor - Live editor.
     * @param {DocumentRoot} document - Document to apply.
     * @returns {boolean} True when the replace was dispatched.
     */
    public restore(editor: HeadlessEditor, document: DocumentRoot): boolean {
        const undoState: ReturnType<typeof getYUndoState> = getYUndoState(editor.integration.getState());
        const manager: { stopCapturing(): void } | undefined = undoState ? undoState.undoManager : undefined;
        if (manager) {
            // Yjs merges edits made within its capture timeout into one undo item. Close the
            // current item before the restore and again after it, so the restore is its own item.
            manager.stopCapturing();
        }
        const provider: ReturnType<typeof getCollaborationCommentProvider> = getCollaborationCommentProvider(editor);
        const release: (() => void) | undefined = provider ? provider.holdOrphanPolicy() : undefined;
        try {
            return editor.setDocument(this.withoutDeletedThreads(editor, document));
        } finally {
            if (release) {
                release();
            }
            if (manager) {
                manager.stopCapturing();
            }
        }
    }

    /**
     * Removes the comment anchors of threads that no longer exist, so a restore cannot bring back anchors
     * whose thread was deleted. The snapshot is applied unchanged when the comment data is not available.
     *
     * @param {HeadlessEditor} editor - Live editor.
     * @param {DocumentRoot} document - Snapshot to apply.
     * @returns {DocumentRoot} The document to apply.
     */
    private withoutDeletedThreads(editor: HeadlessEditor, document: DocumentRoot): DocumentRoot {
        const provider: ReturnType<typeof getCollaborationCommentProvider> = getCollaborationCommentProvider(editor);
        const comments: { filterDocumentAnchors?: (doc: DocumentRoot, ids: ReadonlySet<string>) => DocumentRoot } | undefined =
            editor.storage['comments'] as { filterDocumentAnchors?: (doc: DocumentRoot, ids: ReadonlySet<string>) => DocumentRoot };
        const ids: ReadonlySet<string> | undefined = provider ? provider.validAnchorIds() : undefined;
        if (!ids || !comments || typeof comments.filterDocumentAnchors !== 'function') {
            return document;
        }
        return comments.filterDocumentAnchors(document, ids);
    }
}

/** Awareness field that carries a client's writer eligibility. Read as `state.versionHistoryWriter`. */
const WRITER_FIELD: string = 'versionHistoryWriter';

/** Members of a Yjs transaction read to find who made a change. */
interface EditTransaction {
    readonly local: boolean;
    readonly beforeState: Map<number, number>;
    readonly afterState: Map<number, number>;
}

/** Deep observation of the shared fragment (every real `Y.XmlFragment` has it). */
interface ObservableFragment {
    observeDeep(handler: (events: unknown[], transaction: EditTransaction) => void): void;
    unobserveDeep(handler: (events: unknown[], transaction: EditTransaction) => void): void;
}

/**
 * Elects the client that writes automatic snapshots.
 *
 * Every client computes the same answer from Awareness: the writer is the eligible
 * client with the lowest `clientID`. Awareness is transient and a partition can
 * elect two writers, so this reduces duplicates and is not a lock.
 *
 * @hidden
 */
class CollaborationCoordination implements AutoSnapshotCoordination {
    public readonly unavailableReason: string | undefined;
    private readonly awareness: CollaborationAwareness | undefined;
    private readonly options: CollaborationOptions;
    private readonly listeners: Array<() => void> = [];
    private readonly awarenessHandler: () => void;
    private eligible: boolean = false;
    private lastWriter: boolean = false;
    private attached: boolean = false;
    private editor: VersionHistoryUser | null | undefined;
    private readonly fragment: ObservableFragment | undefined;
    private readonly editHandler: (events: unknown[], transaction: EditTransaction) => void;

    /**
     * @param {CollaborationOptions} options - Collaboration options.
     */
    public constructor(options: CollaborationOptions) {
        this.options = options;
        const awareness: CollaborationAwareness | undefined = options.awareness;
        const usable: boolean = !!awareness && typeof awareness.clientID === 'number';
        this.awareness = usable ? awareness : undefined;
        this.unavailableReason = usable
            ? undefined
            : 'automatic snapshot election needs collaboration `awareness` with a `clientID`. Set `autoSnapshot.isWriter`, or `autoSnapshot.writer: \'off\'` to turn automatic snapshots off.';
        this.awarenessHandler = (): void => {
            const writer: boolean = this.isWriter();
            if (writer !== this.lastWriter) {
                this.lastWriter = writer;
                this.listeners.slice().forEach((listener: () => void): void => { listener(); });
            }
        };
        this.editHandler = (events: unknown[], transaction: EditTransaction): void => {
            this.onEdit(transaction);
        };
        const fragment: Partial<ObservableFragment> = options.fragment as unknown as Partial<ObservableFragment>;
        this.fragment = typeof fragment.observeDeep === 'function' && typeof fragment.unobserveDeep === 'function'
            ? fragment as ObservableFragment
            : undefined;
        if (this.fragment) {
            this.fragment.observeDeep(this.editHandler);
        }
    }

    /**
     * @returns {VersionHistoryUser | null | undefined} Collaborator who made the latest change,
     * `null` for a change made here, `undefined` when unknown.
     */
    public lastEditor(): VersionHistoryUser | null | undefined {
        return this.editor;
    }

    /**
     * Records who made a change to the shared fragment: this client for a local transaction,
     * else the collaborator whose Yjs clock advanced, looked up in Awareness. A remote change
     * that only deletes carries no client, so the previous editor is kept.
     *
     * @param {EditTransaction} transaction - Yjs transaction that changed the fragment.
     * @returns {void}
     */
    private onEdit(transaction: EditTransaction): void {
        if (transaction.local) {
            this.editor = null;
            return;
        }
        const states: Map<number, Record<string, unknown>> | undefined = this.awareness ? this.awareness.getStates() : undefined;
        let found: VersionHistoryUser | undefined;
        transaction.afterState.forEach((clock: number, clientId: number): void => {
            if (found || transaction.beforeState.get(clientId) === clock) {
                return;
            }
            const state: Record<string, unknown> | undefined = states ? states.get(clientId) : undefined;
            const user: { id?: unknown; name?: unknown } | undefined = state
                ? state.user as { id?: unknown; name?: unknown } | undefined
                : undefined;
            if (user && typeof user.id === 'string' && user.id) {
                found = typeof user.name === 'string' ? { id: user.id, name: user.name } : { id: user.id };
            }
        });
        if (found) {
            this.editor = found;
        }
    }

    /**
     * @param {boolean} eligible - True to offer this client as the writer.
     * @returns {void}
     * @hidden
     */
    public setEligible(eligible: boolean): void {
        if (!this.awareness || eligible === this.eligible) {
            return;
        }
        this.eligible = eligible;
        this.awareness.setLocalStateField(WRITER_FIELD, eligible ? { eligible: true } : null);
    }

    /**
     * @returns {boolean} True when this client has the lowest `clientID` among eligible clients.
     * @hidden
     */
    public isWriter(): boolean {
        const awareness: CollaborationAwareness | undefined = this.awareness;
        if (!awareness || !this.eligible) {
            return false;
        }
        const self: number = awareness.clientID as number;
        let lowest: number = self;
        awareness.getStates().forEach((state: Record<string, unknown>, clientId: number): void => {
            const entry: { eligible?: boolean } | null | undefined = state
                ? state.versionHistoryWriter as { eligible?: boolean } | null | undefined
                : undefined;
            if (entry && entry.eligible === true && clientId < lowest) {
                lowest = clientId;
            }
        });
        return lowest === self;
    }

    /**
     * @param {Function} listener - Called when this client gains or loses the writer role.
     * @returns {IDisposable} Removes the listener.
     * @hidden
     */
    public onWriterChange(listener: () => void): IDisposable {
        this.listeners.push(listener);
        if (this.awareness && !this.attached) {
            this.attached = true;
            this.awareness.on('change', this.awarenessHandler);
        }
        return {
            dispose: (): void => {
                const index: number = this.listeners.indexOf(listener);
                if (index >= 0) {
                    this.listeners.splice(index, 1);
                }
            }
        };
    }

    /**
     * Key for the Yjs state this client has observed. Two clients that have
     * received the same updates produce the same key.
     *
     * @returns {string | undefined} Opaque key, or `undefined` when Yjs helpers are not available.
     * @hidden
     */
    public getDedupeKey(): string | undefined {
        // Not part of the public YjsNamespace type; every real Yjs namespace has it.
        const encode: ((doc: unknown) => Uint8Array) | undefined =
            (this.options.yjs as unknown as { encodeStateVector?: (doc: unknown) => Uint8Array }).encodeStateVector;
        const yDoc: unknown = (this.options.fragment as unknown as { doc?: unknown }).doc;
        if (typeof encode !== 'function' || !yDoc) {
            return undefined;
        }
        return `sv:${hashBytes(encode(yDoc))}`;
    }

    /**
     * Withdraws eligibility and detaches from Awareness.
     *
     * @returns {void}
     * @hidden
     */
    public dispose(): void {
        this.setEligible(false);
        if (this.fragment) {
            this.fragment.unobserveDeep(this.editHandler);
        }
        if (this.awareness && this.attached) {
            this.awareness.off('change', this.awarenessHandler);
        }
        this.attached = false;
        this.listeners.length = 0;
        this.lastWriter = false;
    }
}

/**
 * FNV-1a over the bytes, run twice with different seeds to give a 64-bit hex key.
 *
 * @param {Uint8Array} bytes - Encoded state vector.
 * @returns {string} Hex string.
 * @private
 */
function hashBytes(bytes: Uint8Array): string {
    let first: number = 0x811c9dc5;
    let second: number = 0x01000193;
    for (let i: number = 0; i < bytes.length; i++) {
        first = Math.imul(first ^ bytes[i as number], 0x01000193);
        second = Math.imul(second ^ bytes[i as number], 0x85ebca6b);
    }
    return (first >>> 0).toString(16) + (second >>> 0).toString(16);
}
