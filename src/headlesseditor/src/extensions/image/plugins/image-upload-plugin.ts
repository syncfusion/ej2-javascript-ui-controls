/**
 * image-upload-plugin.ts — ProseMirror plugin for Image and Video file uploads.
 *
 * This plugin bridges the FileHandler service with the media-node lifecycle:
 * - Creates Image or Video nodes when files are received (temp preview).
 * - Correlates uploadId ↔ node position via transaction metadata
 *   (never through node attrs or persistent node IDs).
 * - Publishes generic upload state snapshots into UploadStateRegistry
 *   (progress updates never dispatch ProseMirror transactions).
 * - Replaces the media `src` with the final hosted URL on completion
 *   through the existing document transaction.
 *
 * **Why this is a plugin (not an extension contributor):**
 * The plugin needs direct access to the HeadlessEditor instance to subscribe
 * to file upload events. Extension contributors don't have editor access
 * during plugin compilation (compile happens before editor binding).
 * By creating this plugin directly in editor-builder.ts (like
 * focusBlurPlugin and selectionSyncPlugin), we get guaranteed editor access.
 *
 * @hidden
 */

import { readFileAsDataUrl, readImageDimensions } from '../../../core/utils/index';
import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import type { FileReceivedEventArgs } from '../../../core/events/public-events/file-upload-events';
import type { EditorEvent } from '../../../core/events/editor-event';
import type { IDisposable } from '../../../core/events/types';
import type { UploadState, UploadStateRegistry } from '../../../core/services/upload-state-registry';
import { PMEditorState, PMNode, PMNodeType, PMPlugin, PMPluginKey, PMTransaction } from '../../../pm/pm-guard';

/**
 * Public ProseMirror PluginKey used by NodeViews (and external helpers) to
 * resolve the runtime `uploadId` for an Image or Video node at a given position
 * without touching node attrs.
 *
 * The plugin state is intentionally minimal — just the `pendingUploads` map.
 * No persistent identity leaks into this state; everything is keyed by
 * transient `uploadId` plus the current mapped PM position.
 *
 * @hidden
 */
export interface ImageUploadPluginState {
    /** Active uploads: uploadId → { nodePos } (position is kept remapped by `apply`). */
    pendingUploads: PendingUploads;
}

export const imageUploadPluginKey: PMPluginKey<ImageUploadPluginState> =
    new PMPluginKey<ImageUploadPluginState>('imageUpload');

/**
 * Transaction metadata contract for the shared media upload plugin.
 *
 * `add` associates an uploadId with the media-node position **in the document
 * resulting from the transaction** (the position is NOT remapped again).
 * `remove` drops the association (terminal states: completed/failed/cancelled
 * or explicit cleanup).
 *
 * All association changes flow through transaction metadata so plugin state
 * stays immutable and consistently derived in `apply()`.
 *
 * @hidden
 */
export interface ImageUploadPluginMeta {
    /** Associate an uploadId with an Image or Video node position in the resulting doc. */
    add?: { uploadId: string; nodePos: number };
    /** Drop an existing uploadId association. */
    remove?: string;
}

/**
 * Map of uploadId -> { nodePos } for tracking active uploads.
 *
 * Positions are remapped through every transaction's mapping in `apply()`
 * so the stored position tracks its Image or Video node even as the document shifts.
 */
type PendingUploads = Map<string, { nodePos: number }>;

/**
 * Resolve the runtime uploadId for the Image or Video node whose open token
 * sits at `pos`. Returns `undefined` when no active upload is associated with
 * the node at that position.
 *
 * This bridges Image and Video NodeViews to the generic `UploadStateRegistry`
 * without putting `uploadId` into either schema.
 *
 * @param {PMEditorState} state Current PM editor state.
 * @param {number} pos Position of the media node's open token (i.e. `getPos()`).
 * @returns {string | undefined} The active uploadId, or undefined.
 */
export function getUploadIdAtPosition(state: PMEditorState, pos: number): string | undefined {
    const pluginState: ImageUploadPluginState | undefined = imageUploadPluginKey.getState(state);
    if (!pluginState) {
        return undefined;
    }
    let found: string | undefined;
    pluginState.pendingUploads.forEach((pending: { nodePos: number }, uploadId: string): void => {
        if (pending.nodePos === pos) {
            found = uploadId;
        }
    });
    return found;
}

/**
 * Resolve the current mapped position of the media node tracked by `uploadId`.
 * Used by the completion handler to write the final `src` back into the
 * document — even after the node has moved.
 *
 * @param {PMEditorState} state Current PM editor state.
 * @param {string} uploadId The uploadId whose media-node position is requested.
 * @returns {number | undefined} The mapped position, or undefined when the upload is unknown.
 */
export function getPositionForUploadId(state: PMEditorState, uploadId: string): number | undefined {
    const pluginState: ImageUploadPluginState | undefined = imageUploadPluginKey.getState(state);
    if (!pluginState) {
        return undefined;
    }
    const pending: { nodePos: number } | undefined = pluginState.pendingUploads.get(uploadId);
    return pending ? pending.nodePos : undefined;
}

/**
 * Drop the uploadId ↔ position association through a transaction carrying
 * plugin meta (never by mutating plugin state directly).
 *
 * @param {HeadlessEditor} editor - The editor instance.
 * @param {string} uploadId - The uploadId to disassociate.
 * @returns {void} Nothing.
 */
function removeUploadAssociation(editor: HeadlessEditor, uploadId: string): void {
    try {
        const currentState: PMEditorState = editor.integration.getState();
        const tr: PMTransaction = currentState.tr;
        tr.setMeta(imageUploadPluginKey, { remove: uploadId } as ImageUploadPluginMeta);
        editor.integration.dispatch(tr);
    } catch {
        // Editor destroyed or dispatch unavailable; association dies with state.
    }
}
/**
 * Event published on the editor event bus when an upload is associated with an
 * already-rendered Image or Video node (see `uploadExistingImage`). Payload:
 * `{ uploadId: string, nodePos: number }`. Their NodeViews use it to subscribe
 * product UI to the new upload. The exported name is retained for compatibility.
 *
 * @hidden
 */
export const IMAGE_UPLOAD_ASSOCIATED: string = 'imageUploadAssociated';

/** Image, Video and Audio node types that can carry an upload association. */
const UPLOADABLE_MEDIA_TYPES: { [name: string]: boolean } = {
    image: true, imageInline: true, video: true, videoInline: true, audio: true, audioInline: true
};

/**
 * Per-editor upload context registered by `createImageUploadPlugin`, so that
 * `uploadExistingImage` can reuse the plugin's registry and listener bookkeeping.
 */
interface ImageUploadContext {
    registry: UploadStateRegistry;
    nodeStateListeners: Map<string, Function>;
    /**
     * Preview source -> uploaded URL for completed uploads. History steps
     * recorded before completion still carry the preview source; when undo or
     * redo brings such an image back, its source is swapped to the uploaded
     * URL (see `appendTransaction`).
     */
    completedSources: Map<string, string>;
}

const uploadContexts: WeakMap<HeadlessEditor, ImageUploadContext> = new WeakMap<HeadlessEditor, ImageUploadContext>();

/**
 * Subscribes to the registry for one upload and applies its terminal state to
 * the associated image node: on completion the `src` (and the returned
 * dimensions) replace the preview in one transaction; on failure or
 * cancellation the association is dropped and the preview stays in place.
 *
 * @param {HeadlessEditor} editor - Editor instance.
 * @param {string} uploadId - Upload identifier.
 * @param {File} file - Uploaded file (used for the initial progress snapshot).
 * @param {UploadStateRegistry} registry - Upload state registry.
 * @param {Map<string, Function>} nodeStateListeners - Listener bookkeeping for cleanup.
 * @returns {void}
 * @hidden
 */
function trackUpload(
    editor: HeadlessEditor,
    uploadId: string,
    file: File,
    registry: UploadStateRegistry,
    nodeStateListeners: Map<string, Function>
): void {
    // Subscribe to registry state changes for this upload. Terminal
    // handlers remove the position association via transaction meta, not
    // by mutating plugin state directly.
    const onStateChange: (state: UploadState) => void = (state: UploadState): void => {
        if (state && state.status === 'completed' && state.result?.url) {
            const completedResult: NonNullable<UploadState['result']> = state.result;
            let removeAssociation: boolean = true;
            try {
                const currentState: PMEditorState = editor.integration.getState();
                // Plugin state already holds the latest mapped position; just read it.
                const resolvedPos: number | undefined = getPositionForUploadId(currentState, uploadId);

                if (resolvedPos !== undefined) {
                    const nodeAtPos: PMNode | null = currentState.doc.nodeAt(resolvedPos);
                    if (nodeAtPos) {
                        const previewSrc: unknown = nodeAtPos.attrs['src'];
                        const uploadContext: ImageUploadContext | undefined = uploadContexts.get(editor);
                        if (uploadContext && typeof previewSrc === 'string' && previewSrc && previewSrc !== completedResult.url) {
                            uploadContext.completedSources.set(previewSrc, completedResult.url);
                        }
                        const updatedAttrs: Record<string, unknown> = {
                            ...nodeAtPos.attrs,
                            src: completedResult.url
                        };
                        if (completedResult.width) { updatedAttrs.width = completedResult.width; }
                        if (completedResult.height) { updatedAttrs.height = completedResult.height; }
                        // Update the src and drop the association in ONE transaction.
                        const updateTr: PMTransaction = currentState.tr.setNodeMarkup(resolvedPos, null, updatedAttrs as Parameters<PMTransaction['setNodeMarkup']>[2]);
                        updateTr.setMeta(imageUploadPluginKey, { remove: uploadId } as ImageUploadPluginMeta);
                        // The swap is not a user edit: keep it out of the undo history so a
                        // single undo removes the pasted or inserted image as a whole.
                        updateTr.setMeta('addToHistory', false);
                        editor.integration.dispatch(updateTr);
                        removeAssociation = false;
                    }
                }
            } catch {
                // Document state changed before completion - node may have been removed.
            }
            if (removeAssociation) {
                removeUploadAssociation(editor, uploadId);
            }
            registry.delete(uploadId);
            nodeStateListeners.delete(uploadId);
            unsubscribe();
        } else if (state && (state.status === 'failed' || state.status === 'cancelled')) {
            removeUploadAssociation(editor, uploadId);
            registry.delete(uploadId);
            nodeStateListeners.delete(uploadId);
            unsubscribe();
        }
    };
    const unsubscribe: () => void = registry.subscribe(uploadId, onStateChange);

    nodeStateListeners.set(uploadId, unsubscribe);

    // ── Subscription race guard: `startUpload()` runs the upload in the
    //    background and may reach a terminal state before `subscribe()`
    //    above is registered. Replay the current state through the same
    //    callback so terminal states are never missed.
    const currentState: UploadState | undefined = registry.getState(uploadId);
    if (currentState) {
        onStateChange(currentState);
    }
    else {
        // Publish the initial uploading state (registry listeners + NodeView
        // subscriptions get progress from here; PM is untouched).
        registry.setState(uploadId, {
            status: 'uploading',
            loaded: 0,
            total: file.size,
            percentage: 0
        });
    }
}

/**
 * Handles incoming FILE_RECEIVED events.
 * Creates an Image, Video or Audio node with a temporary source, starts the upload,
 * and subscribes to registry state changes to update `src` on completion. When
 * no upload handler is registered, the local preview remains the final source.
 *
 * @param {HeadlessEditor} editor - The editor instance
 * @param {EditorEvent<FileReceivedEventArgs>} event - The file received event
 * @param {UploadStateRegistry} registry - Generic upload state registry
 * @param {Map<string, Function>} nodeStateListeners - Map of uploadId -> unsubscribe for cleanup
 * @returns {Promise<void>} Resolves when the media node is created
 * @hidden
 */
async function handleFileReceived(
    editor: HeadlessEditor,
    event: EditorEvent<FileReceivedEventArgs>,
    registry: UploadStateRegistry,
    nodeStateListeners: Map<string, Function>
): Promise<void> {
    const { file } = event.payload;

    if (!file.type || (!file.type.startsWith('image/') && !file.type.startsWith('video/') && !file.type.startsWith('audio/'))) {
        return;
    }

    try {
        const isAudio: boolean = file.type.startsWith('audio/');
        // Audio follows its effective `saveFormat` (already reconciled with `allowBase64` in its storage):
        // a data URL for `base64`, otherwise a blob URL. Image and video keep the data URL preview.
        const audioStorage: { saveFormat?: string } | undefined = isAudio
            ? (editor.storage as Record<string, { saveFormat?: string }>)['audio'] : undefined;
        // Read file as data URL for temporary preview
        const dataUrl: string = isAudio && audioStorage?.saveFormat !== 'base64'
            ? URL.createObjectURL(file) : await readFileAsDataUrl(file);

        // Extract dimensions (best effort)
        const isVideo: boolean = file.type.startsWith('video/');
        let dimensions: { width?: number; height?: number } = {};
        if (!isVideo && !isAudio) {
            try {
                dimensions = await readImageDimensions(file);
            } catch {
                // Dimensions are optional, continue without them
            }
        }

        // Start the upload early so the uploadId exists before the image node
        // is inserted (the NodeView resolves this id by position once the
        // association is committed by the insert transaction's meta).
        // Without a registered upload handler the preview is the final source.
        const canUpload: boolean = editor.getFileHandler().hasUploadHandler();
        const uploadId: string | null = canUpload ? editor.getFileHandler().startUpload(file) : null;

        const pmState: PMEditorState = editor.integration.getState();
        const insertPos: number = pmState.selection.from;

        const nodeType: PMNodeType = pmState.schema.nodes[isAudio ? 'audio' : isVideo ? 'video' : 'image'];
        const nodeAttrs: Record<string, unknown> = isAudio ? {
            src: dataUrl, title: file.name || 'Audio', start: 0, display: 'block', align: 'none', wrap: 'none',
            caption: false, controls: true, autoplay: false, loop: false, muted: false, preload: 'metadata'
        } : isVideo ? {
            src: dataUrl, sourceType: 'html5', start: 0, title: file.name || 'Video',
            width: null, height: null, display: 'block', align: 'none', wrap: 'none', caption: false,
            controls: true, autoplay: false, loop: false, muted: false, attributes: ''
        } : {
            src: dataUrl, alt: file.name || 'Image', title: '', width: dimensions.width ?? null,
            height: dimensions.height ?? null, display: 'block', align: 'none', wrap: 'none', attributes: ''
        };

        // Insert the node and associate the uploadId with its position in the same transaction.
        const mediaNode: PMNode = nodeType.create(nodeAttrs as Parameters<typeof nodeType.create>[0]);
        const tr: PMTransaction = pmState.tr.insert(insertPos, mediaNode);
        let mediaPos: number | undefined;

        tr.doc.descendants((node: PMNode, pos: number) => {
            if (node === mediaNode) {
                mediaPos = pos;
                return false;
            }
            return true;
        });

        if (mediaPos === undefined) {
            if (uploadId) {
                editor.getFileHandler().cancel(uploadId);
            }
            return;
        }
        if (uploadId) {
            tr.setMeta(imageUploadPluginKey, {
                add: { uploadId, nodePos: mediaPos }
            } as ImageUploadPluginMeta);
        }
        editor.integration.dispatch(tr);

        if (uploadId) {
            trackUpload(editor, uploadId, file, registry, nodeStateListeners);
        }
    } catch {
        // Suppress; surface is via registry + listeners.
    }
}

/**
 * Starts an upload for a media node already in the document and associates it
 * with the upload lifecycle (registry progress, NodeView UI, and `src` swap on
 * completion). The retained function name is a compatibility API.
 *
 * Products use it for local Image or Video sources recovered from pasted HTML.
 * The first matching `image`, `imageInline`, `video`, or `videoInline` node
 * whose `src` equals `src` and that is not already uploading is associated.
 *
 * @param {HeadlessEditor} editor - Editor instance with the corresponding media extension.
 * @param {string} src - Current preview `src` of the media node.
 * @param {File} file - Binary data to upload.
 * @returns {string | null} Upload id, or `null` when no matching node or no upload handler exists.
 * @example
 * ```ts
 * const uploadId = uploadExistingImage(editor, previewUrl, file);
 * ```
 */
export function uploadExistingImage(editor: HeadlessEditor, src: string, file: File): string | null {
    const context: ImageUploadContext | undefined = uploadContexts.get(editor);
    if (!context || !src || !file || !editor.getFileHandler().hasUploadHandler()) {
        return null;
    }
    const pmState: PMEditorState = editor.integration.getState();
    const pluginState: ImageUploadPluginState | undefined = imageUploadPluginKey.getState(pmState);
    const busy: { [pos: number]: boolean } = {};
    if (pluginState) {
        pluginState.pendingUploads.forEach((pending: { nodePos: number }): void => {
            busy[pending.nodePos] = true;
        });
    }
    let targetPos: number = -1;
    pmState.doc.descendants((node: PMNode, pos: number): boolean => {
        if (targetPos !== -1) {
            return false;
        }
        if (UPLOADABLE_MEDIA_TYPES[node.type.name] && node.attrs['src'] === src && !busy[pos as number]) {
            targetPos = pos;
            return false;
        }
        return true;
    });
    if (targetPos === -1) {
        return null;
    }
    const uploadId: string = editor.getFileHandler().startUpload(file);
    // Metadata-only transaction: the document is unchanged, only the plugin
    // state gains the association (kept out of the undo history).
    const tr: PMTransaction = pmState.tr;
    tr.setMeta(imageUploadPluginKey, { add: { uploadId, nodePos: targetPos } } as ImageUploadPluginMeta);
    tr.setMeta('addToHistory', false);
    editor.integration.dispatch(tr);
    trackUpload(editor, uploadId, file, context.registry, context.nodeStateListeners);
    // Let the already-rendered NodeView subscribe its upload UI.
    editor.eventBus.publish({ type: IMAGE_UPLOAD_ASSOCIATED, payload: { uploadId, nodePos: targetPos } });
    return uploadId;
}


/**
 * Creates a ProseMirror plugin that handles Image and Video file uploads.
 *
 * This plugin:
 * - Subscribes to FILE_RECEIVED events to create media nodes with temporary previews
 * - Listens to UploadStateRegistry for terminal state changes (completed/failed/cancelled)
 *   to update the media `src` attribute in the document
 *
 * Upload state progression happens in FileHandler.performUpload():
 * - onProgress callbacks write directly to registry (via FileHandler, not events)
 * - Promise resolution/rejection determines terminal state
 * - FileHandler writes terminal state directly to registry
 *
 * This plugin bridges FILE_RECEIVED (document/extension responsibility) with
 * the registry-based state model (product UI consumption).
 *
 * Subscriptions are initialized once (on first view decoration pass) and all
 * EventBus disposables are held so the plugin's view destroy hook can
 * release them — following the existing editor/plugin lifecycle pattern.
 *
 * @param {HeadlessEditor} editor - The fully initialized editor instance
 * @param {UploadStateRegistry} registry - Generic runtime upload state registry
 * @returns {PMPlugin} A ProseMirror plugin instance
 * @hidden
 */
export function createImageUploadPlugin(editor: HeadlessEditor, registry: UploadStateRegistry): PMPlugin {
    // Map of uploadId -> unsubscribe function for registry state listeners
    const nodeStateListeners: Map<string, () => void> = new Map();
    const completedSources: Map<string, string> = new Map();
    uploadContexts.set(editor, { registry, nodeStateListeners, completedSources });
    let subscribed: boolean = false;
    let disposables: IDisposable[] = [];

    const plugin: PMPlugin = new PMPlugin({
        key: imageUploadPluginKey,
        state: {
            init(): ImageUploadPluginState {
                return { pendingUploads: new Map() };
            },
            apply(tr: PMTransaction, value: ImageUploadPluginState): ImageUploadPluginState {
                const meta: ImageUploadPluginMeta | undefined =
                    tr.getMeta(imageUploadPluginKey) as ImageUploadPluginMeta | undefined;
                const addedId: string | undefined = meta?.add?.uploadId;
                const removedId: string | undefined = meta?.remove;

                // Immutable rebuild: existing entries are remapped, entries
                // added by THIS transaction's meta are taken as-is (their
                // position is already expressed in the resulting doc).
                const nextUploads: PendingUploads = new Map();
                value.pendingUploads.forEach((pending: { nodePos: number }, uploadId: string): void => {
                    if (uploadId === addedId || uploadId === removedId) {
                        return; // replaced by meta add / dropped by meta remove
                    }
                    const mappedPos: number = tr.mapping.map(pending.nodePos);
                    // Stale detection is two-step: (1) the mapping reports the
                    // position was deleted, OR (2) the mapped position no
                    // longer resolves to a live image node in the resulting
                    // doc. Either way the association is invalid — drop it.
                    const mapDeleted: boolean = tr.mapping.mapResult(pending.nodePos).deleted;
                    const docNode: PMNode = (tr as unknown as { doc: PMNode }).doc;
                    const nodeAt: PMNode | null = docNode ? docNode.nodeAt(mappedPos) : null;
                    const stale: boolean = mapDeleted || !nodeAt || !UPLOADABLE_MEDIA_TYPES[nodeAt.type.name];
                    if (!stale) {
                        nextUploads.set(uploadId, { nodePos: mappedPos });
                    }
                });
                if (meta?.add) {
                    // Meta positions are NOT remapped — the add transaction
                    // already expresses them in the resulting doc.
                    nextUploads.set(meta.add.uploadId, { nodePos: meta.add.nodePos });
                }
                return { pendingUploads: nextUploads };
            }
        },

        /**
         * Swaps preview sources of completed uploads that undo/redo (or any other
         * replay of an older step) brings back into the document.
         *
         * @param {PMTransaction[]} transactions - Applied transactions.
         * @param {PMEditorState} oldState - State before the transactions.
         * @param {PMEditorState} newState - State after the transactions.
         * @returns {PMTransaction | null} Source swap transaction, or null.
         */
        appendTransaction(transactions: PMTransaction[], oldState: PMEditorState, newState: PMEditorState): PMTransaction | null {
            if (completedSources.size === 0 || !transactions.some((tr: PMTransaction): boolean => tr.docChanged)) {
                return null;
            }
            const start: number | null = oldState.doc.content.findDiffStart(newState.doc.content);
            if (start === null) {
                return null;
            }
            const end: { a: number; b: number } | null = oldState.doc.content.findDiffEnd(newState.doc.content);
            const to: number = end ? Math.max(end.b, start) : newState.doc.content.size;
            let swapTr: PMTransaction | null = null;
            newState.doc.nodesBetween(start, Math.min(to, newState.doc.content.size), (node: PMNode, pos: number): boolean => {
                if (UPLOADABLE_MEDIA_TYPES[node.type.name]) {
                    const finalSrc: string | undefined = completedSources.get(node.attrs['src'] as string);
                    if (finalSrc) {
                        swapTr = swapTr || newState.tr;
                        swapTr.setNodeMarkup(pos, null, { ...node.attrs, src: finalSrc } as Parameters<PMTransaction['setNodeMarkup']>[2]);
                    }
                    return false;
                }
                return true;
            });
            if (swapTr) {
                (swapTr as PMTransaction).setMeta('addToHistory', false);
            }
            return swapTr;
        },

        /**
         * Initialize event subscriptions when the plugin is applied to the editor state.
         * Use the editor instance to subscribe to FILE_RECEIVED events only.
         *
         * @returns {null} No decorations
         */
        props: {
            decorations(): null {
                // Initialize subscriptions once
                if (!subscribed) {
                    subscribed = true;

                    // Subscribe to FILE_RECEIVED events
                    // This is the ONLY event subscription now — registry state is driven by FileHandler.performUpload()
                    disposables.push(editor.eventBus.subscribe('fileReceived', (event: EditorEvent<unknown>) => {
                        void handleFileReceived(editor, event as EditorEvent<FileReceivedEventArgs>,
                                                registry, nodeStateListeners);
                    }));
                }

                return null;
            }
        },

        /**
         * Release all EventBus subscriptions and registry listeners when the PM view is destroyed.
         *
         * @returns {object} Plugin view handle whose destroy releases the subscriptions.
         */
        view(): { update(view: { state: PMEditorState }, prevState: PMEditorState): void; destroy(): void } {
            return {
                update(view: { state: PMEditorState }, prevState: PMEditorState): void {
                    // An image removed while its upload is still running (delete, cut,
                    // undo of the paste) loses its association: abort the request so
                    // no bandwidth is wasted and no stale result is applied later.
                    const previous: ImageUploadPluginState | undefined = imageUploadPluginKey.getState(prevState);
                    const current: ImageUploadPluginState | undefined = imageUploadPluginKey.getState(view.state);
                    if (!previous || !current || previous === current) {
                        return;
                    }
                    previous.pendingUploads.forEach((_pending: { nodePos: number }, uploadId: string): void => {
                        if (current.pendingUploads.has(uploadId)) {
                            return;
                        }
                        const state: UploadState | undefined = registry.getState(uploadId);
                        if (state && state.status === 'uploading') {
                            editor.getFileHandler().cancel(uploadId);
                        }
                    });
                },
                destroy(): void {
                    // Dispose EventBus subscriptions
                    for (const disposable of disposables) {
                        disposable.dispose();
                    }
                    disposables = [];

                    // Dispose all registry listeners
                    nodeStateListeners.forEach((unsubscribe: () => void) => {
                        unsubscribe();
                    });
                    nodeStateListeners.clear();
                }
            };
        }
    } as never);

    return plugin;
}
