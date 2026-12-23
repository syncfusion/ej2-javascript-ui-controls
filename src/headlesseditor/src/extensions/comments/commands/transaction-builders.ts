/**
 * Transaction builders.
 *
 * Every comment command builds exactly one PM transaction. The
 * `IntegrationManager.dispatch()` runs the plugin's `apply` once for
 * the root transaction; `DispatchRecorder` enforces the one-transaction
 * rule.
 *
 * The builders take the PM types from `pm/pm-guard` and the
 * PM-free inputs from the command payload. They produce a transaction
 * tagged with `COMMENT_META_KEY` so the plugin's `apply` can read the
 * action without touching the store.
 */

import type {
    PMEditorState,
    PMMark,
    PMMarkType,
    PMNode,
    PMNodeType,
    PMResolvedPos,
    PMTransaction
} from '../../../pm/pm-guard';
import { NodeSelection, TextSelection } from '../../../pm/pm-guard';
import { COMMENT_META_KEY, COMMENT_SELECT_THREAD_KEY } from '../adapters/comments-plugin';
import type { CommentAuthor, CommentContent, CommentMessage } from '../models/thread';

/**
 * Reads the `commentThread` mark type from the schema, throwing a
 * descriptive error if the extension is not registered.
 *
 * @param {object} state Editor state whose schema is scanned for the mark.
 * @returns {object} The registered `commentThread` mark type.
 */
function getCommentThreadMarkType(state: PMEditorState): PMMarkType {
    const markType: PMMarkType | undefined = state.schema.marks['commentThread'] as PMMarkType | undefined;
    if (!markType) {
        throw new Error('commentsExtension is not registered: commentThread mark is missing.');
    }
    return markType;
}

/**
 * Returns the type names that carry the `commentThreads` block attribute.
 *
 * @param {object} state Editor state whose schema node specs are scanned.
 * @returns {Set} The names of every node type declaring the `commentThreads` attribute.
 */
function getCommentThreadsBlockTypes(state: PMEditorState): ReadonlySet<string> {
    const types: Set<string> = new Set<string>();
    Object.keys(state.schema.nodes).forEach((name: string): void => {
        // `name` comes from the static schema definition; only node names registered
        // by the schema are valid keys, so this lookup is safe.
        // eslint-disable-next-line security/detect-object-injection
        const nodeType: PMNodeType | undefined = state.schema.nodes[name];
        if (!nodeType) {
            return;
        }
        const spec: { attrs?: Record<string, unknown> } | undefined = nodeType.spec as { attrs?: Record<string, unknown> };
        if (spec && spec.attrs && Object.prototype.hasOwnProperty.call(spec.attrs, 'commentThreads')) {
            types.add(name);
        }
    });
    return types;
}

/**
 * Reads or initialises the `commentThreads` block attribute on `node`.
 *
 * @param {object} node Node whose `commentThreads` attribute is read.
 * @returns {string} The trimmed attribute value, or `''` when missing or not a string.
 */
function readBlockAttr(node: PMNode): string {
    const raw: unknown = node.attrs['commentThreads'];
    return typeof raw === 'string' ? raw.trim() : '';
}

/**
 * Splits a normalised comment-thread list into a Set for dedup.
 *
 * @param {string} value Whitespace-separated thread ids.
 * @returns {Set} The non-empty, trimmed ids as a Set.
 */
function parseThreadIds(value: string): Set<string> {
    const out: Set<string> = new Set<string>();
    value.split(/\s+/).forEach((part: string): void => {
        const trimmed: string = part.trim();
        if (trimmed.length > 0) {
            out.add(trimmed);
        }
    });
    return out;
}

/**
 * Joins a Set into the canonical space-separated form.
 *
 * @param {Set} ids Thread ids to join; sorted lexicographically.
 * @returns {string} The canonical space-separated string (empty when the set is empty).
 */
function formatThreadIds(ids: Set<string>): string {
    return Array.from(ids).sort().join(' ');
}

/**
 * Builds a `setThread` transaction: one inline mark on the current
 * selection (or one block-attribute entry on the parent block for a
 * document thread), tagged with the `threadCreated` action.
 *
 * The builder is pure: it does not call the store, the provider, or the
 * EventBus. `apply` reads `COMMENT_META_KEY` after the transaction is
 * dispatched.
 *
 * @param {object} args Builder inputs.
 * @param {object} args.state Editor state the transaction is derived from.
 * @param {string} args.threadId Id of the thread the mark/attribute carries.
 * @param {string} args.rootCommentId Id given to the root comment message.
 * @param {object} args.content Content of the root comment message.
 * @param {object} args.author Author of the root comment message.
 * @param {string} args.documentId The document the thread belongs to.
 * @returns {object} A transaction carrying the anchor plus the `threadCreated` meta.
 * @internal
 */
export function buildCommentThreadTransaction(args: {
    readonly state: PMEditorState;
    readonly threadId: string;
    readonly rootCommentId: string;
    readonly content: CommentContent;
    readonly author: CommentAuthor;
    /** The document the thread belongs to; providers store and load threads by it. */
    readonly documentId?: string;
}): PMTransaction {
    const { state, threadId, rootCommentId, content, author } = args;
    const tr: PMTransaction = state.tr;
    const action: { type: string; threadId: string; data: { thread: import('../models/thread').CommentThread } } = {
        type: 'threadCreated',
        threadId,
        data: {
            thread: buildThreadRecord({
                threadId,
                rootCommentId,
                content,
                author,
                documentId: args.documentId ?? '',
                createdAt: new Date().toISOString()
            })
        }
    };
    tr.setMeta(COMMENT_META_KEY, action);

    // Nodes that cannot hold a text highlight anchor through the block attribute.
    const attrTypes: ReadonlySet<string> = getCommentThreadsBlockTypes(state);
    const addToAttribute: (pos: number, node: PMNode) => void = (pos: number, node: PMNode): void => {
        const ids: Set<string> = parseThreadIds(readBlockAttr(node));
        ids.add(threadId);
        tr.setNodeMarkup(pos, undefined, Object.assign({}, node.attrs, { commentThreads: formatThreadIds(ids) }), node.marks);
    };
    if (state.selection instanceof NodeSelection) {
        const nodePos: number = state.selection.from;
        const node: PMNode | null = state.doc.nodeAt(nodePos);
        if (node && attrTypes.has(node.type.name)) {
            addToAttribute(nodePos, node);
            return tr;
        }
    }

    const selectionEmpty: boolean = state.selection.empty;
    const markType: PMMarkType = getCommentThreadMarkType(state);
    const mark: PMMark = markType.create({ threadId });
    if (selectionEmpty) {
        // No selection. Store the mark so the next typed character inherits it.
        tr.setStoredMarks([mark]);
        return tr;
    }
    const from: number = state.selection.from;
    const to: number = state.selection.to;
    tr.addMark(from, to, mark);
    // Textblocks that forbid marks (code blocks) and inline atoms inside the range get the attribute.
    state.doc.nodesBetween(from, to, (node: PMNode, pos: number): void => {
        const refusesMark: boolean = node.isTextblock && !node.type.allowsMarkType(markType);
        if ((refusesMark || (node.isInline && !node.isText)) && attrTypes.has(node.type.name)) {
            addToAttribute(pos, node);
        }
    });
    return tr;
}

/**
 * Builds a meta-only transaction that records a non-document mutation:
 * resolve, reopen, delete, restore.
 *
 * @param {object} args Builder inputs.
 * @param {object} args.state Editor state the transaction is derived from.
 * @param {string} args.threadId Id of the thread the action applies to.
 * @param {string} args.action Mutation name the plugin turns into a commit-delta action.
 * @param {object} args.author Author recorded with the action, when the host has a user. Every action also carries `at`, the time it was built.
 * @param {object} args.message Reply payload for `commentCreated`.
 * @param {string} args.messageId Message the action targets, for edit and delete.
 * @param {object} args.content New content for the action, for edit.
 * @param {unknown[]} args.threads Threads carried by `threadsLoaded`.
 * @returns {object} A transaction carrying only the action meta.
 * @internal
 */
export function buildCommentMetaTransaction(args: {
    readonly state: PMEditorState;
    readonly threadId: string;
    readonly action:
    | 'threadResolved'
    | 'threadReopened'
    | 'threadDeleted'
    | 'threadRestored'
    | 'commentCreated'
    | 'commentUpdated'
    | 'commentDeleted';
    readonly author?: CommentAuthor;
    /** Reply payload for `commentCreated`. */
    readonly message?: CommentMessage;
    /** Message-level edit/delete payload: which message, and the new content. */
    readonly messageId?: string;
    readonly content?: CommentContent;
    /** Threads carried by `threadsLoaded`. */
    readonly threads?: readonly unknown[];
}): PMTransaction {
    const tr: PMTransaction = args.state.tr;
    const data: Record<string, unknown> = {};
    // Every action carries its own time, so the store reducer never reads the clock (see `CommentStore.stamp`).
    data['at'] = new Date().toISOString();
    if (args.author) {
        data['author'] = args.author;
    }
    if (args.message) {
        data['message'] = args.message;
    }
    if (args.messageId) {
        data['messageId'] = args.messageId;
    }
    if (args.content) {
        data['content'] = args.content;
    }
    if (args.threads) {
        data['threads'] = args.threads;
    }
    tr.setMeta(COMMENT_META_KEY, {
        type: args.action,
        threadId: args.threadId,
        data: Object.keys(data).length > 0 ? data : undefined
    });
    return tr;
}

/**
 * Builds a meta-only `selectThread` transaction. When
 * `setSelection` is true, the editor's selection is set to the first
 * anchor segment of the thread.
 *
 * @param {object} args Builder inputs.
 * @param {object} args.state Editor state the transaction is derived from.
 * @param {string} args.threadId Thread to activate; an empty id clears the active thread.
 * @param {boolean} args.setSelection Whether the editor selection also moves to the first segment.
 * @param {number} args.firstSegmentFrom Start of the first anchor segment.
 * @param {number} args.firstSegmentTo End of the first anchor segment.
 * @returns {object} A transaction carrying the select-thread meta and, optionally, a selection.
 * @internal
 */
export function buildSelectThreadTransaction(args: {
    readonly state: PMEditorState;
    readonly threadId: string;
    readonly setSelection: boolean;
    readonly firstSegmentFrom?: number;
    readonly firstSegmentTo?: number;
}): PMTransaction {
    const tr: PMTransaction = args.state.tr;
    // An empty id clears the active thread (see `unselectThread`).
    tr.setMeta(COMMENT_SELECT_THREAD_KEY, { threadId: args.threadId.length > 0 ? args.threadId : null });
    if (args.setSelection && typeof args.firstSegmentFrom === 'number' && typeof args.firstSegmentTo === 'number') {
        // A block anchor (image, ...) spans exactly one node: select the node itself.
        const target: PMNode | null = tr.doc.nodeAt(args.firstSegmentFrom);
        if (target && !target.isText && args.firstSegmentFrom + target.nodeSize === args.firstSegmentTo
            && NodeSelection.isSelectable(target)) {
            tr.setSelection(NodeSelection.create(tr.doc, args.firstSegmentFrom));
        } else {
            tr.setSelection(TextSelection.create(tr.doc, args.firstSegmentFrom, args.firstSegmentTo));
        }
    }
    return tr;
}

/**
 * Builds a meta-only `threadsLoaded` transaction that hydrates the
 * plugin's thread index from a provider load.
 *
 * @param {object} args Builder inputs.
 * @param {object} args.state Editor state the transaction is derived from.
 * @param {string[]} args.threadIds Ids of every thread the provider returned.
 * @param {unknown[]} args.threads The provider thread records themselves.
 * @param {string} args.activeThreadId Thread to activate after the load, or `null`.
 * @param {string[]} args.deletedIds Ids of threads that the provider reports as deleted.
 * @returns {object} A transaction carrying the `threadsLoaded` meta.
 * @internal
 */
export function buildThreadsLoadedTransaction(args: {
    readonly state: PMEditorState;
    readonly threadIds: readonly string[];
    readonly threads?: readonly unknown[];
    readonly activeThreadId?: string | null;
    readonly deletedIds?: readonly string[];
}): PMTransaction {
    const tr: PMTransaction = args.state.tr;
    tr.setMeta(COMMENT_META_KEY, {
        type: 'threadsLoaded',
        threadId: '',
        data: {
            threadIds: args.threadIds,
            threads: args.threads ?? [],
            deletedIds: args.deletedIds ?? [],
            activeThreadId: args.activeThreadId ?? null
        }
    });
    return tr;
}

/**
 * Wraps a transaction with `addToHistory: false` when the action is not
 * expected to land in PM's undo stack.
 *
 * `setThread` is the only command that lands in history today; the rest
 * (`resolveThread`, `reopenThread`, `removeThread`, `deleteThread`,
 * `selectThread`) are excluded.
 *
 * @param {object} args Builder inputs.
 * @param {object} args.tr Transaction to tag when it must stay out of history.
 * @param {boolean} args.recordInHistory Whether the transaction belongs in PM's undo stack.
 * @returns {object} The same transaction, tagged with `addToHistory: false` when excluded.
 * @internal
 */
export function wrapCommentTransaction(args: {
    readonly tr: PMTransaction;
    readonly recordInHistory: boolean;
}): PMTransaction {
    if (args.recordInHistory) {
        return args.tr;
    }
    args.tr.setMeta('addToHistory', false);
    return args.tr;
}

/**
 * Builds a minimal `CommentThread` record from the setThread payload.
 *
 * Returns a thread with one message (the root) and `version: 1`. The root
 * comment id comes from the options' id generator, so it is overridable.
 *
 * @param {object} args Builder inputs.
 * @param {string} args.threadId Id of the thread record.
 * @param {string} args.rootCommentId Id given to the root comment message.
 * @param {object} args.content Content of the root comment message.
 * @param {object} args.author Author of the root comment message.
 * @param {string} args.documentId The document the thread belongs to.
 * @param {string} args.createdAt ISO timestamp shared by `createdAt` and `updatedAt`.
 * @returns {object} A thread record holding one message and `version: 1`.
 */
function buildThreadRecord(args: {
    readonly threadId: string;
    readonly rootCommentId: string;
    readonly content: CommentContent;
    readonly author: CommentAuthor;
    readonly documentId: string;
    readonly createdAt: string;
}): import('../models/thread').CommentThread {
    const rootMessage: import('../models/thread').CommentMessage = {
        id: args.rootCommentId,
        threadId: args.threadId,
        author: args.author,
        content: args.content,
        createdAt: args.createdAt
    };
    const record: import('../models/thread').CommentThread = {
        id: args.threadId,
        documentId: args.documentId,
        anchorKind: 'content',
        status: 'open',
        createdBy: args.author,
        createdAt: args.createdAt,
        updatedAt: args.createdAt,
        messages: [rootMessage],
        version: 1
    };
    return record;
}

/**
 * Builds a transaction that removes the `commentThread` mark and the
 * block-attribute entry for one thread (`deleteThread`).
 *
 * @param {object} args Builder inputs.
 * @param {object} args.state Editor state the transaction is derived from.
 * @param {string} args.threadId Id of the thread whose anchors are removed.
 * @param {object} args.meta Optional action meta attached to the transaction.
 * @returns {object} A transaction with the thread's marks and attribute entries stripped.
 * @internal
 */
export function buildRemoveAnchorsTransaction(args: {
    readonly state: PMEditorState;
    readonly threadId: string;
    readonly meta?: Record<string, unknown>;
}): PMTransaction {
    const { state, threadId } = args;
    const tr: PMTransaction = state.tr;
    const markType: PMMarkType | undefined = state.schema.marks['commentThread'] as PMMarkType | undefined;
    state.doc.descendants((node: PMNode, pos: number): void => {
        if (node.isText) {
            if (markType && node.marks.some((m: PMMark): boolean => m.type === markType && m.attrs['threadId'] === threadId)) {
                tr.removeMark(pos, pos + node.nodeSize, markType.create({ threadId }));
            }
            return;
        }
        const raw: unknown = node.attrs['commentThreads'];
        if (typeof raw === 'string' && parseThreadIds(raw).has(threadId)) {
            const ids: Set<string> = parseThreadIds(raw);
            ids.delete(threadId);
            tr.setNodeMarkup(pos, undefined, Object.assign({}, node.attrs, { commentThreads: formatThreadIds(ids) }));
        }
    });
    if (args.meta) {
        tr.setMeta(COMMENT_META_KEY, args.meta);
    }
    return tr;
}

/**
 * Builds the transaction that puts saved anchors back into a document that was not
 * persisted. Each saved inline range is re-applied where the saved text still sits
 * (at the saved position, else its first occurrence); a block anchor is re-applied
 * to a node of the same type at the saved position. A thread whose content is gone
 * gets nothing and stays orphaned. Not recorded in history.
 *
 * @param {object} args Builder inputs.
 * @param {object} args.state Editor state the transaction is derived from.
 * @param {object[]} args.threads Saved threads with their persisted `data.anchor` payload.
 * @returns {object} A transaction carrying the restored anchors, or `null` when nothing changed.
 * @internal
 */
export function buildRestoreAnchorsTransaction(args: {
    readonly state: PMEditorState;
    readonly threads: ReadonlyArray<{ readonly id: string; readonly data?: Readonly<Record<string, unknown>> }>;
}): PMTransaction | null {
    const { state } = args;
    const tr: PMTransaction = state.tr;
    const markType: PMMarkType = getCommentThreadMarkType(state);
    const attrTypes: ReadonlySet<string> = getCommentThreadsBlockTypes(state);
    const present: Set<string> = new Set<string>();
    state.doc.descendants((node: PMNode): void => {
        node.marks.forEach((m: PMMark): void => { if (m.type === markType) { present.add(String(m.attrs['threadId'])); } });
        parseThreadIds(readBlockAttr(node)).forEach((id: string) => present.add(id));
    });
    const find: (text: string, near: number) => number = (text: string, near: number): number => {
        if (text.length > 0 && near >= 0 && near + text.length <= state.doc.content.size
            && state.doc.textBetween(near, near + text.length, '\n', '\n') === text) {
            return near;
        }
        let found: number = -1;
        state.doc.descendants((node: PMNode, pos: number): boolean => {
            if (found >= 0 || !node.isTextblock) { return found < 0; }
            const at: number = node.textContent.indexOf(text);
            if (at >= 0 && text.length > 0) { found = pos + 1 + at; }
            return false;
        });
        return found;
    };
    let changed: boolean = false;
    args.threads.forEach((thread: { readonly id: string; readonly data?: Readonly<Record<string, unknown>> }): void => {
        const saved: Array<Record<string, unknown>> | undefined =
            (thread.data?.['anchor'] as { segments?: Array<Record<string, unknown>> } | undefined)?.segments;
        if (!Array.isArray(saved) || present.has(thread.id)) {
            return;
        }
        saved.forEach((seg: Record<string, unknown>): void => {
            if (seg['kind'] === 'inline') {
                const text: string = String(seg['text'] ?? '');
                const from: number = find(text, Number(seg['from']));
                if (from >= 0) {
                    tr.addMark(from, from + text.length, markType.create({ threadId: thread.id }));
                    changed = true;
                }
            } else if (seg['kind'] === 'block') {
                const pos: number = Number(seg['pos']);
                const node: PMNode | null = pos >= 0 && pos < state.doc.content.size ? state.doc.nodeAt(pos) : null;
                if (node && node.type.name === seg['nodeType'] && attrTypes.has(node.type.name)
                    && !sameSavedNode(node, seg['node'])) {
                    // A different node of the same type sits there: do not tag it, restore the saved one.
                } else if (node && node.type.name === seg['nodeType'] && attrTypes.has(node.type.name)) {
                    const ids: Set<string> = parseThreadIds(readBlockAttr(node));
                    ids.add(thread.id);
                    tr.setNodeMarkup(pos, undefined, Object.assign({}, node.attrs, { commentThreads: formatThreadIds(ids) }), node.marks);
                    changed = true;
                    return;
                }
                // The node is not in the document (the document is not persisted): put the saved one back.
                const restored: PMNode | null = nodeFromSaved(state, seg['node'], thread.id, attrTypes);
                if (restored) {
                    const at: number = insertionPoint(tr.doc, pos, restored);
                    if (at >= 0) {
                        tr.insert(at, restored);
                        changed = true;
                    }
                }
            }
        });
    });
    if (!changed) {
        return null;
    }
    tr.setMeta('addToHistory', false);
    tr.setMeta('origin', 'remote');
    return tr;
}

/**
 * True when `node` is the node that was saved (same type and same non-comment attributes).
 *
 * @param {object} node Node currently at the saved position.
 * @param {unknown} saved Serialized node as it was persisted.
 * @returns {boolean} `true` when the node still matches the saved one, or when nothing was saved.
 */
function sameSavedNode(node: PMNode, saved: unknown): boolean {
    if (!saved || typeof saved !== 'object') {
        return true;
    }
    const attrs: Record<string, unknown> = ((saved as { attrs?: Record<string, unknown> }).attrs) ?? {};
    // `name` comes from `Object.keys` of the saved record, so it is always a key of
    // `attrs`; this is a read-only comparison, not a write, and no untrusted input reaches it.
    return Object.keys(attrs).every((name: string): boolean =>
        // eslint-disable-next-line security/detect-object-injection
        name === 'commentThreads' || JSON.stringify(node.attrs[name]) === JSON.stringify(attrs[name]));
}

/**
 * Rebuilds a saved node and tags it with the thread. Null when it is not saved or no longer valid.
 *
 * @param {object} state Editor state whose schema rebuilds the node.
 * @param {unknown} saved Serialized node as it was persisted.
 * @param {string} threadId Id of the thread the rebuilt node is tagged with.
 * @param {Set} attrTypes Node types that may carry the `commentThreads` attribute.
 * @returns {object} The rebuilt node carrying the thread id, or `null` when it cannot be restored.
 */
function nodeFromSaved(state: PMEditorState, saved: unknown, threadId: string, attrTypes: ReadonlySet<string>): PMNode | null {
    if (!saved || typeof saved !== 'object') {
        return null;
    }
    try {
        const node: PMNode = state.schema.nodeFromJSON(saved as Record<string, unknown>);
        if (!attrTypes.has(node.type.name)) {
            return null;
        }
        return node.type.create(Object.assign({}, node.attrs, { commentThreads: threadId }), node.content, node.marks);
    } catch {
        return null;
    }
}

/**
 * Where `node` can go at or after `pos`: the saved spot when it fits, else the next top-level boundary. -1 when nowhere.
 *
 * @param {object} doc Document the node is inserted into.
 * @param {number} pos Saved position the search starts from.
 * @param {object} node Node to insert.
 * @returns {number} The insertion position, or `-1` when the node fits nowhere.
 */
function insertionPoint(doc: PMNode, pos: number, node: PMNode): number {
    const clamped: number = Math.max(0, Math.min(pos, doc.content.size));
    const fits: (at: number) => boolean = (at: number): boolean => {
        const $at: PMResolvedPos = doc.resolve(at);
        return $at.parent.canReplaceWith($at.index(), $at.index(), node.type);
    };
    if (fits(clamped)) {
        return clamped;
    }
    let boundary: number = 0;
    for (let i: number = 0; i < doc.childCount; i++) {
        boundary += doc.child(i).nodeSize;
        if (boundary >= clamped) {
            break;
        }
    }
    return node.isInline ? -1 : (fits(boundary) ? boundary : -1);
}
