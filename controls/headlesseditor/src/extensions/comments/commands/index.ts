/**
 * Comment commands.
 *
 * Each command:
 * - Implements `Command<TPayload>` so it integrates with
 *   `editor.commands`, `editor.can()`, and `editor.chain()`.
 * - Reads from the plugin's thread index in `canExecute`.
 * - Builds exactly one transaction; `DispatchRecorder` enforces this.
 * - Records the action in `COMMENT_META_KEY` so the plugin's `apply`
 *   adds it to the commit delta.
 *
 * Options are captured in a closure by `commentCommands(options)` so
 * the `CommandContext` surface stays untouched. The plugin key is the
 * same one the editor uses, so `commentsPluginKey.getState(editorState)`
 * returns the live thread index.
 */

import type { Command } from '../../../core/commands/types';
import type { PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import type {
    PMEditorState,
    PMTransaction
} from '../../../pm/pm-guard';
import type { CommentAuthor, CommentContent, CommentMessage, CommentThread } from '../models/thread';
import type { CommentBeforeDeletePayload, CommentDeleteReason } from '../events/comment-event-payloads';
import type { CommentsOptions } from '../models/comments-options';
import type { ThreadIndexEntry } from '../models/thread-index';
import type { AnchorSegment, ThreadAnchor } from '../models/anchor';
import { commentsPluginKey } from '../adapters/comments-plugin';
import { createIdGenerator } from '../services/id-generator';
import { startUndoGroup } from '../adapters/comments-undo-group';
import type { CommentsPluginState } from '../adapters/comments-plugin';
import { BEFORE_COMMENT_THREAD_DELETE } from '../events/comment-event-names';
import {
    guardActor,
    guardOwnership,
    guardThreadExists,
    guardThreadOpen,
    type GuardResult
} from './command-guards';
import {
    buildCommentMetaTransaction,
    buildCommentThreadTransaction,
    buildSelectThreadTransaction,
    buildRemoveAnchorsTransaction,
    wrapCommentTransaction
} from './transaction-builders';

/**
 * Context every command builds at runtime. Options are captured in a
 * closure, so the command surface stays `Command<TPayload>`.
 */
interface CommandCtx {
    readonly options: CommentsOptions;
    readonly threadIndex: ReadonlyMap<string, ThreadIndexEntry>;
    readonly activeThreadId: string | null;
    readonly user: CommentAuthor | undefined;
}

/***
 * Lazy access to the editor's event bus; the editor does not exist when commands are built.
 *
 * @hidden
 */
export type BusGetter = () => { publish(event: { type: string; payload?: unknown; cancel?: boolean }): void } | undefined;

/**
 * Lazy access to a thread of the store, for the context of `before*` events.
 *
 * @hidden
 */
export type ThreadGetter = (id: string) => CommentThread | undefined;

/**
 * Publishes a cancelable `before*` event inside `execute`.
 * Returns `true` when a subscriber set `event.cancel`, in which case the
 * command must not dispatch.
 *
 * @param {unknown} ctx Command context; read for its `dryRun` flag.
 * @param {Function} getBus Lazy accessor for the editor's event bus.
 * @param {string} type Event name published to the host.
 * @param {object} payload Event payload handed to the host.
 * @returns {boolean} `true` when the host cancelled the command, `false` when it may proceed.
 */
function isCancelled(ctx: unknown, getBus: BusGetter, type: string, payload: object): boolean {
    // `editor.can()` dry-runs `execute`; it must not ask the host anything.
    if ((ctx as PMCommandContext).dryRun === true) {
        return false;
    }
    const bus: { publish(event: { type: string; payload?: unknown; cancel?: boolean }): void } | undefined = getBus();
    if (!bus) {
        return false;
    }
    const event: { type: string; payload: object; cancel: boolean } = { type, payload, cancel: false };
    bus.publish(event);
    return event.cancel;
}

/**
 * Builds the per-command context from the plugin state and the
 * resolved options. Returns `null` when the plugin is not registered.
 *
 * @param {object} state PM state whose plugin state is read.
 * @param {object} options Resolved comments options captured by the command.
 * @returns {object} The command context, or `null` when the comments plugin is missing.
 */
function buildCtx(state: PMEditorState, options: CommentsOptions): CommandCtx | null {
    const pluginState: CommentsPluginState | undefined = commentsPluginKey.getState(state);
    if (!pluginState) {
        return null;
    }
    const user: CommentAuthor | undefined = options.user
        ? { id: options.user.id, name: options.user.name, avatarUrl: options.user.avatarUrl, color: options.user.color }
        : undefined;
    return {
        options,
        threadIndex: pluginState.threadIndex,
        activeThreadId: pluginState.activeThreadId,
        user
    };
}

// ── `createThread` ───────────────────────────────────────────────────────

/**
 * Payload for `createThread`. `id` is optional: when omitted the command
 * generates one through `options.idGenerator`. `content` is required.
 *
 * @public
 */
export interface SetThreadPayload {
    /**
     * Id for the new thread.
     *
     * @hidden
     */
    readonly id?: string;
    /**
     * Id for the root comment of the new thread.
     *
     * @hidden
     */
    readonly rootCommentId?: string;
    /** Content of the root comment. */
    readonly content: CommentContent;
}

/**
 * `createThread` command. Adds the `commentThread` mark to the current
 * selection (or the block-attribute entry for a node selection). The thread is
 * added to PM history.
 *
 * @param {object} options Resolved comments options captured by the command.
 * @param {Function} isCollaborative Tells whether a collaborative provider is installed. The thread then gets its own undo group.
 * @returns {object} The command to hand to `commentCommands`.
 */
function buildCreateThreadCommand(options: CommentsOptions, isCollaborative: () => boolean): Command<SetThreadPayload> {
    return {
        name: 'createThread',
        meta: { label: 'Add comment', category: 'collaboration' },

        canExecute(ctx: PMCommandContext, payload?: SetThreadPayload): boolean {
            const cmdCtx: CommandCtx | null = buildCtx((ctx as PMCommandContext).pmState, options);
            if (!cmdCtx || !payload) {
                return false;
            }
            const guard: GuardResult = guardActor(cmdCtx.user, options);
            if (!guard.allowed) {
                return false;
            }
            return !(ctx as PMCommandContext).pmState.selection.empty;
        },

        execute(ctx: PMCommandContext, payload?: SetThreadPayload): void {
            const state: PMEditorState = (ctx as PMCommandContext).pmState;
            const idGenerator: () => string = options.idGenerator
                ?? createIdGenerator({ prefix: options.user?.id, requireCrypto: isCollaborative });
            const threadId: string = payload?.id ?? idGenerator();
            const rootCommentId: string = payload?.rootCommentId ?? idGenerator();
            const content: CommentContent = payload ? payload.content : { format: 'text', value: '' };
            const author: CommentAuthor = options.user
                ? { id: options.user.id, name: options.user.name, avatarUrl: options.user.avatarUrl, color: options.user.color }
                : { id: 'anonymous', name: 'Anonymous' };
            const tr: PMTransaction = buildCommentThreadTransaction({
                state,
                threadId,
                rootCommentId,
                content,
                author,
                documentId: options.documentId ?? 'default'
            });
            startUndoGroup(tr, isCollaborative);
            wrapCommentTransaction({ tr, recordInHistory: true });
            ctx.dispatch(wrapTransaction(tr));
        }
    };
}

// ── `resolveThread` ─────────────────────────────────────────────────────

/**
 * Payload for `resolveThread`, `reopenThread` and `deleteThread`.
 *
 * @public
 */
export interface ResolveThreadPayload {
    /** Id of the thread the command applies to. */
    readonly id: string;
    /**
     * What triggered `deleteThread`; reported as `deleteReason` by `beforeCommentThreadDelete`.
     * Defaults to `'user'`.
     *
     * @hidden
     */
    readonly reason?: CommentDeleteReason;
}

/**
 * `resolveThread` command. Marks the thread as resolved. Not recorded
 * in PM history.
 *
 * @param {object} options Resolved comments options captured by the command.
 * @returns {object} The command to hand to `commentCommands`.
 */
function buildResolveThreadCommand(options: CommentsOptions): Command<ResolveThreadPayload> {
    return {
        name: 'resolveThread',
        meta: { label: 'Resolve comment', category: 'collaboration' },

        canExecute(ctx: PMCommandContext, payload?: ResolveThreadPayload): boolean {
            const cmdCtx: CommandCtx | null = buildCtx((ctx as PMCommandContext).pmState, options);
            if (!cmdCtx || !payload) {
                return false;
            }
            const guard: GuardResult = guardActor(cmdCtx.user, options);
            if (!guard.allowed) {
                return false;
            }
            const existing: ThreadIndexEntry | GuardResult = guardThreadExists(payload.id, cmdCtx.threadIndex);
            if ('allowed' in existing) {
                return false;
            }
            const open: GuardResult = guardThreadOpen(existing, 'resolve');
            return open.allowed;
        },

        execute(ctx: PMCommandContext, payload?: ResolveThreadPayload): void {
            const state: PMEditorState = (ctx as PMCommandContext).pmState;
            const tr: PMTransaction = buildCommentMetaTransaction({
                state,
                threadId: payload?.id ?? '',
                action: 'threadResolved',
                author: options.user ? { id: options.user.id, name: options.user.name } : undefined
            });
            wrapCommentTransaction({ tr, recordInHistory: false });
            ctx.dispatch(wrapTransaction(tr));
        }
    };
}

// ── `reopenThread` ─────────────────────────────────────────────────────

/**
 * `reopenThread` command: reopens a resolved thread.
 *
 * @param {object} options Resolved comments options captured by the command.
 * @returns {object} The command to hand to `commentCommands`.
 */
function buildReopenThreadCommand(options: CommentsOptions): Command<ResolveThreadPayload> {
    return {
        name: 'reopenThread',
        meta: { label: 'Reopen comment', category: 'collaboration' },

        canExecute(ctx: PMCommandContext, payload?: ResolveThreadPayload): boolean {
            const cmdCtx: CommandCtx | null = buildCtx((ctx as PMCommandContext).pmState, options);
            if (!cmdCtx || !payload) {
                return false;
            }
            const guard: GuardResult = guardActor(cmdCtx.user, options);
            if (!guard.allowed) {
                return false;
            }
            const existing: ThreadIndexEntry | GuardResult = guardThreadExists(payload.id, cmdCtx.threadIndex);
            if ('allowed' in existing) {
                return false;
            }
            const open: GuardResult = guardThreadOpen(existing, 'reopen');
            return open.allowed;
        },

        execute(ctx: PMCommandContext, payload?: ResolveThreadPayload): void {
            const state: PMEditorState = (ctx as PMCommandContext).pmState;
            const tr: PMTransaction = buildCommentMetaTransaction({
                state,
                threadId: payload?.id ?? '',
                action: 'threadReopened'
            });
            wrapCommentTransaction({ tr, recordInHistory: false });
            ctx.dispatch(wrapTransaction(tr));
        }
    };
}

// ── `deleteThread` ──────────────────────────────────────────────────────

/**
 * `deleteThread` command. Strips the mark and the block-attribute entry for the
 * thread and deletes its data (kept as a tombstone for the session, so an undo can
 * restore it) after a cancelable `beforeCommentThreadDelete` event. The deletion is
 * recorded in history.
 *
 * @param {object} options Resolved comments options captured by the command.
 * @param {Function} getBus Lazy accessor for the editor's event bus.
 * @param {Function} getThread Lazy accessor for a thread of the store, reported to the host before deletion.
 * @param {Function} isCollaborative Tells whether a collaborative provider is installed. The deletion then gets its own undo group.
 * @returns {object} The command to hand to `commentCommands`.
 */
function buildDeleteThreadCommand(
    options: CommentsOptions,
    getBus: BusGetter,
    getThread: ThreadGetter,
    isCollaborative: () => boolean
): Command<ResolveThreadPayload> {
    return {
        name: 'deleteThread',
        meta: { label: 'Delete comment thread', category: 'collaboration' },

        canExecute(ctx: PMCommandContext, payload?: ResolveThreadPayload): boolean {
            const cmdCtx: CommandCtx | null = buildCtx((ctx as PMCommandContext).pmState, options);
            if (!cmdCtx || !payload) {
                return false;
            }
            const guard: GuardResult = guardActor(cmdCtx.user, options, 'delete');
            if (!guard.allowed) {
                return false;
            }
            const existing: ThreadIndexEntry | GuardResult = guardThreadExists(payload.id, cmdCtx.threadIndex);
            if ('allowed' in existing) {
                return false;
            }
            return guardOwnership(existing, cmdCtx.user).allowed;
        },

        execute(ctx: PMCommandContext, payload?: ResolveThreadPayload): void {
            const state: PMEditorState = (ctx as PMCommandContext).pmState;
            const id: string = payload?.id ?? '';
            const thread: CommentThread | undefined = getThread(id);
            const before: CommentBeforeDeletePayload = {
                threadId: id,
                ...(thread ? { thread } : {}),
                deleteReason: payload?.reason ?? 'user'
            };
            if (isCancelled(ctx, getBus, BEFORE_COMMENT_THREAD_DELETE, before)) {
                return;
            }
            const tr: PMTransaction = buildRemoveAnchorsTransaction({
                state,
                threadId: id,
                meta: { type: 'threadDeleted', threadId: id, data: { at: new Date().toISOString() } }
            });
            startUndoGroup(tr, isCollaborative);
            wrapCommentTransaction({ tr, recordInHistory: true });
            ctx.dispatch(wrapTransaction(tr));
        }
    };
}

// ── `updateComment` (edit) and `removeComment` ─────────────────────────

/**
 * Payload for `updateComment`: edit an existing message in a thread.
 *
 * @public
 */
export interface UpdateCommentPayload {
    /** Id of the thread that holds the message. */
    readonly threadId: string;
    /** Id of the message to edit. */
    readonly messageId: string;
    /** New content of the message. */
    readonly content: CommentContent;
}

/**
 * `updateComment` command. Edits an existing message in a thread.
 * The active user must be the message's author. Meta-only, not in PM
 * history.
 *
 * @param {object} options Resolved comments options captured by the command.
 * @returns {object} The command to hand to `commentCommands`.
 */
function buildUpdateCommentCommand(options: CommentsOptions): Command<UpdateCommentPayload> {
    return {
        name: 'updateComment',
        meta: { label: 'Edit comment', category: 'collaboration' },

        canExecute(ctx: PMCommandContext, payload?: UpdateCommentPayload): boolean {
            const cmdCtx: CommandCtx | null = buildCtx((ctx as PMCommandContext).pmState, options);
            if (!cmdCtx || !payload || payload.content.value.trim().length === 0) {
                return false;
            }
            if (!guardActor(cmdCtx.user, options).allowed) {
                return false;
            }
            const existing: ThreadIndexEntry | GuardResult = guardThreadExists(payload.threadId, cmdCtx.threadIndex);
            if ('allowed' in existing) {
                return false;
            }
            const authorId: string | undefined = existing.messageAuthorIds[payload.messageId];
            if (!authorId || authorId !== cmdCtx.user?.id) {
                return false;
            }
            return true;
        },

        execute(ctx: PMCommandContext, payload?: UpdateCommentPayload): void {
            const state: PMEditorState = (ctx as PMCommandContext).pmState;
            const tr: PMTransaction = buildCommentMetaTransaction({
                state,
                threadId: payload?.threadId ?? '',
                action: 'commentUpdated',
                author: options.user ? { id: options.user.id, name: options.user.name } : undefined,
                messageId: payload?.messageId,
                content: payload?.content
            });
            wrapCommentTransaction({ tr, recordInHistory: false });
            ctx.dispatch(wrapTransaction(tr));
        }
    };
}

/**
 * Payload for `removeComment`: soft-delete an existing message.
 *
 * @public
 */
export interface RemoveCommentPayload {
    /** Id of the thread that holds the message. */
    readonly threadId: string;
    /** Id of the message to delete. */
    readonly messageId: string;
}

/**
 * `removeComment` command. Soft-deletes an existing message in a thread.
 * The active user must be the message's author. Meta-only, not in PM
 * history.
 *
 * @param {object} options Resolved comments options captured by the command.
 * @returns {object} The command to hand to `commentCommands`.
 */
function buildRemoveCommentCommand(options: CommentsOptions): Command<RemoveCommentPayload> {
    return {
        name: 'removeComment',
        meta: { label: 'Delete comment', category: 'collaboration' },

        canExecute(ctx: PMCommandContext, payload?: RemoveCommentPayload): boolean {
            const cmdCtx: CommandCtx | null = buildCtx((ctx as PMCommandContext).pmState, options);
            if (!cmdCtx || !payload) {
                return false;
            }
            if (!guardActor(cmdCtx.user, options).allowed) {
                return false;
            }
            const existing: ThreadIndexEntry | GuardResult = guardThreadExists(payload.threadId, cmdCtx.threadIndex);
            if ('allowed' in existing) {
                return false;
            }
            const authorId: string | undefined = existing.messageAuthorIds[payload.messageId];
            if (!authorId || authorId !== cmdCtx.user?.id) {
                return false;
            }
            return true;
        },

        execute(ctx: PMCommandContext, payload?: RemoveCommentPayload): void {
            const state: PMEditorState = (ctx as PMCommandContext).pmState;
            const tr: PMTransaction = buildCommentMetaTransaction({
                state,
                threadId: payload?.threadId ?? '',
                action: 'commentDeleted',
                author: options.user ? { id: options.user.id, name: options.user.name } : undefined,
                messageId: payload?.messageId
            });
            wrapCommentTransaction({ tr, recordInHistory: false });
            ctx.dispatch(wrapTransaction(tr));
        }
    };
}

// ── `selectThread` ──────────────────────────────────────────────────────

/**
 * Payload for `selectThread`. When `setSelection` is true the editor's
 * selection is moved to the first anchor segment.
 *
 * @public
 */
export interface SelectThreadPayload {
    /** Id of the thread to activate. */
    readonly id: string;
    /** Moves the editor selection to the thread's first anchor segment. */
    readonly setSelection?: boolean;
}

/**
 * `selectThread` command. Stores the active thread id and optionally
 * moves the editor selection.
 *
 * @param {object} _options Resolved comments options captured by the command.
 * @returns {object} The command to hand to `commentCommands`.
 */
function buildSelectThreadCommand(_options: CommentsOptions): Command<SelectThreadPayload> {
    return {
        name: 'selectThread',
        meta: { label: 'Select comment', category: 'collaboration' },

        canExecute(ctx: PMCommandContext, payload?: SelectThreadPayload): boolean {
            const cmdCtx: CommandCtx | null = buildCtx((ctx as PMCommandContext).pmState, _options);
            if (!cmdCtx || !payload) {
                return false;
            }
            const existing: ThreadIndexEntry | GuardResult = guardThreadExists(payload.id, cmdCtx.threadIndex);
            return !('allowed' in existing) || existing.allowed;
        },

        execute(ctx: PMCommandContext, payload?: SelectThreadPayload): void {
            const state: PMEditorState = (ctx as PMCommandContext).pmState;
            const pluginState: CommentsPluginState | undefined = commentsPluginKey.getState(state);
            const anchor: ThreadAnchor | undefined = pluginState?.anchors.get(payload?.id ?? '');
            const first: AnchorSegment | undefined = anchor?.segments?.[0];
            const tr: PMTransaction = buildSelectThreadTransaction({
                state,
                threadId: payload?.id ?? '',
                setSelection: payload?.setSelection === true && (first?.kind === 'inline' || first?.kind === 'block'),
                firstSegmentFrom: first?.kind === 'inline' ? first.from : (first?.kind === 'block' ? first.pos : undefined),
                firstSegmentTo: first?.kind === 'inline' ? first.to
                    : (first?.kind === 'block' ? first.pos + (state.doc.nodeAt(first.pos)?.nodeSize ?? 0) : undefined)
            });
            wrapCommentTransaction({ tr, recordInHistory: false });
            ctx.dispatch(wrapTransaction(tr));
        }
    };
}

// ── `createComment` (reply) ─────────────────────────────────────────────

/**
 * Payload for `createComment`: a reply to an existing thread.
 *
 * @public
 */
export interface CreateCommentPayload {
    /** Id of the thread to reply to. */
    readonly threadId: string;
    /** Content of the reply. */
    readonly content: CommentContent;
    /**
     * Id for the new message.
     *
     * @hidden
     */
    readonly id?: string;
}

/**
 * `createComment` command. Adds a reply to an existing thread. Meta-only
 * and not recorded in PM history: the document does not change.
 *
 * @param {object} options Resolved comments options captured by the command.
 * @param {Function} isCollaborative Tells whether a collaborative provider is installed. Ids then need cryptographic randomness.
 * @returns {object} The command to hand to `commentCommands`.
 */
function buildCreateCommentCommand(options: CommentsOptions, isCollaborative: () => boolean): Command<CreateCommentPayload> {
    return {
        name: 'createComment',
        meta: { label: 'Reply to comment', category: 'collaboration' },

        canExecute(ctx: PMCommandContext, payload?: CreateCommentPayload): boolean {
            const cmdCtx: CommandCtx | null = buildCtx((ctx as PMCommandContext).pmState, options);
            if (!cmdCtx || !payload || payload.content.value.trim().length === 0) {
                return false;
            }
            if (!guardActor(cmdCtx.user, options).allowed) {
                return false;
            }
            return !('allowed' in guardThreadExists(payload.threadId, cmdCtx.threadIndex));
        },

        execute(ctx: PMCommandContext, payload?: CreateCommentPayload): void {
            const state: PMEditorState = (ctx as PMCommandContext).pmState;
            const author: CommentAuthor = options.user
                ? { id: options.user.id, name: options.user.name, avatarUrl: options.user.avatarUrl, color: options.user.color }
                : { id: 'anonymous', name: 'Anonymous' };
            const newId: () => string = options.idGenerator
                ?? createIdGenerator({ prefix: options.user?.id, requireCrypto: isCollaborative });
            const id: string = payload?.id ?? newId();
            const message: CommentMessage = {
                id,
                threadId: payload?.threadId ?? '',
                author,
                content: payload?.content ?? { format: 'text', value: '' },
                createdAt: new Date().toISOString()
            };
            const tr: PMTransaction = buildCommentMetaTransaction({
                state,
                threadId: message.threadId,
                action: 'commentCreated',
                author,
                message
            });
            wrapCommentTransaction({ tr, recordInHistory: false });
            ctx.dispatch(wrapTransaction(tr));
        }
    };
}

// ── `unselectThread` ────────────────────────────────────────────────────

/**
 * `unselectThread` command. Clears the active thread. Reuses the
 * `selectThread` meta transaction with an empty id, so the plugin has one
 * path for both activation and deactivation.
 *
 * @returns {object} The command to hand to `commentCommands`.
 */
function buildUnselectThreadCommand(): Command<undefined> {
    return {
        name: 'unselectThread',
        meta: { label: 'Clear selected comment', category: 'collaboration' },

        canExecute(ctx: PMCommandContext): boolean {
            const pluginState: CommentsPluginState | undefined = commentsPluginKey.getState((ctx as PMCommandContext).pmState);
            return !!pluginState && pluginState.activeThreadId !== null;
        },

        execute(ctx: PMCommandContext): void {
            const state: PMEditorState = (ctx as PMCommandContext).pmState;
            const tr: PMTransaction = buildSelectThreadTransaction({ state, threadId: '', setSelection: false });
            wrapCommentTransaction({ tr, recordInHistory: false });
            ctx.dispatch(wrapTransaction(tr));
        }
    };
}

/**
 * Tells whether the editor may write comments now. A collaborative provider answers `false` while it
 * is unbound, still syncing, incompatible or unusable. Without one the answer is always `true`.
 *
 * @hidden
 */
export type WriteGate = () => boolean;

/**
 * Makes a mutating command refuse while the write gate is closed, in both `canExecute` and `execute`.
 * `canExecute` is what `editor.can()` reports, and `execute` is checked again because a command can be
 * called directly.
 *
 * @param {object} command The command to guard.
 * @param {Function} canWrite The write gate.
 * @returns {object} The same command with the gate in front of it.
 */
function gated<TPayload>(command: Command<TPayload>, canWrite: WriteGate): Command<TPayload> {
    return {
        ...command,
        canExecute(ctx: PMCommandContext, payload?: TPayload): boolean {
            const check: ((c: PMCommandContext, p?: TPayload) => boolean) | undefined =
                command.canExecute as ((c: PMCommandContext, p?: TPayload) => boolean) | undefined;
            return canWrite() && (check ? check(ctx, payload) : true);
        },
        execute(ctx: PMCommandContext, payload?: TPayload): void {
            if (canWrite()) {
                (command.execute as (c: PMCommandContext, p?: TPayload) => void)(ctx, payload);
            }
        }
    } as Command<TPayload>;
}

/**
 * The comment command list exposed to the editor. `commands()` in the
 * extension returns it. Options are captured per command so the
 * extension can call this once per editor instance.
 *
 * @param {object} options Resolved comments options shared by every command.
 * @param {Function} getBus Lazy accessor for the editor's event bus.
 * @param {Function} getThread Lazy accessor for a thread of the store.
 * @param {Function} canWrite Write gate: the seven mutating commands refuse while it returns `false`.
 * @param {Function} isCollaborative Tells whether a collaborative provider is installed. Creating and deleting a thread then start their own undo group.
 * @returns {object[]} Every comment command the editor registers.
 * @hidden
 */
export function commentCommands(
    options: CommentsOptions,
    getBus: BusGetter = (): undefined => undefined,
    getThread: ThreadGetter = (): undefined => undefined,
    canWrite: WriteGate = (): boolean => true,
    isCollaborative: () => boolean = (): boolean => false
): Command<unknown>[] {
    return [
        gated(buildCreateThreadCommand(options, isCollaborative), canWrite),
        gated(buildResolveThreadCommand(options), canWrite),
        gated(buildReopenThreadCommand(options), canWrite),
        gated(buildDeleteThreadCommand(options, getBus, getThread, isCollaborative), canWrite),
        buildSelectThreadCommand(options),
        gated(buildCreateCommentCommand(options, isCollaborative), canWrite),
        gated(buildUpdateCommentCommand(options), canWrite),
        gated(buildRemoveCommentCommand(options), canWrite),
        buildUnselectThreadCommand()
    ] as unknown as Command<unknown>[];
}
