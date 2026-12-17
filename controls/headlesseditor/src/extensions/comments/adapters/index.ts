/**
 * Comments extension adapters (PM-aware boundary).
 *
 * Only files in this folder may import from `pm/pm-guard`. Everything else
 * in the comments extension stays ProseMirror-free.
 *
 * It contains:
 * - the anchor tracker (`anchor-tracker.ts`), which is PM-aware.
 * - the comments plugin (`comments-plugin.ts`), which owns the anchor
 *   index, the thread index, the commit delta, the decorations, and the
 *   click router.
 * - this barrel, which exposes the PM-free helpers and a `createCommentsPlugin`
 *   factory the extension wires into its `plugins()` contributor.
 *
 * The plugin's `apply` is a pure state transition. Mutations
 * of the external store, calls into the provider, and event publication
 * all live in `CommentSync`, which reads the delta from plugin state
 * after commit.
 */

import type { PMPlugin, PMTransaction } from '../../../pm/pm-guard';
import type { CommentsOptions, CommentsStorage } from '../models';
import { getCommentsRuntime } from '../models/comments-storage';
import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import { createCommentsPlugin as createCommentsPluginImpl } from './comments-plugin';
import { getOriginClassifier } from '../../../core/extensions/origin-classifier';
import type { OriginClassifier } from '../../../core/extensions/origin-classifier';

/**
 * Builds the comments plugin list for the extension's `plugins()`
 * contributor.
 *
 * The factory receives the storage object, the resolved options, and a
 * lazy editor accessor (`getEditor`) so it can defer access to the
 * editor instance until the first command runs. The plugin
 * itself does not use `getEditor`; it is accepted so the signature matches
 * the other contributors.
 *
 * @param {object} args - Plugin factory arguments.
 * @param {CommentsStorage} args.storage - Public comments storage; its load status tells the plugin when anchors are final.
 * @param {CommentsOptions} args.options - Resolved comments extension options.
 * @param {Function} args.getEditor - Lazy editor accessor returning the editor, when available.
 * @returns {PMPlugin[]} The plugins contributed by the comments extension.
 * @internal
 */
export function createCommentsPlugin(args: {
    readonly storage: CommentsStorage;
    readonly options: CommentsOptions;
    readonly getEditor: () => HeadlessEditor | undefined;
}): readonly PMPlugin[] {
    const fullRebuildThreshold: number = typeof args.options.fullRebuildThreshold === 'number'
        ? args.options.fullRebuildThreshold
        : 50;
    const describedBy: ((threadId: string) => string | undefined) | undefined =
        typeof args.options.describedBy === 'function' ? args.options.describedBy : undefined;
    return [createCommentsPluginImpl({
        fullRebuildThreshold,
        describedBy,
        onPasteDuplicate: args.options.onPasteDuplicate,
        pasteExternal: args.options.pasteExternal,
        // Looked up for every transaction: the collaboration extension registers its classifier
        // after this plugin exists, and a standalone editor never registers one.
        isCollaborative: (): boolean => getCommentsRuntime(args.storage).sync.isCollaborative(),
        classify: (tr: PMTransaction): 'remote' | 'undo' | undefined => {
            const editor: HeadlessEditor | undefined = args.getEditor();
            const classifier: OriginClassifier | undefined = editor ? getOriginClassifier(editor) : undefined;
            return classifier ? classifier.classify(tr as never) : undefined;
        },
        isLoaded: (): boolean => {
            const status: string = getCommentsRuntime(args.storage).status;
            return status === 'ready' || status === 'error';
        }
    })];
}

export { commentsPluginKey, COMMENT_META_KEY, COMMENT_SELECT_THREAD_KEY, getAnchors, getActiveThreadId, getThreadIndex } from './comments-plugin';
export { buildAnchorIndex, mapAnchorIndex, diffAnchors, isHistoryTransaction } from './anchor-tracker';
export type { AnchorTrackerOptions } from './anchor-tracker';
export type { CommentsPluginState } from './comments-plugin';

export type { HeadlessEditor };
