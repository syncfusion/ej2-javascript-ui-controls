/**
 * Commit listener.
 *
 * Subscribes to the internal `transactionApplied` event on the editor's
 * EventBus. After every commit, reads the PM-free delta from the
 * comments plugin state and feeds it to `CommentSync.applyCommit`.
 *
 * The listener is installed from the extension's `onReady` and removed
 * from `onDestroy`. Disposing the returned `IDisposable` unhooks the
 * subscription.
 */

import type { EventBus, IDisposable } from '../../../core/events';
import { TRANSACTION_APPLIED } from '../../../core/events/event-names';
import type { CommentCommitDelta } from '../models';
import { commentsPluginKey } from '../adapters/comments-plugin';
import type { CommentsPluginState } from '../adapters/comments-plugin';
import type { PMEditorState } from '../../../pm/pm-guard';
import type { CommentSync } from './comment-sync';

/**
 * Attaches the commit listener. Returns the disposable that removes it.
 *
 * @param {object} args - The wiring the listener needs.
 * @param {object} args.eventBus - The event bus carrying `transactionApplied`.
 * @param {object} args.getState - Returns the current editor state the plugin state is read from.
 * @param {object} args.sync - The sync service that receives the commit delta and the active thread id.
 * @returns {IDisposable} The disposable that removes the subscription.
 *
 * @hidden
 */
export function attachCommitListener(args: {
    readonly eventBus: EventBus;
    readonly getState: () => PMEditorState;
    readonly sync: CommentSync;
}): IDisposable {
    const listener: (event: { payload?: { transaction?: unknown; docChanged?: boolean } }) => void =
        (event: { payload?: { transaction?: unknown; docChanged?: boolean } }): void => {
            const state: PMEditorState = args.getState();
            const pluginState: CommentsPluginState | undefined = commentsPluginKey.getState(state);
            if (!pluginState) {
                return;
            }
            const docChanged: boolean = event.payload?.docChanged === true;
            // Only an undo or redo is history. A plain edit also changes the document, but it
            // must follow the orphan policy, so `docChanged` must not mark it as history.
            const isHistory: boolean = pluginState.delta.isHistory;
            const delta: CommentCommitDelta = {
                origin: pluginState.origin,
                isHistory,
                docChanged,
                actions: pluginState.delta.actions,
                anchorsChanged: pluginState.delta.anchorsChanged,
                orphaned: pluginState.delta.orphaned,
                reattached: pluginState.delta.reattached,
                undone: pluginState.delta.undone,
                restored: pluginState.delta.restored,
                dangling: pluginState.delta.dangling,
                snapshot: {
                    anchors: pluginState.anchors,
                    activeThreadId: pluginState.activeThreadId
                }
            };
            args.sync.applyCommit(delta);
            args.sync.setActiveThread(pluginState.activeThreadId);
        };
    return args.eventBus.subscribe(TRANSACTION_APPLIED, listener);
}
