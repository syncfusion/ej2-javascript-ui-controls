/**
 * Registration of the collaboration comments provider.
 *
 * Collaboration creates the provider when `comments: true` and installs it in Comments through the hidden
 * `editor.storage.comments.setCollaborativeProvider`, the same pattern Version History uses for its
 * document provider. Comments and this extension never import each other at runtime.
 *
 * @hidden
 */
import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import type { CollaborationOptions } from '../models/collaboration';
import { CollaborationCommentProvider } from './collaboration-comment-provider';
import { getYUndoState } from '../y-prosemirror/yjs-guard';

/** What Collaboration keeps per editor, so it can unbind the provider later. */
interface Registration {
    readonly provider: CollaborationCommentProvider;
    /** y-sync keys of the providers registered on the same document, with how many use each key. */
    readonly keys: Map<unknown, number>;
    readonly key: unknown;
    /** Stops the undo manager from tracking this provider's writes. */
    readonly detachUndo: () => void;
}

/** The hidden member of `editor.storage.comments` that installs a provider. */
interface CommentsSeam {
    setCollaborativeProvider?: (provider: CollaborationCommentProvider) => boolean;
}

const registrations: WeakMap<object, Registration> = new WeakMap<object, Registration>();

/** Providers registered on one `Y.Doc`, counted per y-sync plugin key. */
const keysByDoc: WeakMap<object, Map<unknown, number>> = new WeakMap<object, Map<unknown, number>>();

/**
 * Writes a developer warning to the console.
 *
 * @param {string} message The text to show.
 * @returns {void} Nothing.
 */
function warn(message: string): void {
    console.warn('[headless-editor] collaborative comments: ' + message);
}

/**
 * Returns the key counts of a document, creating them on first use.
 *
 * @param {object} doc The `Y.Doc` (or a stand-in for a fragment that has none).
 * @returns {Map} The counts of providers per y-sync plugin key.
 */
function keysOf(doc: object): Map<unknown, number> {
    let keys: Map<unknown, number> | undefined = keysByDoc.get(doc);
    if (!keys) {
        keys = new Map<unknown, number>();
        keysByDoc.set(doc, keys);
    }
    return keys;
}

/**
 * Creates the provider for an editor and installs it in Comments, when `comments: true`.
 *
 * The provider is dropped, with one warning, when Comments is not registered, or when it refuses the
 * installation because an explicit `CommentsOptions.provider` (or another provider) is already there.
 *
 * @param {HeadlessEditor} editor The bound editor.
 * @param {CollaborationOptions} options The collaboration options of the editor.
 * @param {unknown} ySyncPluginKey The y-sync plugin key of the editor's binding.
 * @returns {void} Nothing.
 * @hidden
 */
export function registerCollaborationComments(editor: HeadlessEditor, options: CollaborationOptions, ySyncPluginKey: unknown): void {
    if (options.comments !== true || registrations.has(editor)) {
        return;
    }
    const seam: CommentsSeam = editor.storage['comments'] as CommentsSeam;
    if (!seam || typeof seam.setCollaborativeProvider !== 'function') {
        warn('comments: true needs the comments extension, which is not registered. Collaborative comments are off.');
        return;
    }
    type SharedDoc = { getMap(name: string): unknown; transact(run: () => void, origin?: unknown): void };
    const doc: SharedDoc | undefined = (options.fragment as unknown as { doc?: SharedDoc }).doc;
    const provider: CollaborationCommentProvider = new CollaborationCommentProvider({
        yjs: options.yjs, doc, synced: options.synced, warn
    });
    if (!seam.setCollaborativeProvider(provider)) {
        provider.unbind();
        warn('another comments provider is installed (an explicit CommentsOptions.provider always wins), '
            + 'so collaborative comments are inactive for this editor.');
        return;
    }
    const keys: Map<unknown, number> = keysOf(doc || options.fragment);
    const others: number = keys.get(ySyncPluginKey) || 0;
    if (others > 0) {
        warn('two editors on one Y.Doc share one Yjs namespace object, so their undo managers also capture each '
            + 'other editor\'s changes. Give each editor its own namespace object, for example yjs: Object.assign({}, Y).');
    }
    keys.set(ySyncPluginKey, others + 1);
    const undoState: ReturnType<typeof getYUndoState> = getYUndoState(editor.integration.getState());
    const detachUndo: () => void = provider.attachUndo(undoState ? undoState.undoManager : undefined);
    registrations.set(editor, { provider, keys, key: ySyncPluginKey, detachUndo });
}

/**
 * Unbinds the provider of an editor: it can no longer write, and its observer is removed. Safe to call
 * for an editor that has none, and safe to call twice.
 *
 * @param {HeadlessEditor} editor The editor.
 * @returns {void} Nothing.
 * @hidden
 */
export function unbindCollaborationComments(editor: HeadlessEditor): void {
    const registration: Registration | undefined = registrations.get(editor);
    if (!registration) {
        return;
    }
    registrations.delete(editor);
    registration.detachUndo();
    registration.provider.unbind();
    const count: number = registration.keys.get(registration.key) as number;
    if (count > 1) {
        registration.keys.set(registration.key, count - 1);
    } else {
        registration.keys.delete(registration.key);
    }
}

/**
 * Returns the collaboration comments provider of an editor.
 *
 * @param {HeadlessEditor} editor The editor.
 * @returns {CollaborationCommentProvider} The provider, or `undefined` when the editor has none.
 * @hidden
 */
export function getCollaborationCommentProvider(editor: HeadlessEditor): CollaborationCommentProvider | undefined {
    const registration: Registration | undefined = registrations.get(editor);
    return registration ? registration.provider : undefined;
}
