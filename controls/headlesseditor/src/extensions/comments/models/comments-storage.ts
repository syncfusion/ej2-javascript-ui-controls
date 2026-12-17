/**
 * Comments extension storage.
 *
 * `editor.storage.comments` is the public, read-oriented surface: the query
 * methods declared on `CommentsStorage`. The implementation objects (the
 * `CommentStore`, the `CommentSync`, the options, the commit listener and the
 * load status) live in a `CommentsRuntime` that only the extension can reach
 * through `getCommentsRuntime`. That accessor is deliberately not exported from
 * the package barrels.
 *
 * @module extensions/comments/models/comments-storage
 */

import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import type { CommentsOptions, CommentUser } from './comments-options';
import { CommentStore, type StoredThread } from '../services/comment-store';
import { CommentSync } from '../services/comment-sync';
import { createIdGenerator } from '../services/id-generator';
import type { CommentProvider } from '../services/comment-provider';
import { isCollaborativeProvider } from '../services/collaborative-provider';
import type { RegisteredCommentsProvider } from '../services/collaborative-provider';
import { filterDocumentAnchors } from '../services/restore-filter';
import type { DocumentRoot } from '../../../core/model/editor-node';
import type { IDisposable } from '../../../core/events';

/**
 * Public shape of `editor.storage.comments`.
 *
 * Only the query methods below are supported. The store, the synchronizer and
 * the other implementation objects are not reachable from here.
 *
 * @public
 */
export interface CommentsStorage {
    /**
     * Returns every visible thread (resolved and open), newest first, with its
     * messages, status and anchor.
     *
     * @returns {readonly StoredThread[]} Visible threads ordered newest first.
     */
    getThreads(): readonly StoredThread[];

    /**
     * Returns the id of the selected thread, or `null` when no thread is selected.
     *
     * @returns {string | null} Id of the active thread, or `null` when no thread is active.
     */
    getActiveThreadId(): string | null;

    /**
     * Returns the user the extension was configured with, so a UI can tell
     * which messages belong to the current user.
     *
     * @returns {CommentUser | undefined} The configured user, or `undefined` when none was configured.
     */
    getCurrentUser(): CommentUser | undefined;

    /**
     * Installs the provider that the Collaboration extension keeps in the shared document. Works
     * before and after the extension is ready.
     *
     * @param {RegisteredCommentsProvider} provider The collaborative provider.
     * @returns {boolean} `false`, and nothing is installed, when `options.provider` is set or a provider is already installed.
     * @hidden
     */
    setCollaborativeProvider(provider: RegisteredCommentsProvider): boolean;

    /**
     * Returns a copy of a document without the comment anchors (marks and block attribute entries)
     * of threads outside `validThreadIds`. Pure: the input is never changed.
     *
     * @param {DocumentRoot} document The document to filter, for example a Version History snapshot.
     * @param {ReadonlySet<string>} validThreadIds Ids of the threads whose anchors stay.
     * @returns {DocumentRoot} The filtered document.
     * @hidden
     */
    filterDocumentAnchors(document: DocumentRoot, validThreadIds: ReadonlySet<string>): DocumentRoot;
}

/**
 * Implementation state of the comments extension. Owned by the extension
 * lifecycle (`onReady` / `onDestroy`) and never exposed on
 * `editor.storage.comments`.
 *
 * @hidden
 */
export interface CommentsRuntime {
    /** Options snapshot taken at extension registration. */
    readonly options: CommentsOptions;
    /** The PM-free thread store. */
    readonly store: CommentStore;
    /** Bridge that applies commit deltas to the store and the provider. */
    readonly sync: CommentSync;
    /**
     * Disposable that detaches the commit listener. Set in `onReady`, cleared
     * in `onDestroy`.
     */
    listener: IDisposable | null;
    /** Unsubscribes from the provider and disconnects it; set once the connection is open. */
    disconnect: (() => void) | null;
    /** Load status, set by `onReady`. */
    status: 'idle' | 'loading' | 'ready' | 'error';
    /** Whether the provider hydration finished. Set once by `onReady`. */
    ready: boolean;
    /** The collaborative provider, once installed. */
    collaborative: RegisteredCommentsProvider | null;
    /** Starts the provider connection and the load. Set by `onReady`, so a provider installed later can attach. */
    startProvider: (() => void) | null;
}

const runtimes: WeakMap<CommentsStorage, CommentsRuntime> = new WeakMap<CommentsStorage, CommentsRuntime>();

/**
 * Returns the implementation state behind a comments storage object.
 *
 * Internal to the extension: it is not re-exported from the package barrels.
 *
 * @param {CommentsStorage} storage - Storage object created by `createCommentsStorage`.
 * @returns {CommentsRuntime} The runtime that backs the storage object.
 * @hidden
 */
export function getCommentsRuntime(storage: CommentsStorage): CommentsRuntime {
    const runtime: CommentsRuntime | undefined = runtimes.get(storage);
    if (!runtime) {
        throw new Error('Comments storage was not created by createCommentsStorage.');
    }
    return runtime;
}

/**
 * Builds the initial storage object for the comments extension.
 *
 * The listener is null until the extension's `onReady` attaches the commit
 * listener.
 *
 * @param {CommentsOptions} options - Resolved comments extension options.
 * @returns {CommentsStorage} The freshly created comments storage object.
 * @hidden
 */
export function createCommentsStorage(options: CommentsOptions): CommentsStorage {
    // The id generator reads the mode lazily: the collaborative provider is installed after the storage exists.
    let collaborativeNow: () => boolean = (): boolean => false;
    const store: CommentStore = createCommentStoreWithOptions(options, (): boolean => collaborativeNow());
    const sync: CommentSync = createCommentSync(store, options);
    const runtime: CommentsRuntime = {
        options,
        store,
        sync,
        listener: null,
        disconnect: null,
        status: 'idle',
        ready: false,
        collaborative: null,
        startProvider: null
    };
    collaborativeNow = (): boolean => runtime.collaborative !== null;
    const publicApi: Pick<CommentsStorage, 'getThreads' | 'getActiveThreadId' | 'getCurrentUser'> = {
        getThreads: (): readonly StoredThread[] => store.getThreads(),
        getActiveThreadId: (): string | null => store.getSnapshot().activeThreadId,
        getCurrentUser: (): CommentUser | undefined => options.user
    };
    // The hidden members are not enumerable, so the public surface is still exactly the three queries.
    Object.defineProperty(publicApi, 'setCollaborativeProvider', {
        enumerable: false,
        value: (provider: RegisteredCommentsProvider): boolean => {
            // An explicit provider is the application's choice and always wins. There is one writer.
            if (options.provider || runtime.collaborative || !isCollaborativeProvider(provider)) {
                return false;
            }
            runtime.collaborative = provider;
            runtime.sync.setProvider(provider);
            if (runtime.startProvider) {
                runtime.startProvider();
            }
            return true;
        }
    });
    Object.defineProperty(publicApi, 'filterDocumentAnchors', { enumerable: false, value: filterDocumentAnchors });
    // Frozen: the extension mutates `runtime`, never this public object.
    const storage: CommentsStorage = Object.freeze(publicApi) as CommentsStorage;
    runtimes.set(storage, runtime);
    return storage;
}

/**
 * Builds the `CommentStore` with the resolved options.
 *
 * @param {CommentsOptions} options - Resolved comments extension options.
 * @param {Function} isCollaborative - Tells whether a collaborative provider is installed. Ids then need cryptographic randomness.
 * @returns {CommentStore} Store seeded with the configured user and id generator.
 */
function createCommentStoreWithOptions(options: CommentsOptions, isCollaborative: () => boolean): CommentStore {
    return new CommentStore({
        user: options.user
            ? { id: options.user.id, name: options.user.name, avatarUrl: options.user.avatarUrl, color: options.user.color }
            : undefined,
        now: (): Date => new Date(),
        idGenerator: options.idGenerator ?? createIdGenerator({ prefix: 'comment', requireCrypto: isCollaborative })
    });
}

/**
 * Builds the `CommentSync` for a given store. The provider comes from
 * the extension options. Without one, comments live in the editor for the
 * session and nothing is persisted.
 *
 * @param {CommentStore} store - Store the synchronizer reads and writes through.
 * @param {CommentsOptions} options - Resolved comments extension options.
 * @returns {CommentSync} Synchronizer bound to the store and resolved provider.
 */
function createCommentSync(store: CommentStore, options: CommentsOptions): CommentSync {
    const provider: CommentProvider | undefined = options.provider;
    return new CommentSync({
        store,
        provider,
        user: options.user ? { id: options.user.id, name: options.user.name } : undefined,
        orphanPolicy: options.orphanPolicy
    });
}

/**
 * Typed accessor for `editor.storage.comments`.
 *
 * `EditorStorage` is a plain record typed `Readonly<Record<string, object>>`
 * (see `src/extensions/extension-storage.ts`), so the concrete shape is
 * recovered here in one place. Every public query reads through this
 * helper.
 *
 * @param {HeadlessEditor} editor - Editor whose comments storage is read.
 * @returns {CommentsStorage} The comments storage owned by the editor.
 * @hidden
 */
export function getCommentsStorage(editor: HeadlessEditor): CommentsStorage {
    return editor.storage['comments'] as CommentsStorage;
}

/**
 * Re-exported `StoredThread` type for callers that read from the store
 * through `editor.storage.comments`.
 */
export type { StoredThread };
