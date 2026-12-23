/**
 * Projection of the shared comment data into what Comments shows.
 *
 * Pure functions over plain data (what `toJSON()` gives for a thread record and its flags). Every peer
 * applies the same function to the same synchronized data, so every peer reaches the same display
 * state. Comments resolves the anchor column of the display table from the document. This module only
 * decides whether a thread exists for the peer, and builds the thread Comments receives.
 *
 * @hidden
 */
import type { CommentAuthor, CommentMessage, CommentThread } from '../../comments/models/thread';
import type { ProviderChange } from '../../comments/services/comment-provider';

/** A message as it is stored in the shared record.
 *
 * @hidden
 */
export interface StoredMessage {
    id: string;
    author: CommentAuthor;
    createdAt: string;
    root: boolean;
    content: { format: 'text' | 'html'; value: string; updatedAt?: string };
    deletedAt?: string;
    data?: Record<string, unknown>;
}

/** A thread record as it is stored in the shared `sf-comments` map.
 *
 * @hidden
 */
export interface StoredThreadRecord {
    id: string;
    createdBy: CommentAuthor;
    createdAt: string;
    data?: Record<string, unknown>;
    state: { status: 'open' | 'resolved'; by?: CommentAuthor; at: string };
    messages: StoredMessage[];
}

/** The lifecycle flags of one thread.
 *
 * @hidden
 */
export interface LifecycleFlags {
    /** `live:<id>` is set: the thread is meant to exist. */
    readonly live: boolean;
    /** `del:<id>` is set: the thread is deleted. */
    readonly deleted: boolean;
}

/**
 * Tells whether a value has the shape of a stored thread record. A malformed record is skipped, never thrown on.
 *
 * @param {unknown} value A value read from the shared map.
 * @returns {boolean} `true` when the record can be projected.
 *
 * @hidden
 */
export function isThreadRecord(value: unknown): value is StoredThreadRecord {
    const record: Partial<StoredThreadRecord> | null = value as Partial<StoredThreadRecord> | null;
    return !!record && typeof record === 'object' && typeof record.id === 'string' && !!record.createdBy
        && typeof record.createdAt === 'string' && !!record.state && Array.isArray(record.messages);
}

/**
 * The messages of a record without duplicates: when two entries share an id, the first in array order stays.
 *
 * @param {StoredMessage[]} messages Messages in array order.
 * @returns {StoredMessage[]} The messages with unique ids.
 *
 * @hidden
 */
export function uniqueMessages(messages: readonly StoredMessage[]): StoredMessage[] {
    const seen: Set<string> = new Set<string>();
    return messages.filter((message: StoredMessage): boolean => {
        if (seen.has(message.id)) {
            return false;
        }
        seen.add(message.id);
        return true;
    });
}

/**
 * Counts the replies that still count: every message after the root that is not soft-deleted, whoever wrote it.
 *
 * @param {StoredMessage[]} messages The unique messages of a record.
 * @returns {number} The number of live replies.
 *
 * @hidden
 */
export function liveReplyCount(messages: readonly StoredMessage[]): number {
    return messages.filter((message: StoredMessage): boolean => !message.root && !message.deletedAt).length;
}

/**
 * Builds the thread Comments receives from a record.
 *
 * @param {StoredThreadRecord} record The stored record.
 * @param {string} documentId The document id Comments was configured with.
 * @param {number} version The per-peer change counter for this thread.
 * @returns {CommentThread} The composed thread. `deletedAt` is never set: a deleted thread is emitted as `threadDeleted`.
 *
 * @hidden
 */
export function composeThread(record: StoredThreadRecord, documentId: string, version: number): CommentThread {
    const messages: CommentMessage[] = uniqueMessages(record.messages).map((message: StoredMessage): CommentMessage => {
        const composed: { -readonly [K in keyof CommentMessage]: CommentMessage[K] } = {
            id: message.id,
            threadId: record.id,
            author: message.author,
            content: { format: message.content.format, value: message.content.value },
            createdAt: message.createdAt
        };
        if (message.content.updatedAt) {
            composed.updatedAt = message.content.updatedAt;
        }
        if (message.deletedAt) {
            composed.deletedAt = message.deletedAt;
        }
        if (message.data) {
            composed.data = message.data;
        }
        return composed;
    });
    let updatedAt: string = record.createdAt > record.state.at ? record.createdAt : record.state.at;
    messages.forEach((message: CommentMessage): void => {
        [message.createdAt, message.updatedAt, message.deletedAt].forEach((time: string | undefined): void => {
            if (time && time > updatedAt) {
                updatedAt = time;
            }
        });
    });
    const thread: { -readonly [K in keyof CommentThread]: CommentThread[K] } = {
        id: record.id,
        documentId,
        anchorKind: 'content',
        status: record.state.status,
        createdBy: record.createdBy,
        createdAt: record.createdAt,
        updatedAt,
        messages,
        version
    };
    if (record.state.status === 'resolved') {
        thread.resolvedAt = record.state.at;
        if (record.state.by) {
            thread.resolvedBy = record.state.by;
        }
    }
    if (record.data) {
        thread.data = record.data;
    }
    return thread;
}

/**
 * Decides what Comments is told about a thread, using the display table:
 *
 * | deleted | live | live replies | result |
 * |---|---|---|---|
 * | yes | any | any | `threadDeleted` |
 * | no | no | 0 | `threadDeleted` (hidden) |
 * | no | no | 1 or more | `threadUpserted` (orphaned) |
 * | no | yes | any | `threadUpserted` |
 *
 * @param {string} threadId The thread id.
 * @param {StoredThreadRecord} record The stored record, or `undefined` when it has not arrived or is malformed.
 * @param {LifecycleFlags} flags The lifecycle flags of the thread.
 * @param {string} documentId The document id Comments was configured with.
 * @param {number} version The per-peer change counter for this thread.
 * @returns {ProviderChange} The change to deliver to Comments.
 *
 * @hidden
 */
export function project(
    threadId: string,
    record: StoredThreadRecord | undefined,
    flags: LifecycleFlags,
    documentId: string,
    version: number
): ProviderChange {
    if (!record || flags.deleted) {
        return { type: 'threadDeleted', threadId };
    }
    if (!flags.live && liveReplyCount(uniqueMessages(record.messages)) === 0) {
        return { type: 'threadDeleted', threadId };
    }
    return { type: 'threadUpserted', thread: composeThread(record, documentId, version) };
}
