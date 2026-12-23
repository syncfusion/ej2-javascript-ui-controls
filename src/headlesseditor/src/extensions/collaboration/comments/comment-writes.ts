/**
 * Writes of collaborative comments.
 *
 * Every operation has two phases. Phase 1 builds and validates plain data and may throw: nothing has
 * reached the shared document. Phase 2 only calls Yjs with that data. A Yjs transaction does not roll
 * back when its callback throws, so each operation is a list of independent "ensure" steps: a step
 * writes only what is missing, and repeating the whole operation after a partial run repairs the rest
 * without duplicating a record or a message.
 *
 * @hidden
 */
import type { CommentMessage, CommentThread } from '../../comments/models/thread';
import type { CommentMaps, SharedMap } from './comment-records';
import { SCHEMA_KEY, SUPPORTED_SCHEMA_VERSION } from './comment-records';
import type { StoredMessage, StoredThreadRecord } from './comment-projection';

/**
 * What a write needs from the provider.
 *
 * @hidden
 */
export interface WriteContext {
    /** The consumer's `Y.Map` and `Y.Array` constructors. */
    readonly yjs: { Map: new () => any; Array: new () => any };
    /** The shared document. */
    readonly doc: { transact(run: () => void, origin?: unknown): void };
    /** The two shared maps. */
    readonly maps: CommentMaps;
    /** Called before each write step with the step name. Tests use it to inject a failure after a step. */
    readonly step: (name: string) => void;
}

/**
 * Raised for a write that cannot be made: an unknown thread, a deleted thread or a malformed payload.
 *
 * @param {string} message What is wrong.
 * @returns {Error} The error to throw.
 * @hidden
 */
export function writeError(message: string): Error {
    return new Error('[headless-editor] collaborative comments: ' + message);
}

/**
 * Turns a message of Comments into the stored shape.
 *
 * @param {CommentMessage} message The message.
 * @param {boolean} root Whether it is the root message of its thread.
 * @returns {StoredMessage} The stored message.
 * @hidden
 */
function storeMessage(message: CommentMessage, root: boolean): StoredMessage {
    if (!message || typeof message.id !== 'string' || message.id.length === 0 || !message.content || !message.author) {
        throw writeError('a message needs an id, an author and content.');
    }
    const stored: StoredMessage = {
        id: message.id,
        author: message.author,
        createdAt: message.createdAt,
        root,
        content: { format: message.content.format, value: message.content.value }
    };
    if (message.updatedAt) {
        stored.content.updatedAt = message.updatedAt;
    }
    if (message.deletedAt) {
        stored.deletedAt = message.deletedAt;
    }
    if (message.data) {
        stored.data = message.data as Record<string, unknown>;
    }
    return stored;
}

/**
 * Turns a thread of Comments into the stored record (phase 1 of `createThread`).
 *
 * @param {CommentThread} thread The thread to create. Its first message is the root.
 * @returns {StoredThreadRecord} The plain record to write.
 * @hidden
 */
export function buildRecord(thread: CommentThread): StoredThreadRecord {
    if (!thread || typeof thread.id !== 'string' || thread.id.length === 0 || !thread.messages || thread.messages.length === 0) {
        throw writeError('a thread needs an id and a root message.');
    }
    const record: StoredThreadRecord = {
        id: thread.id,
        createdBy: thread.createdBy,
        createdAt: thread.createdAt,
        state: { status: 'open', at: thread.createdAt },
        messages: [storeMessage(thread.messages[0], true)]
    };
    if (thread.data) {
        record.data = thread.data as Record<string, unknown>;
    }
    return record;
}

/**
 * Builds the shared `Y.Map` of a message. The map is complete before it is inserted, so a message
 * appears in one piece.
 *
 * @param {WriteContext} context The write context.
 * @param {StoredMessage} message The plain message.
 * @returns {any} The `Y.Map`.
 */
function messageMap(context: WriteContext, message: StoredMessage): any {
    const map: any = new context.yjs.Map();
    map.set('id', message.id);
    map.set('author', message.author);
    map.set('createdAt', message.createdAt);
    map.set('root', message.root);
    map.set('content', message.content);
    if (message.deletedAt) {
        map.set('deletedAt', message.deletedAt);
    }
    if (message.data) {
        map.set('data', message.data);
    }
    return map;
}

/**
 * Finds the shared record of a thread.
 *
 * @param {WriteContext} context The write context.
 * @param {string} threadId The thread id.
 * @returns {any} The record `Y.Map`.
 * @throws {Error} When the thread has no record or is deleted.
 */
function liveRecord(context: WriteContext, threadId: string): any {
    const record: any = context.maps.records.get(threadId);
    if (!record || typeof record.get !== 'function') {
        throw writeError('thread "' + threadId + '" does not exist.');
    }
    if (context.maps.life.has('del:' + threadId)) {
        throw writeError('thread "' + threadId + '" is deleted.');
    }
    return record;
}

/**
 * Finds the shared map of a message inside a record.
 *
 * @param {any} record The record `Y.Map`.
 * @param {string} messageId The message id.
 * @returns {any} The message `Y.Map`, or `undefined`. When two entries share an id the first one counts.
 */
function findMessage(record: any, messageId: string): any {
    return (record.get('messages').toArray() as any[]).filter((entry: any): boolean => entry.get('id') === messageId)[0];
}

/**
 * Writes a new thread: the schema marker, the record with its root message, and the `live:` flag.
 * Each step writes only what is missing.
 *
 * @param {WriteContext} context The write context.
 * @param {CommentThread} thread The thread to create.
 * @param {unknown} origin The origin of the transaction. The undo manager tracks it.
 * @returns {void} Nothing.
 * @hidden
 */
export function ensureThread(context: WriteContext, thread: CommentThread, origin: unknown): void {
    const record: StoredThreadRecord = buildRecord(thread);
    const { records, life } = context.maps;
    context.doc.transact((): void => {
        context.step('schema');
        if (records.get(SCHEMA_KEY) === undefined) {
            records.set(SCHEMA_KEY, SUPPORTED_SCHEMA_VERSION);
        }
        context.step('record');
        if (!records.has(record.id)) {
            const map: any = new context.yjs.Map();
            map.set('id', record.id);
            map.set('createdBy', record.createdBy);
            map.set('createdAt', record.createdAt);
            if (record.data) {
                map.set('data', record.data);
            }
            map.set('state', record.state);
            const messages: any = new context.yjs.Array();
            messages.push(record.messages.map((message: StoredMessage): any => messageMap(context, message)));
            map.set('messages', messages);
            records.set(record.id, map);
        }
        context.step('live');
        if (!life.has('live:' + record.id)) {
            life.set('live:' + record.id, true);
        }
    }, origin);
}

/**
 * Appends a reply. A message that is already there (same id) is not added again.
 *
 * @param {WriteContext} context The write context.
 * @param {string} threadId The thread id.
 * @param {CommentMessage} message The reply.
 * @param {unknown} origin The origin of the transaction.
 * @returns {void} Nothing.
 * @hidden
 */
export function ensureMessage(context: WriteContext, threadId: string, message: CommentMessage, origin: unknown): void {
    const stored: StoredMessage = storeMessage(message, false);
    context.doc.transact((): void => {
        const record: any = liveRecord(context, threadId);
        context.step('message');
        if (!findMessage(record, stored.id)) {
            record.get('messages').push([messageMap(context, stored)]);
        }
    }, origin);
}

/**
 * Replaces the content of a message. A deleted message is left alone: delete wins over an edit.
 *
 * @param {WriteContext} context The write context.
 * @param {string} threadId The thread id.
 * @param {CommentMessage} message The message with its new content and `updatedAt`.
 * @param {unknown} origin The origin of the transaction.
 * @returns {void} Nothing.
 * @hidden
 */
export function ensureContent(context: WriteContext, threadId: string, message: CommentMessage, origin: unknown): void {
    const stored: StoredMessage = storeMessage(message, false);
    context.doc.transact((): void => {
        const target: any = findMessage(liveRecord(context, threadId), stored.id);
        if (!target) {
            throw writeError('message "' + stored.id + '" does not exist.');
        }
        context.step('content');
        if (!target.get('deletedAt')) {
            target.set('content', stored.content);
        }
    }, origin);
}

/**
 * Marks a message as deleted. The first deletion time stays.
 *
 * @param {WriteContext} context The write context.
 * @param {string} threadId The thread id.
 * @param {string} messageId The message id.
 * @param {string} at The deletion time.
 * @param {unknown} origin The origin of the transaction.
 * @returns {void} Nothing.
 * @hidden
 */
export function ensureMessageDeleted(context: WriteContext, threadId: string, messageId: string, at: string, origin: unknown): void {
    context.doc.transact((): void => {
        const target: any = findMessage(liveRecord(context, threadId), messageId);
        if (!target) {
            throw writeError('message "' + messageId + '" does not exist.');
        }
        context.step('deletedAt');
        if (!target.get('deletedAt')) {
            target.set('deletedAt', at);
        }
    }, origin);
}

/**
 * Sets the status of a thread (resolve or reopen) as one value, so status, who and when never mix.
 *
 * @param {WriteContext} context The write context.
 * @param {CommentThread} thread The thread with its new status, `resolvedBy` and `resolvedAt`.
 * @param {unknown} origin The origin of the transaction.
 * @returns {void} Nothing.
 * @hidden
 */
export function ensureState(context: WriteContext, thread: CommentThread, origin: unknown): void {
    context.doc.transact((): void => {
        const record: any = liveRecord(context, thread.id);
        context.step('state');
        const current: { status: string } = record.get('state');
        if (!current || current.status !== thread.status) {
            const resolved: boolean = thread.status === 'resolved';
            const next: { status: string; by?: unknown; at: string } = {
                status: thread.status,
                at: (resolved ? thread.resolvedAt : undefined) || thread.updatedAt
            };
            if (resolved && thread.resolvedBy) {
                next.by = thread.resolvedBy;
            }
            record.set('state', next);
        }
    }, origin);
}

/**
 * Marks a thread as deleted with the `del:` flag. The record and its replies stay.
 *
 * @param {WriteContext} context The write context.
 * @param {string} threadId The thread id.
 * @param {unknown} origin The origin of the transaction. The undo manager tracks it.
 * @returns {void} Nothing.
 * @hidden
 */
export function ensureDeleted(context: WriteContext, threadId: string, origin: unknown): void {
    context.doc.transact((): void => {
        if (!context.maps.records.has(threadId)) {
            throw writeError('thread "' + threadId + '" does not exist.');
        }
        context.step('del');
        if (!context.maps.life.has('del:' + threadId)) {
            context.maps.life.set('del:' + threadId, true);
        }
    }, origin);
}

/**
 * Reads the plain record of a thread for the projection.
 *
 * @param {SharedMap} records The records map.
 * @param {string} threadId The thread id.
 * @returns {unknown} The plain record, or `undefined` when there is none.
 * @hidden
 */
export function readRecord(records: SharedMap, threadId: string): unknown {
    const record: any = records.get(threadId);
    return record && typeof record.toJSON === 'function' ? record.toJSON() : undefined;
}
