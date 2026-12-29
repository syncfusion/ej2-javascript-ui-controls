/**
 * Comments extension.
 *
 * Wires the mark, the block attribute, the plugin, the store, the sync, the
 * commit listener, the commands and the cancelable events.
 *
 * The extension does not import anything from `pm/pm-guard`. Only the
 * sealed `adapters/` folder does.
 */

import { defineExtension } from '../../core/extensions/define-extension';
import type { ExtensionDefinition, ExtensionDOMSpecs, ExtensionScope, GlobalAttributeDefinition } from '../../core/extensions/types';
import type { HeadlessEditor } from '../../headless-editor/headless-editor';
import type { Command } from '../../core/commands/types';
import type { MarkDefinition } from '../../core/schema/types/mark-definition';
import type { PMEditorState } from '../../pm/pm-guard';
import type { ProviderChange } from './services/comment-provider';
import type { CommentThread } from './models/thread';
import { commentThreadMarkDef } from './schema/comment-mark';
import { commentBlockGlobalAttribute } from './schema/comment-block-attribute';
import { commentDOMSpecs } from './dom';
import { commentCommands } from './commands';
import { createCommentsPlugin } from './adapters';
import { COMMENT_SHORTCUT_PRESSED, COMMENT_SYNC_STATE_CHANGED, COMMENT_THREADS_CHANGED, BEFORE_COMMENT_THREAD_DELETE } from './events';
import type { CommentShortcutPayload } from './events';
import {
    CommentsOptions,
    defaultCommentsOptions
} from './models/comments-options';
import {
    CommentsRuntime,
    CommentsStorage,
    createCommentsStorage,
    getCommentsRuntime,
    getCommentsStorage,
    type StoredThread
} from './models/comments-storage';
import { attachCommitListener } from './services/commit-listener';
import { hasCrypto } from './services/id-generator';
import { buildThreadsLoadedTransaction, buildRestoreAnchorsTransaction, buildRemoveAnchorsTransaction } from './commands/transaction-builders';

/**
 * The comments extension.
 *
 * Declares `marks`, `globalAttributes`, `domSpecs`, `commands`, `addStorage`,
 * `plugins`, `keyboardShortcuts`, `onReady`, `onDestroy`. Does not declare
 * `nodes` or `nodeViews`.
 *
 * @public
 */
export const commentsExtension: ExtensionDefinition<CommentsOptions, CommentsStorage> =
    defineExtension<CommentsOptions, CommentsStorage>({
        name: 'comments',

        defineOptions(): CommentsOptions {
            return defaultCommentsOptions();
        },

        /**
         * Contributes the `commentThread` mark that carries a thread id on an
         * inline range.
         *
         * @returns {MarkDefinition[]} Array containing the single comment thread mark definition.
         */
        marks(): MarkDefinition[] {
            return [commentThreadMarkDef];
        },

        /**
         * Contributes the `commentThreads` block attribute that lists the thread
         * ids highlighted inside a block node.
         *
         * @param {object} this Extension scope whose options list the node types that receive the attribute.
         * @returns {object[]} Array containing the block attribute definition for the configured node types.
         */
        globalAttributes(this: ExtensionScope<CommentsOptions>): readonly GlobalAttributeDefinition[] {
            return [commentBlockGlobalAttribute(this.options.blockNodeTypes ?? [])];
        },

        domSpecs(this: ExtensionScope<CommentsOptions>): ExtensionDOMSpecs {
            return commentDOMSpecs(this.options);
        },

        commands(): Command<unknown>[] {
            const scope: ExtensionScope<CommentsOptions> = this as unknown as ExtensionScope<CommentsOptions>;
            const opts: CommentsOptions = scope.options;
            // The editor does not exist yet, so the event bus is read lazily
            // when a command runs (cancelable `before*` events).
            const list: readonly Command<unknown>[] = commentCommands(
                opts,
                () => scope.editor?.eventBus,
                (id: string): CommentThread | undefined => scope.editor
                    ? getCommentsStorage(scope.editor).getThreads().find((entry: StoredThread): boolean => entry.thread.id === id)?.thread
                    : undefined,
                // The collaborative provider closes the gate while it cannot write.
                (): boolean => {
                    if (!scope.editor) {
                        return true;
                    }
                    const provider: { canWrite(): boolean } | null = getCommentsRuntime(getCommentsStorage(scope.editor)).collaborative;
                    // A collaborative editor cannot create ids safely without cryptographic randomness.
                    return provider ? provider.canWrite() && hasCrypto() : true;
                },
                (): boolean => !!scope.editor && getCommentsRuntime(getCommentsStorage(scope.editor)).collaborative !== null
            );
            // The ExtensionConfig signature accepts `Command[]` (mutable
            // form). A fresh list is built per editor instance, so the cast is safe.
            return list as unknown as Command<unknown>[];
        },

        addStorage(this: ExtensionScope<CommentsOptions, CommentsStorage>): CommentsStorage {
            return createCommentsStorage(this.options);
        },

        plugins(this: ExtensionScope<CommentsOptions, CommentsStorage>): readonly unknown[] {
            return createCommentsPlugin({
                storage: this.storage,
                options: this.options,
                getEditor: (): HeadlessEditor | undefined => this.editor
            });
        },

        keyboardShortcuts(this: ExtensionScope<CommentsOptions>): Record<string, () => boolean> {
            const shortcut: string = this.options.shortcut ?? '';
            if (shortcut.length === 0) {
                return {};
            }
            // The editor is not set yet when shortcuts are collected, so it is
            // read when the key is pressed.
            return {
                [shortcut]: (): boolean => {
                    if (!this.editor) {
                        return false;
                    }
                    const { from, to, empty } = this.editor.getSelection();
                    const payload: CommentShortcutPayload = {
                        source: 'shortcut',
                        shortcut,
                        selection: { from, to, empty },
                        activeThreadId: getCommentsStorage(this.editor).getActiveThreadId()
                    };
                    this.editor.eventBus.publish({ type: COMMENT_SHORTCUT_PRESSED, payload });
                    return true;
                }
            };
        },

        onReady(this: ExtensionScope<CommentsOptions, CommentsStorage>): void {
            // Wire the commit listener and hydrate the store from the provider.
            const editor: HeadlessEditor | undefined = this.editor;
            if (!editor) {
                return;
            }
            const runtime: CommentsRuntime = getCommentsRuntime(this.storage);
            runtime.sync.attachEventBus(editor.eventBus);
            // Option callbacks ride on the same bus events as `editor.on`, so each event is delivered once
            // and a throwing callback is reported by the bus without interrupting the editor.
            const options: CommentsOptions = this.options;
            const callbacks: ReadonlyArray<readonly [string, ((payload: never, event: never) => void) | undefined]> = [
                [COMMENT_THREADS_CHANGED, options.onThreadsChanged],
                [COMMENT_SYNC_STATE_CHANGED, options.onSyncStateChanged],
                [COMMENT_SHORTCUT_PRESSED, options.onShortcutPressed],
                [BEFORE_COMMENT_THREAD_DELETE, options.onBeforeThreadDelete]
            ];
            callbacks.forEach(([type, callback]: readonly [string, ((payload: never, event: never) => void) | undefined]): void => {
                if (callback) {
                    editor.eventBus.subscribe(type, (event: { payload: never }): void => { callback(event.payload, event as never); });
                }
            });
            runtime.sync.setTextReader((from: number, to: number): string => (editor.integration.getState() as never as { doc: { textBetween(a: number, b: number, c: string, d: string): string } }).doc.textBetween(from, to, '\n', '\n'));
            runtime.sync.setNodeReader((pos: number): unknown => {
                const node: { toJSON(): Record<string, unknown> } | null =
                    (editor.integration.getState() as never as {
                        doc: { nodeAt(p: number): { toJSON(): Record<string, unknown> } | null };
                    }).doc.nodeAt(pos);
                if (!node) {
                    return undefined;
                }
                // The thread ids are re-added on restore; saving them would restore threads that no longer exist.
                const json: Record<string, unknown> = node.toJSON();
                const attrs: Record<string, unknown> = Object.assign({}, (json['attrs'] as Record<string, unknown>) ?? {});
                delete attrs['commentThreads'];
                return Object.assign({}, json, { attrs });
            });
            const listener: ReturnType<typeof attachCommitListener> = attachCommitListener({
                eventBus: editor.eventBus,
                getState: () => editor.integration.getState() as never,
                sync: runtime.sync
            });
            runtime.listener = listener;
            runtime.status = 'loading';

            // Destructive orphan policies (`resolve`, `delete`) are applied through
            // the same commands a user would call, so every guard and event runs.
            runtime.sync.setPolicyRunner((threadId: string, policy: 'resolve' | 'delete'): void => {
                if (policy === 'resolve') {
                    editor.commands.resolveThread({ id: threadId });
                } else {
                    editor.commands.deleteThread({ id: threadId, reason: 'orphanPolicy' });
                }
            });

            // A collaborative create that the provider could not write leaves no anchor behind. The removal is a
            // plain local transaction, kept out of the undo history, and y-sync writes it like any edit.
            runtime.sync.setCompensationRunner((threadId: string): void => {
                if (editor.isDestroyed) {
                    return;
                }
                const tr: ReturnType<typeof buildRemoveAnchorsTransaction> = buildRemoveAnchorsTransaction({
                    state: editor.integration.getState() as never,
                    threadId
                });
                (tr as unknown as { setMeta: (key: string, value: unknown) => void }).setMeta('addToHistory', false);
                editor.integration.dispatch(tr as never);
            });

            // Connects the provider and hydrates the store from it. A collaborative provider is installed
            // after `onReady` in some extension orders, so this can run again for the new provider.
            let generation: number = 0;
            const startProvider: () => void = (): void => {
                if (editor.isDestroyed) {
                    return;
                }
                // A load that finishes after a newer one started belongs to the old provider and is dropped.
                const mine: number = ++generation;
                if (runtime.disconnect) {
                    runtime.disconnect();
                    runtime.disconnect = null;
                }
                runtime.ready = false;
                runtime.status = 'loading';
                // The load is not awaited, so the editor stays usable while it runs.
                const documentId: string = this.options.documentId ?? 'default';
                const connecting: Promise<() => void> = runtime.sync.connect(
                    { documentId, user: this.options.user ? { id: this.options.user.id, name: this.options.user.name } : undefined },
                    (change: ProviderChange | undefined) => {
                        // a change made elsewhere. It enters the thread index through a
                        // meta-only, non-history transaction with origin `remote` (so the
                        // destructive orphan policies never run for it), then the store.
                        if (!change || editor.isDestroyed) {
                            return;
                        }
                        const tr: ReturnType<typeof buildThreadsLoadedTransaction> = buildThreadsLoadedTransaction({
                            state: editor.integration.getState() as never,
                            threadIds: change.type === 'threadUpserted' ? [change.thread.id] : [],
                            threads: change.type === 'threadUpserted' ? [change.thread] : [],
                            deletedIds: change.type === 'threadDeleted' ? [change.threadId] : [],
                            activeThreadId: null
                        });
                        (tr as unknown as { setMeta: (key: string, value: unknown) => void }).setMeta('origin', 'remote');
                        // A collaborative editor keeps this transaction out of `addToHistory:false`: that flag would make
                        // the Yjs binding close the local undo group on every incoming comment change.
                        if (!runtime.sync.isCollaborative()) {
                            (tr as unknown as { setMeta: (key: string, value: unknown) => void }).setMeta('addToHistory', false);
                        }
                        editor.integration.dispatch(tr as never);
                        runtime.sync.applyRemoteChange(change);
                    }
                );
                connecting.then((disconnect: () => void) => {
                    if (mine !== generation || editor.isDestroyed) {
                        disconnect();
                        return;
                    }
                    runtime.disconnect = disconnect;
                }, () => undefined);
                void runtime.sync.hydrate(documentId).then((threads: readonly CommentThread[]) => {
                    if (editor.isDestroyed || mine !== generation) {
                        return;
                    }
                    const ids: readonly string[] = threads.map((t: CommentThread): string => t.id);
                    const state: PMEditorState = editor.integration.getState();
                    const tr: ReturnType<typeof buildThreadsLoadedTransaction> = buildThreadsLoadedTransaction({
                        state,
                        threadIds: ids,
                        threads,
                        activeThreadId: null
                    });
                    editor.integration.dispatch(tr as never);
                    // The document is not persisted by the comments layer: put each saved
                    // anchor back, so the highlights return with the threads.
                    // A collaborative editor never writes reconstructed anchors into the shared document.
                    const restore: ReturnType<typeof buildRestoreAnchorsTransaction> | null = runtime.sync.isCollaborative()
                        ? null
                        : buildRestoreAnchorsTransaction({ state: editor.integration.getState() as never, threads });
                    if (restore) {
                        editor.integration.dispatch(restore as never);
                    }
                    runtime.ready = true;
                    runtime.status = 'ready';
                }, (error: unknown) => {
                    if (mine !== generation) {
                        return;
                    }
                    // a rejected load leaves the editor usable and reports the failure.
                    runtime.status = 'error';
                    runtime.sync.markLoadFailed(error);
                });
            };
            runtime.startProvider = startProvider;
            startProvider();
        },

        onDestroy(this: ExtensionScope<CommentsOptions, CommentsStorage>): void {
            // Release the commit listener and the provider subscription.
            const runtime: CommentsRuntime = getCommentsRuntime(this.storage);
            if (runtime.listener) {
                runtime.listener.dispose();
                runtime.listener = null;
            }
            if (runtime.disconnect) {
                runtime.disconnect();
                runtime.disconnect = null;
            }
            runtime.startProvider = null;
            runtime.collaborative = null;
            runtime.status = 'idle';
        }
    });

export default commentsExtension;
