/**
 * `CommentsPlugin`.
 *
 * PM plugin that owns:
 * - Anchor tracking (via the anchor tracker).
 * - Thread index used by `canExecute`.
 * - The PM-free commit delta.
 * - `activeThreadId` and the decorations that highlight commented text.
 * - Click routing as a meta transaction.
 *
 * The plugin is a pure state transition. `apply` does not call into the
 * store, the provider, or the event bus. `CommentSync` reads
 * the delta after commit.
 */

import {
    PMDecoration,
    PMDecorationSet,
    PMEditorState,
    PMEditorView,
    PMMark,
    PMMarkType,
    PMNode,
    PMPlugin,
    PMPluginKey,
    PMTransaction,
    PMSelection,
    NodeSelection,
    TextSelection
} from '../../../pm/pm-guard';
import type {
    AnchorSegment,
    AnchorState,
    CommentsAnchorSnapshot,
    CommentMutation,
    CommentCommitDelta,
    ThreadAnchor
} from '../models';
import type { ThreadIndexEntry } from '../models/thread-index';
import { buildAnchorIndex, diffAnchors, mapAnchorIndex, isHistoryTransaction } from './anchor-tracker';
import { createCommentClipboardProps } from './comment-clipboard';
import { markUndoClose } from '../../../pm/adapters/undo-boundary';

/**
 * Meta key the commands tag their transactions with. Its payload carries the
 * command-specific actions the plugin turns into the commit delta.
 *
 * @internal
 */
export const COMMENT_META_KEY: string = 'comments';

/**
 * Meta key for click-driven selection transitions.
 *
 * @internal
 */
export const COMMENT_SELECT_THREAD_KEY: string = 'commentsSelectThread';

/**
 * Plugin state shape.
 *
 * @internal
 */
export interface CommentsPluginState {
    readonly anchors: ReadonlyMap<string, ThreadAnchor>;
    readonly threadIndex: ReadonlyMap<string, ThreadIndexEntry>;
    readonly activeThreadId: string | null;
    readonly decorations: PMDecorationSet;
    readonly delta: CommentCommitDelta;
    readonly origin: 'local' | 'remote';
}

/**
 * Public plugin key. Consumers in `adapters/` and the commit listener read
 * state through this key.
 *
 * @internal
 */
export const commentsPluginKey: PMPluginKey = new PMPluginKey<CommentsPluginState>('comments');

/**
 * Read-only view of the thread index used by `canExecute`.
 *
 * @param {PMEditorState} state Editor state whose plugin state is queried.
 * @returns {Map} The current thread index, or an empty map when the plugin is not installed.
 * @internal
 */
export function getThreadIndex(state: PMEditorState): ReadonlyMap<string, ThreadIndexEntry> {
    const pluginState: CommentsPluginState | undefined = commentsPluginKey.getState(state);
    return pluginState ? pluginState.threadIndex : new Map<string, ThreadIndexEntry>();
}

/**
 * Read-only view of the anchor map for queries and the panel.
 *
 * @param {PMEditorState} state Editor state whose plugin state is queried.
 * @returns {Map} The current thread anchors, or an empty map when the plugin is not installed.
 * @internal
 */
export function getAnchors(state: PMEditorState): ReadonlyMap<string, ThreadAnchor> {
    const pluginState: CommentsPluginState | undefined = commentsPluginKey.getState(state);
    return pluginState ? pluginState.anchors : new Map<string, ThreadAnchor>();
}

/**
 * Read-only view of the active thread id.
 *
 * @param {PMEditorState} state Editor state whose plugin state is queried.
 * @returns {string} The id of the active thread, or `null` when none is active or the plugin is not installed.
 * @internal
 */
export function getActiveThreadId(state: PMEditorState): string | null {
    const pluginState: CommentsPluginState | undefined = commentsPluginKey.getState(state);
    return pluginState ? pluginState.activeThreadId : null;
}

/**
 * Builds the snapshot used in `CommentCommitDelta.snapshot`.
 *
 * @param {object} state Plugin state whose anchors and active thread are captured.
 * @returns {object} A snapshot containing the anchor map and the active thread id.
 */
function snapshotOf(state: CommentsPluginState): CommentsAnchorSnapshot {
    return {
        anchors: state.anchors,
        activeThreadId: state.activeThreadId
    };
}

function emptyDelta(origin: 'local' | 'remote', docChanged: boolean): CommentCommitDelta {
    return {
        origin,
        isHistory: false,
        docChanged,
        actions: [],
        anchorsChanged: [],
        orphaned: [],
        reattached: [],
        undone: [],
        restored: [],
        dangling: [],
        snapshot: { anchors: new Map<string, ThreadAnchor>(), activeThreadId: null }
    };
}

/**
 * Reads a `COMMENT_META_KEY` payload off the transaction and returns the
 * list of `CommentMutation` it produces.
 *
 * @param {PMTransaction} tr Transaction whose meta may carry comment actions.
 * @returns {CommentMutation[]} Mutations recognised as `{ type, threadId }` objects; an empty list when the meta is absent or malformed.
 */
function readActions(tr: PMTransaction): readonly CommentMutation[] {
    const meta: unknown = (tr as unknown as { getMeta: (key: string) => unknown }).getMeta(COMMENT_META_KEY);
    if (!meta || typeof meta !== 'object') {
        return [];
    }
    // The command builders tag a transaction with ONE action object
    // (`{ type, threadId, data }`). Accept an `{ actions: [...] }` batch too.
    const batch: unknown = (meta as { actions?: unknown }).actions;
    const candidates: unknown[] = Array.isArray(batch) ? batch : [meta];
    return candidates.filter((action: unknown): action is CommentMutation =>
        !!action
        && typeof action === 'object'
        && typeof (action as { type?: unknown }).type === 'string'
        && typeof (action as { threadId?: unknown }).threadId === 'string');
}

/**
 * Reads a click-driven selection payload off the transaction. The
 * payload is `{ threadId: string }`. The plugin records it on the delta
 * and updates `activeThreadId` at the end of `apply`.
 *
 * @param {PMTransaction} tr Transaction whose meta may carry a thread id to activate.
 * @returns {string} The thread id to activate, `null` when the meta is present but not a string, or `undefined` when no meta is present.
 */
function readSelectClick(tr: PMTransaction): string | null | undefined {
    const meta: unknown = (tr as unknown as { getMeta: (key: string) => unknown }).getMeta(COMMENT_SELECT_THREAD_KEY);
    if (!meta || typeof meta !== 'object') {
        return undefined;
    }
    const id: unknown = (meta as { threadId?: unknown }).threadId;
    // A string activates a thread; anything else (null) clears it.
    return typeof id === 'string' ? id : null;
}

/**
 * True when the editor selection still lies inside one of the thread's
 * inline segments. A thread with no inline segment (block or missing
 * anchor) has no range to leave, so it is treated as still inside.
 */
/**
 * The thread of a node the selection has just selected (a NodeSelection on a commented
 * image, rule, table, ...). Nodes own their click handling, so the selection is the one
 * signal that works for every node type.
 *
 * @param {PMEditorState} state Editor state whose NodeSelection, if any, is inspected.
 * @returns {string} The last thread id on the selected node, or `null` when the selection is not a NodeSelection or the node has none.
 */
function selectedNodeThread(state: PMEditorState): string | null {
    const selection: PMSelection = state.selection;
    if (!(selection instanceof NodeSelection)) {
        return null;
    }
    const raw: unknown = (selection.node.attrs as Record<string, unknown>)['commentThreads'];
    const ids: string[] = typeof raw === 'string' ? raw.trim().split(/\s+/).filter((id: string): boolean => id.length > 0) : [];
    return ids.length > 0 ? ids[ids.length - 1] : null;
}

function selectionInsideThread(state: PMEditorState, anchor: ThreadAnchor | undefined): boolean {
    if (!anchor) {
        return true;
    }
    if (anchor.segments.length === 0) {
        return true;
    }
    const { from, to } = state.selection;
    return anchor.segments.some((s: AnchorSegment): boolean => {
        if (s.kind === 'inline') {
            return from >= s.from && to <= s.to;
        }
        // A block anchor holds the selection while it overlaps the node; a cursor just
        // before or after the node is outside it.
        const node: PMNode | null = state.doc.nodeAt(s.pos);
        return node !== null && from < s.pos + node.nodeSize && to > s.pos;
    });
}

/**
 * Detects anchor state transitions between two anchor maps. A thread
 * present in `prev` but absent in `next` is `orphaned`. A thread
 * absent in `prev` but present in `next` is either `reattached` (when
 * the transaction is an undo) or simply a fresh `dangling` anchor.
 *
 * @param {Map} prev Anchor map before the transaction.
 * @param {Map} next Anchor map after the transaction.
 * @param {boolean} isHistory True when the transaction is an undo/redo.
 * @returns {object} Buckets describing what changed: `orphaned`, `reattached`, `undone`, `restored`, `dangling`.
 */
function detectStateChanges(
    prev: ReadonlyMap<string, ThreadAnchor>,
    next: ReadonlyMap<string, ThreadAnchor>,
    isHistory: boolean
): {
        orphaned: readonly string[];
        reattached: readonly string[];
        undone: readonly string[];
        restored: readonly string[];
        dangling: readonly string[];
    } {
    const diff: { removed: readonly string[]; added: readonly string[]; kept: readonly string[] } =
        diffAnchors(prev, next);

    if (isHistory) {
        return {
            orphaned: [],
            reattached: diff.added,
            undone: diff.removed,
            restored: [],
            dangling: []
        };
    }
    return {
        orphaned: diff.removed,
        reattached: [],
        undone: [],
        restored: [],
        dangling: diff.added
    };
}

/**
 * Updates the thread index from a list of `CommentMutation`s.
 *
 * Only the actions that change what the guards need to know are handled:
 * creation, removal, deletion, resolution and reload from the provider.
 *
 * @param {Map} prev Thread index before the actions are applied.
 * @param {CommentMutation[]} actions Comment mutations that drive index updates.
 * @param {string} authorId Identity used when an action does not carry a creator/author id.
 * @returns {Map} A new thread index reflecting the actions, with the same entries as `prev` for untouched threads.
 */
function applyActionsToIndex(
    prev: ReadonlyMap<string, ThreadIndexEntry>,
    actions: readonly CommentMutation[],
    authorId: string
): ReadonlyMap<string, ThreadIndexEntry> {
    const next: Map<string, ThreadIndexEntry> = new Map<string, ThreadIndexEntry>(prev);
    for (const action of actions) {
        if (action.type === 'threadCreated') {
            // The command embeds the full thread record, whose `createdBy`
            // is the configured user. Index that id so ownership guards
            // (`guardOwnership`) compare like with like.
            type ThreadRecordLike = { createdBy?: { id?: string }; messages?: ReadonlyArray<{ id?: string }> };
            const record: ThreadRecordLike | undefined =
                action.data ? (action.data['thread'] as ThreadRecordLike | undefined) : undefined;
            const creatorId: string = record?.createdBy?.id ?? authorId;
            const messageId: string = record?.messages?.[0]?.id ?? 'root';
            next.set(action.threadId, {
                id: action.threadId,
                status: 'open',
                createdById: creatorId,
                messageIds: [messageId],
                messageAuthorIds: { [messageId]: creatorId },
                deleted: false
            });
        } else if (action.type === 'threadResolved' || action.type === 'threadReopened') {
            const existing: ThreadIndexEntry | undefined = next.get(action.threadId);
            if (existing) {
                next.set(action.threadId, Object.assign({}, existing, { status: action.type === 'threadResolved' ? 'resolved' : 'open' }));
            }
        } else if (action.type === 'commentCreated') {
            const existing: ThreadIndexEntry | undefined = next.get(action.threadId);
            const message: { id?: string; author?: { id?: string } } | undefined =
                action.data ? (action.data['message'] as { id?: string; author?: { id?: string } } | undefined) : undefined;
            if (existing && message && typeof message.id === 'string') {
                const authorOf: string = message.author?.id ?? authorId;
                const authors: Record<string, string> = Object.assign({}, existing.messageAuthorIds);
                authors[message.id] = authorOf;
                next.set(action.threadId, Object.assign({}, existing, {
                    messageIds: existing.messageIds.concat(message.id),
                    messageAuthorIds: authors
                }));
            }
        } else if (action.type === 'threadDeleted') {
            const existing: ThreadIndexEntry | undefined = next.get(action.threadId);
            if (existing) {
                next.set(action.threadId, Object.assign({}, existing, { deleted: true }));
            }
        } else if (action.type === 'threadsLoaded') {
            // Threads that arrive from the provider must be known to
            // the guards, otherwise their commands would refuse every call.
            const incoming: ReadonlyArray<{ id?: string; status?: string; deletedAt?: string;
                createdBy?: { id?: string };
                messages?: ReadonlyArray<{ id?: string; author?: { id?: string } }> }> =
                (action.data && Array.isArray(action.data['threads']) ? action.data['threads'] : []) as never;
            incoming.forEach((thread: { id?: string; status?: string; deletedAt?: string;
                createdBy?: { id?: string };
                messages?: ReadonlyArray<{ id?: string; author?: { id?: string } }> }): void => {
                if (!thread.id) {
                    return;
                }
                const messages: ReadonlyArray<{ id?: string; author?: { id?: string } }> = thread.messages ?? [];
                const authors: Record<string, string> = {};
                messages.forEach((m: { id?: string; author?: { id?: string } }): void => {
                    if (m.id && m.author?.id) {
                        authors[m.id] = m.author.id;
                    }
                });
                next.set(thread.id, {
                    id: thread.id,
                    status: thread.status === 'resolved' ? 'resolved' : 'open',
                    createdById: thread.createdBy?.id ?? authorId,
                    messageIds: messages.map((m: { id?: string; author?: { id?: string } }): string => m.id ?? ''),
                    messageAuthorIds: authors,
                    deleted: !!thread.deletedAt
                });
            });
            // Threads the provider reports as deleted stay known to the guards, but refuse commands.
            const deletedIds: readonly unknown[] = action.data && Array.isArray(action.data['deletedIds']) ? action.data['deletedIds'] : [];
            deletedIds.forEach((id: unknown): void => {
                const known: ThreadIndexEntry | undefined = typeof id === 'string' ? next.get(id) : undefined;
                if (known) {
                    next.set(known.id, Object.assign({}, known, { deleted: true }));
                }
            });
        }
    }
    return next;
}

/**
 * Wraps a PM mark with `commentThread` into an inline decoration. The
 * decoration carries identity and the active/pending state; the host styles
 * the classes.
 *
 * @param {PMEditorState} state Editor state whose doc is walked for comment marks and block attrs.
 * @param {PMMarkType} markType Comment thread mark type used to recognize inline anchors.
 * @param {Map} anchors Current anchor map, used to decide whether block nodes still hold an attached thread.
 * @param {string} activeThreadId Active thread id, or `null` when none is active.
 * @param {Function} stateForId Returns the anchor state (`attached`/`pending`/`dangling`) for a thread id.
 * @param {Function} describedBy Optional resolver mapping a thread id to its `aria-describedby` target.
 * @returns {PMDecorationSet} Decorations highlighting inline anchors and opted-in block nodes.
 */
function buildDecorations(
    state: PMEditorState,
    markType: PMMarkType,
    anchors: ReadonlyMap<string, ThreadAnchor>,
    activeThreadId: string | null,
    stateForId: (threadId: string) => AnchorState,
    describedBy: ((threadId: string) => string | undefined) | undefined
): PMDecorationSet {
    const decos: PMDecoration[] = [];
    state.doc.descendants((node: PMNode, pos: number): false | void => {
        if (!node.isText) {
            return undefined;
        }
        // Overlapping threads put several `commentThread` marks on one text
        // node. Each mark gets its own decoration with a depth, so the shading
        // stacks.
        const threadMarks: PMMark[] = node.marks.filter((m: PMMark): boolean => m.type === markType);
        threadMarks.forEach((mark: PMMark, index: number): void => {
            const raw: unknown = (mark.attrs as Record<string, unknown>)['threadId'];
            if (typeof raw !== 'string' || raw.trim().length === 0) {
                return;
            }
            const threadId: string = raw.trim();
            // A dangling anchor has no thread behind it: no decoration.
            if (stateForId(threadId) === 'dangling') {
                return;
            }
            const classes: string[] = ['e-comment-anchor'];
            if (threadId === activeThreadId) {
                classes.push('e-comment-anchor--active');
            }
            // `pending`: the thread is not known yet (the provider is still loading).
            if (stateForId(threadId) === 'pending') {
                classes.push('e-comment-anchor--pending');
            }
            const attrs: Record<string, string> = {
                class: classes.join(' '),
                'data-comment-depth': String(index + 1)
            };
            const id: string | undefined = describedBy ? describedBy(threadId) : undefined;
            if (id) {
                attrs['aria-describedby'] = id;
            }
            decos.push(PMDecoration.inline(pos, pos + node.nodeSize, attrs));
        });
        return undefined;
    });

    // Block-node halos for opted-in block node types.
    const blockTypes: Set<string> = new Set<string>();
    Object.keys(state.schema.nodes).forEach((nodeName: string): void => {
        // `nodeName` comes from the static schema definition; only node names registered
        // by the schema are valid keys, so this lookup is safe.
        // eslint-disable-next-line security/detect-object-injection
        const nodeType: { spec?: { attrs?: Record<string, unknown> } } | undefined = state.schema.nodes[nodeName];
        const spec: { attrs?: Record<string, unknown> } | undefined =
            nodeType ? (nodeType.spec as { attrs?: Record<string, unknown> }) : undefined;
        if (spec && spec.attrs && Object.prototype.hasOwnProperty.call(spec.attrs, 'commentThreads')) {
            blockTypes.add(nodeName);
        }
    });

    state.doc.descendants((node: PMNode, pos: number): false | void => {
        if (node.isText) {
            return undefined;
        }
        if (!blockTypes.has(node.type.name)) {
            return undefined;
        }
        const raw: unknown = (node.attrs as Record<string, unknown>)['commentThreads'];
        if (typeof raw !== 'string' || raw.trim().length === 0) {
            return undefined;
        }
        const blockIds: string[] = (raw as string).trim().split(/\s+/);
        const hasAttached: boolean = blockIds
            .some((threadId: string): boolean => {
                // The plugin's anchors start as `pending`; whether the thread exists is
                // what the same rule used for the inline highlights decides.
                const anchor: ThreadAnchor | undefined = anchors.get(threadId);
                return anchor !== undefined && stateForId(threadId) === 'attached';
            });
        if (!hasAttached) {
            return undefined;
        }
        const blockClasses: string = activeThreadId !== null && blockIds.indexOf(activeThreadId) !== -1
            ? 'e-comment-block e-comment-block--active'
            : 'e-comment-block';
        decos.push(PMDecoration.node(pos, pos + node.nodeSize, { class: blockClasses }));
        return undefined;
    });

    return PMDecorationSet.create(state.doc, decos);
}

/**
 * Finds the innermost thread id at a given DOM position. Used by
 * `handleClick` to decide which thread the user clicked on.
 *
 * @param {PMEditorState} state Editor state whose doc is searched around `pos`.
 * @param {number} pos Document position clicked by the user.
 * @param {PMMarkType} markType Comment thread mark type used to recognize inline anchors.
 * @returns {string} The innermost thread id covering `pos`, or `null` when none does.
 */
function findThreadAt(
    state: PMEditorState,
    pos: number,
    markType: PMMarkType
): string | null {
    let found: string | null = null;
    state.doc.nodesBetween(pos, pos + 1, (node: PMNode, _nodePos: number): false | void => {
        if (!node.isText) {
            return undefined;
        }
        const marks: readonly PMMark[] = node.marks;
        // Walk in reverse via a copy so the security linter's index-based
        // member-access flag is not triggered; the original array is reused by
        // ProseMirror, so it must not be mutated.
        for (const mark of marks.slice().reverse()) {
            if (mark.type !== markType) {
                continue;
            }
            const raw: unknown = (mark.attrs as Record<string, unknown>)['threadId'];
            if (typeof raw === 'string' && raw.trim().length > 0) {
                found = raw.trim();
                return false;
            }
        }
        return undefined;
    });
    return found;
}

/**
 * Origin of a transaction.
 *
 * Remote/provider/collaboration transactions carry
 * `setMeta('addToHistory', false)` plus a `origin: 'remote'` marker.
 * Every other transaction is local. When an origin classifier is registered (collaboration), its
 * verdict `remote` also makes the transaction remote.
 *
 * @param {PMTransaction} tr Transaction whose `origin` meta is read.
 * @param {string} [classified] Verdict of the registered origin classifier (`remote` or `undo`), if there is one.
 * @returns {string} `'remote'` when the transaction was tagged remote, otherwise `'local'`.
 */
function readOrigin(tr: PMTransaction, classified?: 'remote' | 'undo'): 'local' | 'remote' {
    if (classified === 'remote') {
        return 'remote';
    }
    const meta: unknown = (tr as unknown as { getMeta: (key: string) => unknown }).getMeta('origin');
    return meta === 'remote' ? 'remote' : 'local';
}

/**
 * Identity used by `applyActionsToIndex` when commands do not supply
 * a creator id.
 */
const LOCAL_USER_ID: string = 'local';

/**
 * Creates the comments plugin. Returns `null` when the schema does not
 * declare the `commentThread` mark so a build without the comments
 * extension stays unchanged.
 *
 * @param {object} options Plugin configuration.
 * @param {number} options.fullRebuildThreshold Anchor count above which the tracker fully rebuilds on a single transaction.
 * @param {Function} options.describedBy Optional resolver mapping a thread id to its `aria-describedby` target.
 * @param {Function} options.isLoaded Optional predicate; true once the provider has answered (unknown anchors are then `dangling`, not `pending`).
 * @param {string} options.onPasteDuplicate Policy for pasting content that came from a copy inside the editor (`strip` or `keep`).
 * @param {string} options.pasteExternal Policy for pasting externally sourced content that carries comment marks (`strip` or `keep`).
 * @param {Function} options.isCollaborative Optional predicate; true while a collaborative provider is installed.
 * @param {Function} options.classify Optional lookup of the registered origin classifier's verdict (`remote` or `undo`) for a transaction.
 * @returns {PMPlugin} A configured ProseMirror plugin for the comments extension.
 * @internal
 */
export function createCommentsPlugin(options: {
    readonly fullRebuildThreshold: number;
    readonly describedBy?: (threadId: string) => string | undefined;
    /** True once the provider has answered; unknown anchors are then `dangling`, not `pending`. */
    readonly isLoaded?: () => boolean;
    readonly onPasteDuplicate?: 'strip' | 'keep';
    readonly pasteExternal?: 'strip' | 'keep';
    /** Verdict of the registered origin classifier for a transaction; absent when none is registered. */
    readonly classify?: (tr: PMTransaction) => 'remote' | 'undo' | undefined;
    /** True while a collaborative provider is installed. The shared data then decides which threads are deleted. */
    readonly isCollaborative?: () => boolean;
}): PMPlugin {
    const clipboard: ReturnType<typeof createCommentClipboardProps> = createCommentClipboardProps({
        onPasteDuplicate: options.onPasteDuplicate,
        pasteExternal: options.pasteExternal
    });
    return new PMPlugin<CommentsPluginState>({
        key: commentsPluginKey,
        state: {
            init(_config: unknown, state: PMEditorState): CommentsPluginState {
                const anchors: ReadonlyMap<string, ThreadAnchor> = buildAnchorIndex(state);
                const markType: PMMarkType | null = state.schema.marks['commentThread'] ?? null;
                const decorations: PMDecorationSet = markType
                    ? buildDecorations(state, markType, anchors, null, () => 'pending', options.describedBy)
                    : PMDecorationSet.empty;
                return {
                    anchors,
                    threadIndex: new Map<string, ThreadIndexEntry>(),
                    activeThreadId: null,
                    decorations,
                    delta: emptyDelta('local', false),
                    origin: 'local'
                };
            },
            apply(
                tr: PMTransaction,
                prev: CommentsPluginState,
                _oldState: PMEditorState,
                newState: PMEditorState
            ): CommentsPluginState {
                const classified: 'remote' | 'undo' | undefined = options.classify ? options.classify(tr) : undefined;
                const origin: 'local' | 'remote' = readOrigin(tr, classified);
                const isHistory: boolean = isHistoryTransaction(tr) || classified === 'undo';
                const isAppended: boolean = !!tr.getMeta('appendedTransaction');
                const baseDelta: CommentCommitDelta = isAppended
                    ? prev.delta
                    : emptyDelta(origin, tr.docChanged);

                const markType: PMMarkType | null = newState.schema.marks['commentThread'] ?? null;
                let anchors: ReadonlyMap<string, ThreadAnchor>;
                if (!markType) {
                    anchors = new Map<string, ThreadAnchor>();
                } else if (!tr.docChanged) {
                    anchors = prev.anchors;
                } else if (!tr.mapping.maps.length) {
                    anchors = buildAnchorIndex(newState);
                } else {
                    anchors = mapAnchorIndex(
                        prev.anchors,
                        tr.mapping,
                        newState,
                        { fullRebuildThreshold: options.fullRebuildThreshold }
                    );
                }

                const actions: readonly CommentMutation[] = readActions(tr);
                const threadIndex: ReadonlyMap<string, ThreadIndexEntry> = actions.length > 0
                    ? applyActionsToIndex(prev.threadIndex, actions, LOCAL_USER_ID)
                    : prev.threadIndex;

                // Active thread: an explicit select/clear wins. Otherwise a
                // selection move or edit that leaves the thread's range
                // deactivates it, so the highlight and the panel clear together.
                const selectThreadId: string | null | undefined = readSelectClick(tr);
                let activeThreadId: string | null = prev.activeThreadId;
                if (selectThreadId !== undefined) {
                    activeThreadId = selectThreadId;
                } else if (tr.selectionSet && !tr.docChanged && selectedNodeThread(newState) !== null) {
                    activeThreadId = selectedNodeThread(newState);
                } else if (
                    activeThreadId !== null
                    && (tr.selectionSet || tr.docChanged)
                    && !selectionInsideThread(newState, anchors.get(activeThreadId))
                ) {
                    activeThreadId = null;
                }

                let threadIndexNext: ReadonlyMap<string, ThreadIndexEntry> = threadIndex;
                // An undo does not bring back a thread that the shared data says is deleted.
                if (isHistory && !(options.isCollaborative && options.isCollaborative())) {
                    const revived: Map<string, ThreadIndexEntry> = new Map<string, ThreadIndexEntry>(threadIndex);
                    anchors.forEach((_anchor: ThreadAnchor, id: string): void => {
                        const entry: ThreadIndexEntry | undefined = revived.get(id);
                        if (entry && entry.deleted) {
                            revived.set(id, Object.assign({}, entry, { deleted: false }));
                        }
                    });
                    threadIndexNext = revived;
                }

                const stateChanges: {
                    orphaned: readonly string[];
                    reattached: readonly string[];
                    undone: readonly string[];
                    restored: readonly string[];
                    dangling: readonly string[];
                } = detectStateChanges(prev.anchors, anchors, isHistory);

                const anchorsChanged: string[] = [];
                anchors.forEach((nextAnchor: ThreadAnchor, id: string): void => {
                    const before: ThreadAnchor | undefined = prev.anchors.get(id);
                    if (!before) {
                        anchorsChanged.push(id);
                        return;
                    }
                    if (before.segments.length !== nextAnchor.segments.length) {
                        anchorsChanged.push(id);
                        return;
                    }
                    const nextSegments: readonly AnchorSegment[] = nextAnchor.segments;
                    for (let i: number = 0; i < before.segments.length; i++) {
                        // `i` is a tight numeric loop counter; both segments are
                        // immutable AnchorSegment records held by the editor.
                        // eslint-disable-next-line security/detect-object-injection
                        const beforeSeg: AnchorSegment = before.segments[i];
                        // `i` is a tight numeric loop counter; length matches
                        // above so this index is in range.
                        // eslint-disable-next-line security/detect-object-injection
                        const nextSeg: AnchorSegment = nextSegments[i];
                        if (segmentKey(beforeSeg) !== segmentKey(nextSeg)) {
                            anchorsChanged.push(id);
                            return;
                        }
                    }
                });

                const delta: CommentCommitDelta = {
                    origin: baseDelta.origin,
                    isHistory: baseDelta.isHistory || isHistory,
                    docChanged: baseDelta.docChanged || tr.docChanged,
                    actions: baseDelta.actions.concat(actions),
                    anchorsChanged: Array.from(new Set(baseDelta.anchorsChanged.concat(anchorsChanged))),
                    orphaned: Array.from(new Set(baseDelta.orphaned.concat(stateChanges.orphaned))),
                    reattached: Array.from(new Set(baseDelta.reattached.concat(stateChanges.reattached))),
                    undone: Array.from(new Set(baseDelta.undone.concat(stateChanges.undone))),
                    restored: Array.from(new Set(baseDelta.restored.concat(stateChanges.restored))),
                    dangling: Array.from(new Set(baseDelta.dangling.concat(stateChanges.dangling))),
                    snapshot: snapshotOf({
                        anchors,
                        threadIndex,
                        activeThreadId,
                        decorations: prev.decorations,
                        delta: baseDelta,
                        origin
                    })
                };

                const decorations: PMDecorationSet = markType
                    ? buildDecorations(
                        newState,
                        markType,
                        anchors,
                        activeThreadId,
                        (id: string): AnchorState => {
                            const entry: ThreadIndexEntry | undefined = threadIndexNext.get(id);
                            if (entry) {
                                // A deleted thread keeps no highlight; its anchor, if any, is a leftover.
                                return entry.deleted ? 'dangling' : 'attached';
                            }
                            return options.isLoaded && options.isLoaded() ? 'dangling' : 'pending';
                        },
                        options.describedBy
                    )
                    : PMDecorationSet.empty;

                return {
                    anchors,
                    threadIndex: threadIndexNext,
                    activeThreadId,
                    decorations,
                    delta,
                    origin
                };
            }
        },
        // In collaborative mode a thread that was just created or deleted has its own undo group (the command
        // marked its transaction with `markUndoBoundary`). Close the group here, so text typed next is a separate
        // undo step. The root transaction is the trigger, so one plugin is enough.
        appendTransaction(transactions: readonly PMTransaction[], _old: PMEditorState, state: PMEditorState): PMTransaction | null {
            if (!options.isCollaborative || !options.isCollaborative()) {
                return null;
            }
            const changed: boolean = transactions.some((tr: PMTransaction): boolean => {
                const meta: { type?: string } | undefined = tr.getMeta(COMMENT_META_KEY) as { type?: string } | undefined;
                return !!meta && (meta.type === 'threadCreated' || meta.type === 'threadDeleted');
            });
            return changed ? markUndoClose(state.tr) : null;
        },
        props: {
            transformPasted: clipboard.transformPasted,
            handleDOMEvents: clipboard.handleDOMEvents,
            decorations(state: PMEditorState): PMDecorationSet {
                const pluginState: CommentsPluginState | undefined = commentsPluginKey.getState(state);
                return pluginState ? pluginState.decorations : PMDecorationSet.empty;
            },
            handleClick(
                view: PMEditorView,
                pos: number,
                event: MouseEvent
            ): boolean {
                // Use a global MouseEvent; prosemirror's handleClick prop expects the DOM event.
                const state: PMEditorState = view.state;
                const markType: PMMarkType | null = state.schema.marks['commentThread'] ?? null;
                if (!markType) {
                    return false;
                }
                const threadId: string | null = findThreadAt(state, pos, markType);
                if (threadId === null) {
                    return false;
                }
                const tr: PMTransaction = state.tr.setMeta(COMMENT_SELECT_THREAD_KEY, { threadId });
                view.dispatch(tr);
                // Returning false keeps PM's cursor placement, so the host's
                // NodeView (e.g. image resize) still receives the click.
                event.preventDefault();
                return false;
            }
        }
    });
}

/**
 * Helper used by the anchor-changed comparison. Two segments are equal
 * when their kind and bounds match.
 *
 * @param {object} segment Anchor segment whose identity is encoded.
 * @returns {string} `inline:from-to` for inline segments or `block:pos-nodeType` for block segments.
 */
function segmentKey(segment: AnchorSegment): string {
    if (segment.kind === 'inline') {
        return `inline:${segment.from}-${segment.to}`;
    }
    return `block:${segment.pos}-${segment.nodeType}`;
}
